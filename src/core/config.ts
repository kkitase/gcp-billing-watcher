/**
 * 拡張機能の設定読み込み（vscode 依存）。
 * VS Code の WorkspaceConfiguration を単一の型付き ExtensionConfig に正規化する。
 * 正規化・比較などの純粋ロジックは project_config.ts に置く。
 */

import * as vscode from "vscode";
import { DEFAULT_DATASET_ID, ProjectConfig, parseProjects } from "./project_config";

export type Language = "auto" | "en" | "ja";

export { DEFAULT_DATASET_ID, projectsEqual } from "./project_config";
export type { ProjectConfig } from "./project_config";

export interface ExtensionConfig {
  projects: ProjectConfig[];
  refreshIntervalMinutes: number;
  monthlyBudget: number;
  language: Language;
  skipSslVerification: boolean;
}

const CONFIG_SECTION = "gcpBilling";
const DEFAULT_REFRESH_MINUTES = 30;
const MIN_REFRESH_MINUTES = 5;

export function loadConfig(): ExtensionConfig {
  const raw = vscode.workspace.getConfiguration(CONFIG_SECTION);

  const projects = parseProjects(raw.get<unknown[]>("projects", []));
  const refreshMinutes = raw.get<number>("refreshIntervalMinutes", DEFAULT_REFRESH_MINUTES);

  return {
    projects,
    refreshIntervalMinutes: Math.max(MIN_REFRESH_MINUTES, refreshMinutes),
    monthlyBudget: raw.get<number>("monthlyBudget", 0),
    language: raw.get<Language>("language", "auto"),
    skipSslVerification: raw.get<boolean>("skipSslVerification", false),
  };
}

/**
 * 選んだ projectId を gcpBilling.projects 配列に追記する。
 * 初回プロンプトおよび「プロジェクト追加」コマンドから使う。
 */
export async function addProjectToConfig(projectId: string): Promise<void> {
  const raw = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const existing = raw.get<unknown[]>("projects", []) ?? [];
  const list = Array.isArray(existing) ? existing : [];
  const next = [...list, { projectId, datasetId: DEFAULT_DATASET_ID, label: projectId }];
  await raw.update("projects", next, vscode.ConfigurationTarget.Global);
}

/**
 * v0.5.0 で UI から廃止した旧 single-project 設定 (gcpBilling.projectId /
 * datasetId / credentialsPath) を新 gcpBilling.projects[] 形式へ自動移行する。
 * 移行後は旧キーを削除して二重保持を防ぐ。
 */
export async function migrateLegacyConfig(): Promise<boolean> {
  const raw = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const legacyProjectId = (raw.get<string>("projectId", "") ?? "").trim();
  const legacyDatasetId = (raw.get<string>("datasetId", "") ?? "").trim();
  const legacyCredentialsPath = (raw.get<string>("credentialsPath", "") ?? "").trim();

  // 旧キーがどれも残っていなければ何もしない
  if (!legacyProjectId && !legacyDatasetId && !legacyCredentialsPath) {
    return false;
  }

  const existingRaw = raw.get<unknown[]>("projects", []) ?? [];
  const existing = Array.isArray(existingRaw) ? existingRaw : [];

  // 新 projects が未設定で旧 projectId がある場合のみエントリを作成する
  if (existing.length === 0 && legacyProjectId) {
    const newEntry: Record<string, string> = {
      projectId: legacyProjectId,
      datasetId: legacyDatasetId || DEFAULT_DATASET_ID,
      label: legacyProjectId,
    };
    if (legacyCredentialsPath) newEntry.credentialsPath = legacyCredentialsPath;
    await raw.update("projects", [newEntry], vscode.ConfigurationTarget.Global);
  }

  // 旧キーをクリア。package.json から登録が消えていても settings.json 上の値は削除される。
  for (const key of ["projectId", "datasetId", "credentialsPath"] as const) {
    try {
      await raw.update(key, undefined, vscode.ConfigurationTarget.Global);
    } catch {
      // 登録解除済みでも続行する
    }
  }
  return true;
}
