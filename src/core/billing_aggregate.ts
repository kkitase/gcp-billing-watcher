/**
 * プロジェクト別の課金取得結果を1つに合算する純粋ロジック（vscode 非依存）。
 * 通貨が混在する場合は最多出現の通貨のみを合算する。
 */

import type { BillingCost } from "./billing_service";
import type { ProjectConfig } from "./project_config";

export interface ProjectCostResult {
  project: ProjectConfig;
  /** 成功時のコスト。失敗なら null */
  cost: BillingCost | null;
  /** 失敗時のエラーメッセージ。成功なら null */
  error: string | null;
}

export interface AggregatedBilling {
  /**
   * 全成功プロジェクトを合算したコスト。
   * 複数通貨が混在する場合は最多出現の通貨で合算し、primaryCurrency にその通貨を入れる。
   */
  total: BillingCost;
  /** 合算に使った代表通貨 */
  primaryCurrency: string;
  /** 合算対象から除外された通貨があるか（複数通貨混在の場合に true） */
  hasMixedCurrency: boolean;
  /** プロジェクトごとの結果（成功・失敗両方） */
  perProject: ProjectCostResult[];
  /** エラーのあったプロジェクト数 */
  errorCount: number;
}

/**
 * プロジェクトごとの結果を1つの AggregatedBilling に合算する。
 * 通貨が混在する場合は最多通貨のみを合算し、hasMixedCurrency を true にする。
 */
export function aggregate(results: ProjectCostResult[]): AggregatedBilling {
  const successes = results.filter(
    (r): r is ProjectCostResult & { cost: BillingCost } => r.cost !== null,
  );
  const errorCount = results.length - successes.length;

  if (successes.length === 0) {
    return {
      total: zeroCost("USD"),
      primaryCurrency: "USD",
      hasMixedCurrency: false,
      perProject: results,
      errorCount,
    };
  }

  const primaryCurrency = pickPrimaryCurrency(successes.map((s) => s.cost.currency));
  const matching = successes.filter((s) => s.cost.currency === primaryCurrency);
  const hasMixedCurrency = matching.length !== successes.length;

  const total: BillingCost = {
    currency: primaryCurrency,
    amount: sum(matching, (c) => c.amount),
    amountBeforeCredits: sum(matching, (c) => c.amountBeforeCredits),
    creditsAmount: sum(matching, (c) => c.creditsAmount),
    lastMonthAmount: sum(matching, (c) => c.lastMonthAmount),
    last3MonthsAmount: sum(matching, (c) => c.last3MonthsAmount),
    yearlyAmount: sum(matching, (c) => c.yearlyAmount),
    lastUpdated: new Date(),
  };

  return { total, primaryCurrency, hasMixedCurrency, perProject: results, errorCount };
}

function sum(
  items: Array<ProjectCostResult & { cost: BillingCost }>,
  pick: (c: BillingCost) => number,
): number {
  return items.reduce((acc, it) => acc + pick(it.cost), 0);
}

/**
 * 出現回数が最も多い通貨を代表通貨として選ぶ。同数なら配列の先頭側を優先する。
 */
export function pickPrimaryCurrency(currencies: string[]): string {
  const counts = new Map<string, number>();
  for (const c of currencies) {
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let best = currencies[0];
  let bestCount = 0;
  for (const [c, n] of counts) {
    if (n > bestCount) {
      best = c;
      bestCount = n;
    }
  }
  return best;
}

function zeroCost(currency: string): BillingCost {
  return {
    currency,
    amount: 0,
    amountBeforeCredits: 0,
    creditsAmount: 0,
    lastMonthAmount: 0,
    last3MonthsAmount: 0,
    yearlyAmount: 0,
    lastUpdated: new Date(),
  };
}
