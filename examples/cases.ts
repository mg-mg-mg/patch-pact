type Size = 5 | 20 | 40;
type Scenario = "valid" | "out_of_scope" | "missing_required" | "combined";
type ExpectedViolation = { kind: "out_of_scope"; path: string } | { kind: "missing_required"; pattern: string };

interface EvaluationCase {
  id: string;
  size: Size;
  scenario: Scenario;
  contractText: string;
  zInput: string;
  expected: { status: "pass" | "fail"; violations: ExpectedViolation[] };
}

const contractText = `[allow]
src/help/
tests/**/*.test.ts
docs/help-*.md
[require]
src/help/index.ts
tests/help.test.ts
`;

function makeCase(size: Size, scenario: Scenario, expected: EvaluationCase["expected"]): EvaluationCase {
  const omitTest = scenario === "missing_required" || scenario === "combined";
  const touchConfig = scenario === "out_of_scope" || scenario === "combined";
  const paths = [
    "src/help/index.ts",
    omitTest ? "tests/extra.test.ts" : "tests/help.test.ts",
    touchConfig ? "config/ci.yml" : "docs/help-guide.md",
  ];
  for (let i = paths.length; i < size; i++) {
    paths.push(i % 2 === 0 ? `src/help/components/part-${i}.ts` : `tests/help/unit/part-${i}.test.ts`);
  }
  return { id: `${size}-${scenario}`, size, scenario, contractText, zInput: paths.map((path) => `M\0${path}\0`).join(""), expected };
}

// Labels are fixed by hand and do not depend on the checker or the input builder.
const valid = { status: "pass", violations: [] } satisfies EvaluationCase["expected"];
const outOfScope = { status: "fail", violations: [{ kind: "out_of_scope", path: "config/ci.yml" }] } satisfies EvaluationCase["expected"];
const missing = { status: "fail", violations: [{ kind: "missing_required", pattern: "tests/help.test.ts" }] } satisfies EvaluationCase["expected"];
const combined = { status: "fail", violations: [
  { kind: "out_of_scope", path: "config/ci.yml" },
  { kind: "missing_required", pattern: "tests/help.test.ts" },
] } satisfies EvaluationCase["expected"];

export const cases = ([5, 20, 40] as const).flatMap((size) => [
  makeCase(size, "valid", valid),
  makeCase(size, "out_of_scope", outOfScope),
  makeCase(size, "missing_required", missing),
  makeCase(size, "combined", combined),
]);
