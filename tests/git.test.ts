import { describe, expect, test } from "bun:test";
import { parseNameStatusZ } from "../src/git";

describe("parseNameStatusZ", () => {
  test("parses single-path statuses in input order", () => {
    expect(parseNameStatusZ("A\0new\0M\0edited\0D\0gone\0T\0link\0")).toEqual({
      ok: true,
      records: [
        { status: "A", path: "new" },
        { status: "M", path: "edited" },
        { status: "D", path: "gone" },
        { status: "T", path: "link" },
      ],
    });
  });

  test("parses a rename's old path, new path, and score", () => {
    expect(parseNameStatusZ("R100\0old.txt\0new.txt\0")).toEqual({
      ok: true,
      records: [{ status: "R", oldPath: "old.txt", path: "new.txt", score: 100 }],
    });
  });

  test("parses copy scores as numbers", () => {
    expect(parseNameStatusZ("C075\0source\0copy\0")).toEqual({
      ok: true,
      records: [{ status: "C", oldPath: "source", path: "copy", score: 75 }],
    });
  });

  test("preserves whitespace, quotes, and Unicode in filenames", () => {
    const path = ' café/"a b"\tline\n.txt ';
    expect(parseNameStatusZ(`M\0${path}\0`)).toEqual({ ok: true, records: [{ status: "M", path }] });
  });

  test("rejects a missing final NUL", () => {
    expect(parseNameStatusZ("M\0file")).toEqual({
      ok: false,
      error: { code: "TRUNCATED", message: "Input is truncated or not in -z name-status format." },
    });
  });

  test("rejects unsupported statuses and escapes the offending token", () => {
    for (const token of ["X", 'X\n"', "R10", "M100", "A\n"]) {
      const result = parseNameStatusZ(`M\0valid\0${token}\0file\0`);
      expect(result).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_STATUS" } });
      if (!result.ok) expect(result.error.message).toContain(JSON.stringify(token));
    }
  });

  test("rejects empty tokens, including an extra trailing NUL", () => {
    for (const input of ["\0", "A\0\0M\0file\0", "A\0file\0\0"]) {
      expect(parseNameStatusZ(input)).toMatchObject({ ok: false, error: { code: "EMPTY_RECORD" } });
    }
  });

  test("reports empty input with staging guidance", () => {
    expect(parseNameStatusZ("")).toEqual({
      ok: false,
      error: { code: "EMPTY_INPUT", message: "No staged changes. Run `git add` first." },
    });
  });

  test("rejects a rename with no destination", () => {
    expect(parseNameStatusZ("R100\0old\0")).toMatchObject({ ok: false, error: { code: "MISSING_PATH" } });
  });

  test("rejects a single-path status with no path", () => {
    expect(parseNameStatusZ("D\0")).toMatchObject({ ok: false, error: { code: "MISSING_PATH" } });
  });

  test("rejects traversal, dot segments, and absolute paths", () => {
    for (const path of ["src/../outside", "src/./a.ts", "/abs/path.ts", ".", "./"]) {
      const result = parseNameStatusZ(`M\0${path}\0`);
      expect(result).toMatchObject({ ok: false, error: { code: "INVALID_PATH" } });
      if (!result.ok) expect(result.error.message).toContain(JSON.stringify(path));
    }
  });

  test("rejects a rename whose old path contains traversal or a dot segment", () => {
    for (const oldPath of ["src/../old.ts", "src/./old.ts", "/old.ts"]) {
      const result = parseNameStatusZ(`R100\0${oldPath}\0src/new.ts\0`);
      expect(result).toMatchObject({ ok: false, error: { code: "INVALID_PATH" } });
      if (!result.ok) expect(result.error.message).toContain(JSON.stringify(oldPath));
    }
  });

  test("accepts leading ./ and repeated or backslash separators", () => {
    for (const path of ["./src/a.ts", ".//src//a.ts", ".\\src\\a.ts"]) {
      expect(parseNameStatusZ(`M\0${path}\0`)).toEqual({ ok: true, records: [{ status: "M", path }] });
    }
  });
});
