import { describe, expect, it } from "vitest";
import { aggregate, pickPrimaryCurrency } from "./billing_aggregate";
import type { BillingCost } from "./billing_service";
import type { ProjectConfig } from "./project_config";

function cost(currency: string, amount: number, extra: Partial<BillingCost> = {}): BillingCost {
  return {
    currency,
    amount,
    amountBeforeCredits: amount,
    creditsAmount: 0,
    lastMonthAmount: 0,
    last3MonthsAmount: 0,
    yearlyAmount: amount,
    lastUpdated: new Date(0),
    ...extra,
  };
}

function project(id: string): ProjectConfig {
  return { projectId: id, datasetId: "billing_export", label: id };
}

describe("aggregate", () => {
  it("成功が無ければ errorCount は全件、total は USD ゼロ", () => {
    const r = aggregate([{ project: project("a"), cost: null, error: "boom" }]);
    expect(r.errorCount).toBe(1);
    expect(r.total.amount).toBe(0);
    expect(r.primaryCurrency).toBe("USD");
    expect(r.hasMixedCurrency).toBe(false);
  });

  it("同一通貨の成功を合算する", () => {
    const r = aggregate([
      { project: project("a"), cost: cost("USD", 10), error: null },
      { project: project("b"), cost: cost("USD", 5), error: null },
    ]);
    expect(r.total.amount).toBe(15);
    expect(r.total.yearlyAmount).toBe(15);
    expect(r.primaryCurrency).toBe("USD");
    expect(r.hasMixedCurrency).toBe(false);
    expect(r.errorCount).toBe(0);
  });

  it("通貨混在時は最多通貨のみ合算し hasMixedCurrency を true にする", () => {
    const r = aggregate([
      { project: project("a"), cost: cost("USD", 10), error: null },
      { project: project("b"), cost: cost("USD", 20), error: null },
      { project: project("c"), cost: cost("JPY", 1000), error: null },
    ]);
    expect(r.primaryCurrency).toBe("USD");
    expect(r.total.amount).toBe(30); // JPY は合算対象外
    expect(r.hasMixedCurrency).toBe(true);
  });

  it("部分失敗は成功分のみ合算し errorCount に反映する", () => {
    const r = aggregate([
      { project: project("a"), cost: cost("USD", 10), error: null },
      { project: project("b"), cost: null, error: "boom" },
    ]);
    expect(r.total.amount).toBe(10);
    expect(r.errorCount).toBe(1);
    expect(r.perProject).toHaveLength(2);
  });
});

describe("pickPrimaryCurrency", () => {
  it("最も出現回数が多い通貨を返す", () => {
    expect(pickPrimaryCurrency(["USD", "JPY", "USD"])).toBe("USD");
  });

  it("同数なら先頭側を優先する", () => {
    expect(pickPrimaryCurrency(["JPY", "USD"])).toBe("JPY");
  });

  it("単一要素はそれを返す", () => {
    expect(pickPrimaryCurrency(["EUR"])).toBe("EUR");
  });
});
