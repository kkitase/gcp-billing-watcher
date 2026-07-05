/**
 * パス文字列のユーティリティ（vscode 非依存）。
 * VS Code の設定値は ~ を自動展開しないため、認証ファイルパス等で明示的に展開する。
 */

import os from "os";
import path from "path";

/**
 * 先頭の ~ をホームディレクトリに展開する。
 * "~" 単独と "~/..." のみ対応し、"~user/..." 形式は展開せずそのまま返す。
 */
export function expandPath(p: string): string {
  if (!p) return p;
  if (p === "~") return os.homedir();
  if (p.startsWith("~/")) return path.join(os.homedir(), p.slice(2));
  return p;
}
