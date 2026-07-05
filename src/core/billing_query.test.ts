import { describe, expect, it } from "vitest";
import { buildAggregateQuery } from "./billing_query";
import { getInvoiceMonths } from "./date_utils";

describe("buildAggregateQuery", () => {
  // current=202604, last=202603, threeMonthsAgo=202601, currentYear=2026
  const months = getInvoiceMonths(new Date(Date.UTC(2026, 3, 15)));

  it("過去3ヶ月は当月を除く直近3ヶ月（threeMonthsAgo〜last）を対象にする", () => {
    const sql = buildAggregateQuery("proj", "ds", "tbl", months);
    expect(sql).toContain("invoice.month >= '202601' AND invoice.month <= '202603'");
    // 当月 (202604) を3ヶ月集計に含めない
    expect(sql).not.toContain("invoice.month >= '202601' AND invoice.month <= '202604'");
  });

  it("当月・先月・年間の集計条件を含む", () => {
    const sql = buildAggregateQuery("proj", "ds", "tbl", months);
    expect(sql).toContain("invoice.month = '202604'"); // 当月
    expect(sql).toContain("invoice.month = '202603'"); // 先月
    expect(sql).toContain("invoice.month LIKE '2026%'"); // 年間
  });

  it("テーブル参照を `projectId.datasetId.tableName` で構成する", () => {
    const sql = buildAggregateQuery("my-proj", "billing_export", "gcp_billing_export_v1_X", months);
    expect(sql).toContain("`my-proj.billing_export.gcp_billing_export_v1_X`");
  });
});
