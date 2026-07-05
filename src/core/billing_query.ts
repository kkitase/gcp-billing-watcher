/**
 * Cloud Billing Export to BigQuery への集計クエリ組み立て（vscode 非依存・純粋）。
 * テーブル参照（projectId.datasetId.tableName）はクエリパラメータにできないため
 * 文字列補間する。呼び出し側で識別子の妥当性を検証しておくこと。
 */

import type { InvoiceMonths } from "./date_utils";

/**
 * 当月・先月・過去3ヶ月・年間の課金額を1クエリで取得する SQL を生成する。
 * 「過去3ヶ月」は当月を除く直近3ヶ月（[threeMonthsAgo, last]）を対象とする。
 */
export function buildAggregateQuery(
  projectId: string,
  datasetId: string,
  tableName: string,
  m: InvoiceMonths,
): string {
  // cost + credits.amount を1行で表すサブクエリを共通化する
  const netCost = `(cost + (SELECT IFNULL(SUM(amount), 0) FROM UNNEST(credits)))`;
  const table = `\`${projectId}.${datasetId}.${tableName}\``;

  return `
    SELECT
      SUM(CASE WHEN invoice.month = '${m.current}' THEN ${netCost} ELSE 0 END) AS monthly_cost,
      SUM(CASE WHEN invoice.month = '${m.last}' THEN ${netCost} ELSE 0 END) AS last_month_cost,
      SUM(CASE WHEN invoice.month >= '${m.threeMonthsAgo}' AND invoice.month <= '${m.last}' THEN ${netCost} ELSE 0 END) AS last_3months_cost,
      SUM(CASE WHEN invoice.month LIKE '${m.currentYear}%' THEN ${netCost} ELSE 0 END) AS yearly_cost,
      currency,
      SUM(CASE WHEN invoice.month = '${m.current}' THEN cost ELSE 0 END) AS monthly_cost_before_credits,
      SUM(CASE WHEN invoice.month = '${m.current}' THEN (SELECT IFNULL(SUM(amount), 0) FROM UNNEST(credits)) ELSE 0 END) AS monthly_credits
    FROM ${table}
    GROUP BY currency
    LIMIT 1
  `;
}
