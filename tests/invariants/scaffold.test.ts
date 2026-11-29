import { readFileSync } from "node:fs";
import { parseConfigFileTextToJson } from "typescript";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("scaffold invariants", () => {
  it("exports static files", () => {
    expect(nextConfig.output).toBe("export");
  });

  it("enables the required TypeScript checks", () => {
    const filename = new URL("../../tsconfig.json", import.meta.url);
    const parsed = parseConfigFileTextToJson(filename.pathname, readFileSync(filename, "utf8"));

    expect(parsed.error).toBeUndefined();
    expect(parsed.config.compilerOptions).toMatchObject({
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
    });
  });
});
