import { describe, expect, it } from "vitest";
import { parseProjects, projectsEqual } from "./project_config";

describe("parseProjects", () => {
  it("正常なエントリを ProjectConfig に正規化する", () => {
    const r = parseProjects([{ projectId: "my-project", datasetId: "my_dataset", label: "L" }]);
    expect(r).toEqual([
      { projectId: "my-project", datasetId: "my_dataset", credentialsPath: undefined, label: "L" },
    ]);
  });

  it("datasetId 省略時はデフォルト billing_export を使う", () => {
    expect(parseProjects([{ projectId: "my-project" }])[0].datasetId).toBe("billing_export");
  });

  it("label 省略時は projectId を使う", () => {
    expect(parseProjects([{ projectId: "my-project" }])[0].label).toBe("my-project");
  });

  it("前後の空白をトリムする", () => {
    expect(parseProjects([{ projectId: "  my-project  " }])[0].projectId).toBe("my-project");
  });

  it("projectId が無い/空のエントリは無視する", () => {
    expect(parseProjects([{ datasetId: "x" }, { projectId: "   " }, null, 42])).toEqual([]);
  });

  it("配列でなければ空配列を返す", () => {
    expect(parseProjects(null)).toEqual([]);
    expect(parseProjects("foo")).toEqual([]);
    expect(parseProjects(undefined)).toEqual([]);
  });

  it("GCP 規則に反する projectId のエントリは無視する", () => {
    expect(parseProjects([{ projectId: "X" }])).toEqual([]); // 大文字・短すぎ
    expect(parseProjects([{ projectId: "ab" }])).toEqual([]); // 短すぎ
    expect(parseProjects([{ projectId: "has_underscore" }])).toEqual([]); // アンダースコア不可
    expect(parseProjects([{ projectId: "-leading-hyphen" }])).toEqual([]); // 先頭ハイフン不可
  });

  it("不正な datasetId はデフォルトにフォールバックする", () => {
    // ハイフンや記号は BigQuery のデータセット名として不正
    expect(parseProjects([{ projectId: "my-project", datasetId: "bad-name!" }])[0].datasetId).toBe(
      "billing_export",
    );
    expect(parseProjects([{ projectId: "my-project", datasetId: "with space" }])[0].datasetId).toBe(
      "billing_export",
    );
  });

  it("正常な datasetId（英数字とアンダースコア）は維持する", () => {
    expect(
      parseProjects([{ projectId: "my-project", datasetId: "billing_export_2" }])[0].datasetId,
    ).toBe("billing_export_2");
  });

  it("credentialsPath はトリムして保持し、空ならば undefined", () => {
    expect(
      parseProjects([{ projectId: "my-project", credentialsPath: "  ~/adc.json " }])[0]
        .credentialsPath,
    ).toBe("~/adc.json");
    expect(
      parseProjects([{ projectId: "my-project", credentialsPath: "   " }])[0].credentialsPath,
    ).toBeUndefined();
  });
});

describe("projectsEqual", () => {
  const base = { projectId: "p-roject", datasetId: "d", credentialsPath: undefined, label: "l" };

  it("同一内容なら true", () => {
    expect(projectsEqual([base], [{ ...base }])).toBe(true);
  });

  it("件数が違えば false", () => {
    expect(projectsEqual([base], [])).toBe(false);
  });

  it("いずれかのフィールドが違えば false", () => {
    expect(projectsEqual([base], [{ ...base, label: "x" }])).toBe(false);
    expect(projectsEqual([base], [{ ...base, datasetId: "x" }])).toBe(false);
  });
});
