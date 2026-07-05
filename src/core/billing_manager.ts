/**
 * 複数プロジェクトの BillingService を束ねる集約層。
 * 並列にコストを取得し、成功分を合算して AggregatedBilling として返す。
 * 一部プロジェクトが失敗しても残りは表示できるように、Promise.allSettled を使う。
 * 合算の純粋ロジックは billing_aggregate.ts に置く。
 */

import { AggregatedBilling, ProjectCostResult, aggregate } from "./billing_aggregate";
import { BillingService } from "./billing_service";
import { Logger } from "./logger";
import { ProjectConfig, projectsEqual } from "./project_config";

export type { AggregatedBilling, ProjectCostResult } from "./billing_aggregate";

export class BillingManager {
  private services: BillingService[] = [];

  constructor(private readonly logger: Logger) {}

  /**
   * 設定を反映して BillingService 群を再構築する。
   * 設定に変更がなければ何もしない（テーブル発見キャッシュを維持するため）。
   */
  configure(projects: ProjectConfig[]): void {
    const current = this.services.map((s) => s.project);
    if (projectsEqual(current, projects)) {
      return;
    }
    this.services = projects.map((p) => new BillingService(p, this.logger));
  }

  hasProjects(): boolean {
    return this.services.length > 0;
  }

  /**
   * 全 BillingService の GoogleAuth クライアントを作り直す。
   * 認証エラー後に gcloud で再ログインしたユーザが手動更新したときに呼び、
   * 古い refresh_token のメモリキャッシュを破棄する。
   */
  resetAuth(): void {
    for (const s of this.services) s.resetAuth();
  }

  getProjects(): ProjectConfig[] {
    return this.services.map((s) => s.project);
  }

  /**
   * 全プロジェクトのコストを並列取得して集約する。
   * プロジェクト単位の失敗は AggregatedBilling.perProject に記録され、例外は投げない。
   */
  async fetchAll(): Promise<AggregatedBilling> {
    const settled = await Promise.allSettled(
      this.services.map((s) => s.fetchCurrentMonthCost()),
    );

    const perProject: ProjectCostResult[] = settled.map((result, i) => {
      const project = this.services[i].project;
      if (result.status === "fulfilled") {
        return { project, cost: result.value, error: null };
      }
      const message = result.reason instanceof Error ? result.reason.message : String(result.reason);
      this.logger.error(`Failed to fetch ${project.projectId}`, result.reason);
      return { project, cost: null, error: message };
    });

    return aggregate(perProject);
  }
}
