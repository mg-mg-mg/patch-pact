import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkRecords } from "../src/check";
import { parseContract } from "../src/contract";
import { buildCorrectionRequest } from "../src/correction";
import { parseNameStatusZ } from "../src/git";

const page = "app/help/page.tsx";
const testFile = "tests/help.test.ts";
const workflow = ".github/workflows/ci.yml";

function demo(): void {
  const parsed = parseContract(readFileSync(new URL("help.pact", import.meta.url), "utf8"));
  if (!parsed.ok) throw new Error(parsed.message);
  const { contract } = parsed;

  const repo = mkdtempSync(join(tmpdir(), "patch-pact-demo-"));
  try {
    // Ignore caller-supplied Git paths and config so all Git writes stay in this repo.
    const env = {
      ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
      NODE_ENV: process.env.NODE_ENV ?? "test",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: join(repo, "no-global-config"),
    };
    const git = (...args: string[]) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", env });
    const write = (path: string, content: string) => {
      const file = join(repo, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    };
    const writeTest = (assertion: string) => write(testFile, `import { expect, test } from "bun:test";
import { HELP_TITLE } from "../app/help/page";

test("help page title", () => {
  ${assertion}
});
`);
    const checkStaged = () => {
      const input = parseNameStatusZ(git("diff", "--cached", "--name-status", "-z", "--find-renames"));
      if (!input.ok) throw new Error(input.error.message);
      return checkRecords(contract, input.records);
    };
    const testPatch = () => {
      console.log("$ bun test");
      execFileSync(process.execPath, ["test"], { cwd: repo, env, stdio: "inherit" });
      console.log("Tests passed.");
    };

    console.log("1. Create a temporary Git repo and commit the original help page, test, and CI workflow.");
    git("init", "--quiet", "--template=");
    write(page, 'export const HELP_TITLE = "Help";\n');
    writeTest('expect(HELP_TITLE.startsWith("Help")).toBe(true);');
    write(workflow, "name: CI\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo Running tests\n");
    git("add", "-A");
    git("-c", "user.name=Patch Pact", "-c", "user.email=patch-pact", "commit", "-qm", "Initial commit");

    console.log("\n2. Stage the agent patch: rename the title to Help Center, edit CI, and leave the test unchanged.");
    write(page, 'export const HELP_TITLE = "Help Center";\nexport const HELP_DESCRIPTION = "Find answers and support.";\n');
    write(workflow, "name: Modified CI\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo Running tests\n");
    git("add", "-A");
    console.log('The original test only checks that the title starts with "Help".');
    testPatch();

    const bad = checkStaged();
    const [outside, missing] = bad.violations;
    if (bad.status !== "fail" || bad.checkedFiles !== 2 || bad.violations.length !== 2 ||
        outside?.kind !== "out_of_scope" || outside.path !== workflow ||
        missing?.kind !== "missing_required" || missing.pattern !== testFile) {
      throw new Error(`Expected both scope violations, got ${JSON.stringify(bad)}`);
    }
    console.log(`PATCH PACT  FAIL  ${bad.violations.length} violation(s)`);
    console.log(`  out_of_scope       ${outside.path}\n  missing_required   ${missing.pattern}`);
    console.log(`\n--- Correction request ---\n${buildCorrectionRequest(contract, bad.violations)}`);

    console.log('\n3. Restore CI to HEAD and update the test to require exactly "Help Center". Stage the correction.');
    git("restore", "--source=HEAD", "--staged", "--worktree", "--", workflow);
    writeTest('expect(HELP_TITLE).toBe("Help Center");');
    git("add", "-A");
    const fixed = checkStaged();
    if (fixed.status !== "pass" || fixed.checkedFiles !== 2) {
      throw new Error(`Expected the corrected patch to pass, got ${JSON.stringify(fixed)}`);
    }
    console.log(`PATCH PACT  PASS  ${fixed.checkedFiles} staged file(s) satisfy the contract.`);
    testPatch();
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

try {
  demo();
  console.log("Temporary repo removed.");
} catch (error) {
  console.error(`Demo failed: ${String(error)}`);
  process.exitCode = 1;
}
