export type ChangeStatus = "A" | "M" | "D" | "T" | "R" | "C";

export interface ChangeRecord {
  status: ChangeStatus;
  score?: number;
  path: string;
  oldPath?: string;
}

export interface ParseError {
  code: "EMPTY_INPUT" | "TRUNCATED" | "EMPTY_RECORD" | "UNSUPPORTED_STATUS" | "MISSING_PATH" | "INVALID_PATH";
  message: string;
}

type ParseResult = { ok: true; records: ChangeRecord[] } | { ok: false; error: ParseError };

function error(code: ParseError["code"], message: string): ParseResult {
  return { ok: false, error: { code, message } };
}

function isSafePath(path: string): boolean {
  const normalized = path.replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/^(?:\.\/)+/, "");
  if (normalized === "" || normalized.startsWith("/")) return false;
  return !normalized.split("/").some((segment) => segment === "." || segment === "..");
}

export function parseNameStatusZ(input: string): ParseResult {
  if (input.length === 0) {
    return error("EMPTY_INPUT", "No staged changes. Run `git add` first.");
  }
  if (!input.endsWith("\0")) {
    return error("TRUNCATED", "Input is truncated or not in -z name-status format.");
  }

  const tokens = input.slice(0, -1).split("\0");
  if (tokens.includes("")) {
    return error("EMPTY_RECORD", "Input contains an empty name-status token.");
  }

  const records: ChangeRecord[] = [];
  const stream = tokens.values();
  for (const token of stream) {
    if (!/^(A|M|D|T|R\d{3}|C\d{3})$/.test(token)) {
      return error("UNSUPPORTED_STATUS", `Unsupported status: ${JSON.stringify(token)}.`);
    }

    const first = stream.next().value;
    if (first === undefined) {
      return error("MISSING_PATH", `Missing path for status ${token}.`);
    }
    if (!isSafePath(first)) {
      return error("INVALID_PATH", `Invalid path ${JSON.stringify(first)}.`);
    }
    if (token === "A" || token === "M" || token === "D" || token === "T") {
      records.push({ status: token, path: first });
    } else {
      const second = stream.next().value;
      if (second === undefined) {
        return error("MISSING_PATH", `Missing destination path for status ${token}.`);
      }
      if (!isSafePath(second)) {
        return error("INVALID_PATH", `Invalid path ${JSON.stringify(second)}.`);
      }
      records.push({
        status: token.startsWith("R") ? "R" : "C",
        score: Number(token.slice(1)),
        oldPath: first,
        path: second,
      });
    }
  }

  return { ok: true, records };
}
