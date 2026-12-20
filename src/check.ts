import { isAllowed, normalizePath, parseContract, type Contract } from "./contract";
import { parseNameStatusZ, type ChangeRecord } from "./git";

export type Violation =
  | { kind: "out_of_scope"; path: string }
  | { kind: "missing_required"; pattern: string }
  | { kind: "required_deleted"; pattern: string }
  | { kind: "contract_error"; message: string };

export interface CheckResult {
  status: "pass" | "fail" | "error";
  verdict: "PASS" | "FAIL";
  errorCode?: "INVALID_INPUT" | "NO_STAGED_CHANGES" | "CONTRACT_ERROR";
  message?: string;
  checkedFiles: number;
  violations: Violation[];
  counts: { out_of_scope: number; missing_required: number; required_deleted: number };
}

const kindOrder = { out_of_scope: 0, missing_required: 1, required_deleted: 2, contract_error: 3 };
const noStagedChanges = "No staged changes. Run `git add` first.";

function violationText(violation: Violation): string {
  if (violation.kind === "out_of_scope") return violation.path;
  if (violation.kind === "contract_error") return violation.message;
  return violation.pattern;
}

function error(errorCode: NonNullable<CheckResult["errorCode"]>, message: string): CheckResult {
  return {
    status: "error",
    verdict: "FAIL",
    errorCode,
    message,
    checkedFiles: 0,
    violations: errorCode === "CONTRACT_ERROR" ? [{ kind: "contract_error", message }] : [],
    counts: { out_of_scope: 0, missing_required: 0, required_deleted: 0 },
  };
}

export function checkRecords(contract: Contract, records: ChangeRecord[]): CheckResult {
  if (records.length === 0) return error("NO_STAGED_CHANGES", noStagedChanges);

  const outOfScope = new Set<string>();
  const satisfied = new Set<string>();
  const deleted = new Set<string>();
  const checkScope = (path: string) => {
    if (contract.allow.length > 0 && !isAllowed(path, contract.allow)) outOfScope.add(path);
  };

  for (const record of records) {
    const path = normalizePath(record.path);
    checkScope(path);
    (record.status === "D" ? deleted : satisfied).add(path);
    if ((record.status === "R" || record.status === "C") && record.oldPath !== undefined) {
      const oldPath = normalizePath(record.oldPath);
      checkScope(oldPath);
      if (record.status === "R") deleted.add(oldPath);
    }
  }

  const violations: Violation[] = [];
  const counts = { out_of_scope: outOfScope.size, missing_required: 0, required_deleted: 0 };
  for (const path of outOfScope) violations.push({ kind: "out_of_scope", path });
  for (const pattern of contract.require) {
    if (satisfied.has(pattern)) continue;
    const kind = deleted.has(pattern) ? "required_deleted" : "missing_required";
    violations.push({ kind, pattern });
    counts[kind]++;
  }

  violations.sort((a, b) => {
    const byKind = kindOrder[a.kind] - kindOrder[b.kind];
    if (byKind !== 0) return byKind;
    const left = violationText(a);
    const right = violationText(b);
    return left < right ? -1 : right < left ? 1 : 0;
  });

  return {
    status: violations.length ? "fail" : "pass",
    verdict: violations.length ? "FAIL" : "PASS",
    checkedFiles: records.length,
    violations,
    counts,
  };
}

export function checkNameStatusZ(contractText: string, zInput: string): CheckResult {
  const parsedContract = parseContract(contractText);
  if (!parsedContract.ok) return error("CONTRACT_ERROR", parsedContract.message);
  const input = parseNameStatusZ(zInput);
  if (!input.ok) {
    return error(input.error.code === "EMPTY_INPUT" ? "NO_STAGED_CHANGES" : "INVALID_INPUT", input.error.message);
  }
  return checkRecords(parsedContract.contract, input.records);
}
