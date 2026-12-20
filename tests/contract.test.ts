import { describe, expect, test } from "bun:test";
import { isAllowed, matchPattern, normalizePath, parseContract } from "../src/contract";

describe("contract pattern matching", () => {
  test("exact patterns are case-sensitive and do not imply directories", () => {
    expect(matchPattern("app/help", "app/help")).toBe(true);
    expect(matchPattern("app/help", "app/Help")).toBe(false);
    expect(matchPattern("app/help", "app/help/page.tsx")).toBe(false);
  });

  test("directory patterns only match descendants of the named directory", () => {
    expect(matchPattern("app/help/", "app/help/page.tsx")).toBe(true);
    expect(matchPattern("app/help/", "app/help/sub/page.tsx")).toBe(true);
    expect(matchPattern("app/help/", "app/helpful/x.ts")).toBe(false);
    expect(matchPattern("app/help/", "app/help")).toBe(false);
  });

  test("single stars match within one segment, including zero characters", () => {
    expect(matchPattern("src/help*.ts", "src/help.ts")).toBe(true);
    expect(matchPattern("src/help*.ts", "src/help\nmore.ts")).toBe(true);
    expect(matchPattern("src/help*.ts", "src/help/more.ts")).toBe(false);
    expect(matchPattern("ab*bc", "abc")).toBe(false);
  });

  test("globstars match zero or more segments", () => {
    expect(matchPattern("tests/**/*.test.ts", "tests/a/b/help.test.ts")).toBe(true);
    expect(matchPattern("tests/**/*.test.ts", "tests/help.test.ts")).toBe(true);
    expect(matchPattern("tests/**/*.test.ts", "tests/a/help.ts")).toBe(false);
    expect(matchPattern("src/**", "src/a/b")).toBe(true);
    expect(matchPattern("src/**", "src")).toBe(true);
  });

  test("other characters are literal even alongside wildcards", () => {
    expect(isAllowed("src/[draft]+(new).ts", ["src/other", "src/[draft]+(*).ts"])).toBe(true);
    expect(isAllowed("src/dnew.ts", ["src/[draft]+(*).ts"])).toBe(false);
  });

  test("wildcard directory patterns still require descendants", () => {
    expect(matchPattern("app/help*/", "app/help-center/sub/page.tsx")).toBe(true);
    expect(matchPattern("app/help*/", "app/help-center")).toBe(false);
  });
});

describe("parseContract", () => {
  test("normalizes separators and leading dots, preserving order and directory intent", () => {
    expect(normalizePath("././src\\app//x.tsx/")).toBe("src/app/x.tsx");
    expect(parseContract("  # comment\r\n [allow] \r\n ././src\\app// \r\n tests//*.ts\r\n\r\n [require]\r\n ./src\\app//x.tsx ")).toEqual({
      ok: true,
      contract: { allow: ["src/app/", "tests/*.ts"], require: ["src/app/x.tsx"] },
    });
  });

  test("rejects embedded globstars, absolute paths, dot segments, and normalized empties", () => {
    for (const pattern of ["src/a**b", "/src/file", "src/../file", "src/./file", "./", "src/***"]) {
      expect(parseContract(`[allow]\n${pattern}`)).toMatchObject({ ok: false });
    }
  });

  test("rejects a contract with no entries", () => {
    expect(parseContract("# comment\n[allow]\n\n[require]\n")).toEqual({ ok: false, message: "Empty contract" });
  });

  test("requires exact file paths, not stars or trailing separators", () => {
    for (const path of ["src/*.ts", "src/folder/", "src\\folder\\"]) {
      expect(parseContract(`[require]\n${path}`)).toMatchObject({ ok: false });
    }
  });

  test("requires coverage when allow is populated", () => {
    expect(parseContract("[allow]\napp/help/\n[require]\napp/helpful/x.ts")).toEqual({
      ok: false, message: 'Required path is not covered by [allow]: "app/helpful/x.ts"',
    });
  });

  test("accepts a contract containing only required paths", () => {
    expect(parseContract("[require]\nsrc/file.ts")).toEqual({
      ok: true, contract: { allow: [], require: ["src/file.ts"] },
    });
  });

  test("rejects duplicate normalized entries across repeated blocks of the same section", () => {
    expect(parseContract("[allow]\nsrc/file.ts\n[allow]\n./src\\file.ts")).toMatchObject({ ok: false });
    expect(parseContract("[require]\na\n[allow]\na\n[require]\n./a")).toMatchObject({ ok: false });
  });

  test("rejects unknown section headers and entries before a section", () => {
    expect(parseContract("[allow]\na\n[Allow]\nb")).toMatchObject({ ok: false });
    expect(parseContract("a\n[allow]\na")).toMatchObject({ ok: false });
  });
});
