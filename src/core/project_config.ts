/**
 * プロジェクト設定の型と正規化ロジック（vscode 非依存）。
 * VS Code API に依存しないため、ユニットテスト可能。
 * vscode 依存の読み書き（loadConfig など）は config.ts 側に置く。
 */

export interface ProjectConfig {
  projectId: string;
  datasetId: string;
  credentialsPath?: string;
  /** 表示用ラベル。未指定なら projectId をそのまま使う。 */
  label: string;
}

export const DEFAULT_DATASET_ID = "billing_export";

// GCP プロジェクト ID 規則: 6-30 文字、英小文字始まり、英小文字/数字/ハイフン、末尾は英数字。
const PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
// BigQuery データセット ID 規則: 英数字とアンダースコアのみ（最大 1024 文字）。
const DATASET_ID_PATTERN = /^[A-Za-z0-9_]{1,1024}$/;

/** GCP プロジェクト ID の形式が正しいか。 */
export function isValidProjectId(id: string): boolean {
  return PROJECT_ID_PATTERN.test(id);
}

/** BigQuery データセット ID の形式が正しいか。 */
export function isValidDatasetId(id: string): boolean {
  return DATASET_ID_PATTERN.test(id);
}

function parseProjectEntry(entry: unknown): ProjectConfig | null {
  if (!entry || typeof entry !== "object") {
    return null;
  }
  const obj = entry as Record<string, unknown>;
  const projectId = typeof obj.projectId === "string" ? obj.projectId.trim() : "";
  // 不正な projectId はクエリを壊すため、そのエントリ自体を無視する。
  if (!projectId || !isValidProjectId(projectId)) {
    return null;
  }
  // 不正な datasetId はクエリを壊すため、デフォルトにフォールバックする。
  const datasetIdRaw = typeof obj.datasetId === "string" ? obj.datasetId.trim() : "";
  const datasetId =
    datasetIdRaw !== "" && isValidDatasetId(datasetIdRaw) ? datasetIdRaw : DEFAULT_DATASET_ID;
  const credentialsPath =
    typeof obj.credentialsPath === "string" && obj.credentialsPath.trim() !== ""
      ? obj.credentialsPath.trim()
      : undefined;
  const label =
    typeof obj.label === "string" && obj.label.trim() !== "" ? obj.label.trim() : projectId;
  return { projectId, datasetId, credentialsPath, label };
}

/**
 * 設定の projects 配列（未検証の生値）を ProjectConfig[] に正規化する。
 * 配列でない・不正なエントリは無視する。
 */
export function parseProjects(rawProjects: unknown): ProjectConfig[] {
  if (!Array.isArray(rawProjects)) return [];
  return rawProjects.map(parseProjectEntry).filter((p): p is ProjectConfig => p !== null);
}

/**
 * 設定の単純な同一性チェック。
 * projects が変わったかどうかで BillingService を作り直すかを判断するために使う。
 */
export function projectsEqual(a: ProjectConfig[], b: ProjectConfig[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((p, i) => {
    const q = b[i];
    return (
      p.projectId === q.projectId &&
      p.datasetId === q.datasetId &&
      p.credentialsPath === q.credentialsPath &&
      p.label === q.label
    );
  });
}
