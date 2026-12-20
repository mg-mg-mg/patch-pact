import { readFileSync, writeFileSync } from "node:fs";
import { checkNameStatusZ, type Violation } from "../src/check";
import { cases } from "./cases";

const start = "<!-- EVAL:START -->";
const end = "<!-- EVAL:END -->";
const file = new URL("../docs/evaluation.md", import.meta.url);

function violationValue(violation: Violation): string {
  if (violation.kind === "out_of_scope") return violation.path;
  if (violation.kind === "contract_error") return violation.message;
  return violation.pattern;
}

function violationKey(violation: Violation): string {
  return JSON.stringify([violation.kind, violationValue(violation)]);
}

function mdCell(text: string): string {
  return text.replaceAll("\\", "\\\\").replaceAll("|", "\\|").replace(/\r?\n|\r/g, "\\n");
}

function evaluate(): void {
  let totalFP = 0;
  let totalFN = 0;
  let totalMs = 0;
  const mismatches: string[] = [];
  const rows = cases.map(({ id, size, scenario, contractText, zInput, expected }, index) => {
    const begin = performance.now();
    const result = checkNameStatusZ(contractText, zInput);
    const elapsed = performance.now() - begin;
    const expectedKeys = new Set(expected.violations.map(violationKey));
    const actualKeys = new Set(result.violations.map(violationKey));
    const fp = [...actualKeys].filter((key) => !expectedKeys.has(key)).length;
    const fn = [...expectedKeys].filter((key) => !actualKeys.has(key)).length;
    if (fp || fn || result.status !== expected.status || result.checkedFiles !== size) mismatches.push(id);
    totalFP += fp;
    totalFN += fn;
    totalMs += elapsed;
    const violations = result.violations.map((v) => mdCell(`${v.kind}: ${violationValue(v)}`)).join("; ") || "—";
    return `| ${index + 1} | ${size} | ${scenario} | ${expected.status} | ${result.status} | ${violations} | ${fp} | ${fn} | ${elapsed.toFixed(3)} |`;
  });
  rows.push(`| **${cases.length} cases** | — | — | — | — | — | **${totalFP}** | **${totalFN}** | **${totalMs.toFixed(3)}** |`);

  const measured = [
    "",
    "| # | Paths | Scenario | Expected | Actual | Violations | FP | FN | ms |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");

  const markdown = readFileSync(file, "utf8");
  const from = markdown.indexOf(start);
  const to = markdown.indexOf(end);
  if (from === -1 || to < from + start.length || from !== markdown.lastIndexOf(start) || to !== markdown.lastIndexOf(end)) {
    throw new Error("Expected one ordered pair of evaluation markers.");
  }
  const previous = markdown.slice(from + start.length, to);
  // Wall-clock measurements vary. Reuse the published timing snapshot only when
  // the generated report is identical apart from the numeric timing cells.
  const withoutTimings = (table: string) => table.replace(/ \| (?:\*\*\d+\.\d{3}\*\*|\d+\.\d{3}) \|$/gm, " | <time> |");
  const table = withoutTimings(previous) === withoutTimings(measured) ? previous : measured;
  const generated = markdown.slice(0, from + start.length) + table + markdown.slice(to);
  if (generated !== markdown) writeFileSync(file, generated);

  console.log(`Evaluation: ${cases.length} cases, ${totalFP} FP, ${totalFN} FN.`);
  if (mismatches.length > 0) {
    console.error(`Mismatched cases: ${mismatches.join(", ")}`);
    process.exitCode = 1;
  }
}

try {
  evaluate();
} catch (error) {
  console.error(`Evaluation failed: ${String(error)}`);
  process.exitCode = 1;
}
