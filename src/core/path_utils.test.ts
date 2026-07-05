import os from "os";
import path from "path";
import { describe, expect, it } from "vitest";
import { expandPath } from "./path_utils";

describe("expandPath", () => {
  it("単独の ~ をホームディレクトリに展開する", () => {
    expect(expandPath("~")).toBe(os.homedir());
  });

  it("~/ で始まるパスをホームディレクトリ基準に展開する", () => {
    expect(expandPath("~/.config/gcloud/application_default_credentials.json")).toBe(
      path.join(os.homedir(), ".config/gcloud/application_default_credentials.json"),
    );
  });

  it("絶対パスはそのまま返す", () => {
    expect(expandPath("/abs/path/adc.json")).toBe("/abs/path/adc.json");
  });

  it("~ で始まらないパスはそのまま返す（~user 形式は非対応）", () => {
    expect(expandPath("~otheruser/file")).toBe("~otheruser/file");
  });

  it("空文字はそのまま返す", () => {
    expect(expandPath("")).toBe("");
  });
});
