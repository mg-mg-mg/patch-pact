import { describe, expect, test } from "bun:test";
import { checkNameStatusZ, checkRecords, type CheckResult } from "../src/check";

const help = "[allow]\napp/help/\ntests/help.test.ts\n[require]\napp/help/page.tsx\ntests/help.test.ts";
const zeroCounts = { out_of_scope: 0, missing_required: 0, required_deleted: 0 };

function z(...tokens: string[]): string {
  return `${tokens.join("\0")}\0`;
}

describe("staged patch verdicts", () => {
  test("passes when both required files are changed inside scope, normalizing record paths", () => {
    expect(checkNameStatusZ(help, z("M", "./app\\help//page.tsx", "T", "tests/help.test.ts"))).toEqual({
      status: "pass", verdict: "PASS", checkedFiles: 2, violations: [], counts: zeroCounts,
    });
  });

  test("flags an out-of-scope change in an allow-only contract", () => {
    expect(checkNameStatusZ("[allow]\napp/help/", z("M", "app/helpful/x.ts"))).toMatchObject({
      status: "fail", verdict: "FAIL", violations: [{ kind: "out_of_scope", path: "app/helpful/x.ts" }],
    });
  });

  test("flags a missing required file, skipping scope checks in a require-only contract", () => {
    expect(checkNameStatusZ("[require]\nneeded", z("A", "elsewhere"))).toMatchObject({
      status: "fail", violations: [{ kind: "missing_required", pattern: "needed" }],
    });
  });

  test("flags a directly deleted required file as deleted, not missing", () => {
    expect(checkNameStatusZ(help, z("D", "app/help/page.tsx", "M", "tests/help.test.ts"))).toMatchObject({
      status: "fail", violations: [{ kind: "required_deleted", pattern: "app/help/page.tsx" }],
    });
  });

  test("flags a required path renamed away even if both paths are in scope", () => {
    expect(checkNameStatusZ(help, z("R100", "./app/help/page.tsx", "app/help/new.tsx", "M", "tests/help.test.ts"))).toMatchObject({
      status: "fail", violations: [{ kind: "required_deleted", pattern: "app/help/page.tsx" }],
    });
  });

  test("checks a rename's source for scope and counts its destination as a change", () => {
    expect(checkNameStatusZ(help, z("R100", "./outside//file", "app/help/page.tsx", "M", "tests/help.test.ts"))).toMatchObject({
      status: "fail", checkedFiles: 2, violations: [{ kind: "out_of_scope", path: "outside/file" }],
    });
  });

  test("a copy satisfies its required destination but neither satisfies nor deletes its source", () => {
    expect(checkNameStatusZ(help, z("C090", "app/help/page.tsx", "tests/help.test.ts"))).toMatchObject({
      status: "fail", checkedFiles: 1, violations: [{ kind: "missing_required", pattern: "app/help/page.tsx" }],
    });
  });

  test("checks both sides of a copy for scope", () => {
    expect(checkNameStatusZ("[allow]\nsrc/", z("C100", "old.txt", "new.txt"))).toMatchObject({
      status: "fail", checkedFiles: 1, violations: [
        { kind: "out_of_scope", path: "new.txt" }, { kind: "out_of_scope", path: "old.txt" },
      ],
    });
  });

  test("deduplicates normalized paths, counts violations, and sorts by kind then code units", () => {
    const contract = "[allow]\nsrc/\n[require]\nsrc/z\nsrc/b\nsrc/a\nsrc/A";
    const result: CheckResult = {
      status: "fail", verdict: "FAIL", checkedFiles: 5,
      violations: [
        { kind: "out_of_scope", path: "Z" },
        { kind: "out_of_scope", path: "a" },
        { kind: "missing_required", pattern: "src/A" },
        { kind: "missing_required", pattern: "src/a" },
        { kind: "required_deleted", pattern: "src/b" },
        { kind: "required_deleted", pattern: "src/z" },
      ],
      counts: { out_of_scope: 2, missing_required: 2, required_deleted: 2 },
    };
    expect(checkNameStatusZ(contract, z("A", "a", "D", "src/z", "M", "./a", "A", "Z", "D", "src/b"))).toEqual(result);
    expect(checkNameStatusZ(contract, z("D", "src/b", "A", "Z", "M", "./a", "D", "src/z", "A", "a"))).toEqual(result);
  });

  test("reports no staged changes for empty input and for an empty record list", () => {
    const expected: CheckResult = {
      status: "error", verdict: "FAIL", errorCode: "NO_STAGED_CHANGES",
      message: "No staged changes. Run `git add` first.", checkedFiles: 0, violations: [], counts: zeroCounts,
    };
    expect(checkNameStatusZ(help, "")).toEqual(expected);
    expect(checkRecords({ allow: ["app/help/"], require: [] }, [])).toEqual(expected);
  });

  test("does not partially judge valid records followed by invalid input", () => {
    expect(checkNameStatusZ(help, z("M", "outside", "X", "file"))).toMatchObject({
      status: "error", verdict: "FAIL", errorCode: "INVALID_INPUT", checkedFiles: 0, violations: [], counts: zeroCounts,
    });
  });

  test("reports contract errors before considering the input", () => {
    expect(checkNameStatusZ("# no entries", "")).toEqual({
      status: "error", verdict: "FAIL", errorCode: "CONTRACT_ERROR", message: "Empty contract",
      checkedFiles: 0, violations: [{ kind: "contract_error", message: "Empty contract" }], counts: zeroCounts,
    });
  });

  test("a re-added required path is satisfied even if it was also deleted", () => {
    expect(checkRecords({ allow: [], require: ["kept"] }, [
      { status: "A", path: "kept" }, { status: "D", path: "kept" },
    ])).toEqual({ status: "pass", verdict: "PASS", checkedFiles: 2, violations: [], counts: zeroCounts });
  });

  test("rejects traversal, dot segments, and absolute paths as invalid input", () => {
    for (const path of ["src/../outside", "src/./a.ts", "/abs/path.ts"]) {
      expect(checkNameStatusZ("[allow]\nsrc/\n", z("M", path))).toEqual({
        status: "error", verdict: "FAIL", errorCode: "INVALID_INPUT",
        message: `Invalid path ${JSON.stringify(path)}.`,
        checkedFiles: 0, violations: [], counts: zeroCounts,
      });
    }
    expect(checkNameStatusZ("[allow]\nsrc/\n", z("R100", "src/../old.ts", "src/a.ts"))).toMatchObject({
      status: "error", verdict: "FAIL", errorCode: "INVALID_INPUT", checkedFiles: 0, violations: [], counts: zeroCounts,
    });
  });

  test("accepts and normalizes a leading ./ path", () => {
    expect(checkNameStatusZ("[allow]\nsrc/\n", z("M", "./src/a.ts"))).toEqual({
      status: "pass", verdict: "PASS", checkedFiles: 1, violations: [], counts: zeroCounts,
    });
  });
});
