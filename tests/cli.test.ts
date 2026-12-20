import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli } from "../cli";

function invoke(args: string[]) {
  let stdout = "";
  let stderr = "";
  const code = runCli(args, {
    stdout: (text) => { stdout += text; },
    stderr: (text) => { stderr += text; },
  });
  return { code, stdout, stderr };
}

function withRepo(run: (fixture: {
  dir: string;
  write: (path: string, contents: string) => void;
  git: (...args: string[]) => void;
  args: string[];
}) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "patch-pact-cli-"));
  try {
    const git = (...args: string[]) => {
      execFileSync("git", ["-C", dir, ...args], { stdio: "pipe" });
    };
    const write = (path: string, contents: string) => writeFileSync(join(dir, path), contents);
    git("init", "--quiet", "--template=");
    mkdirSync(join(dir, "src"));
    write("src/help.ts", "old\n");
    write("src/help.test.ts", "old test\n");
    write("ci.yml", "original\n");
    git("add", "-A");
    git("-c", "user.name=Patch Pact", "-c", "user.email=patch-pact", "-c", "commit.gpgsign=false", "commit", "-qm", "Initial commit");
    const contract = join(dir, "scope.pact");
    write("scope.pact", "[allow]\nsrc/\n[require]\nsrc/help.ts\nsrc/help.test.ts\n");
    run({ dir, write, git, args: ["--repo", dir, "--contract", contract] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("runCli", () => {
  test("reports both staged violations with corrections, then passes the corrected index", () => {
    withRepo(({ write, git, args }) => {
      write("src/help.ts", "new\n");
      write("ci.yml", "unintended\n");
      git("add", "--", "src/help.ts", "ci.yml");
      // An unstaged edit must not satisfy a requirement.
      write("src/help.test.ts", "new test\n");

      const fail = invoke(args);
      expect(fail.code).toBe(1);
      expect(fail.stderr).toBe("");
      expect(fail.stdout).toContain("PATCH PACT  FAIL  2 violation(s)\n");
      expect(fail.stdout).toMatch(/  out_of_scope +ci\.yml\n  missing_required +src\/help\.test\.ts\n/);
      expect(fail.stdout).toContain('--- Correction request ---\nPlease revise');
      expect(fail.stdout).toContain('- Missing required change: "src/help.test.ts"');

      git("restore", "--source=HEAD", "--staged", "--worktree", "--", "ci.yml");
      git("add", "--", "src/help.test.ts");
      const pass = invoke(args);
      expect(pass.code).toBe(0);
      expect(pass.stderr).toBe("");
      expect(pass.stdout).toContain("PATCH PACT  PASS  2 staged file(s) satisfy the contract.\nContract: ");
      expect(pass.stdout).not.toContain("Correction request");
    });
  });

  test("reports an unreadable contract as an error", () => {
    withRepo(({ dir }) => {
      const result = invoke(["--repo", dir, "--contract", join(dir, "missing.pact")]);
      expect(result.code).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("PATCH PACT  ERROR  Cannot read contract");
      expect(result.stderr).toContain("missing.pact");
    });
  });

  test("reports no staged changes on stderr or as a single JSON result", () => {
    withRepo(({ args }) => {
      const human = invoke(args);
      expect(human).toEqual({
        code: 2, stdout: "", stderr: "PATCH PACT  ERROR  No staged changes. Run `git add` first.\n",
      });
      const json = invoke([...args, "--json"]);
      expect(json.code).toBe(2);
      expect(json.stderr).toBe("");
      expect(JSON.parse(json.stdout)).toMatchObject({ status: "error", errorCode: "NO_STAGED_CHANGES", checkedFiles: 0 });
    });
  });

  test("prints only the engine result as JSON on a scope failure", () => {
    withRepo(({ git, write, args }) => {
      write("ci.yml", "unexpected\n");
      git("add", "--", "ci.yml");
      const result = invoke(["--", ...args, "--json"]);
      expect(result.code).toBe(1);
      expect(result.stderr).toBe("");
      expect(JSON.parse(result.stdout)).toMatchObject({
        status: "fail", verdict: "FAIL", checkedFiles: 1,
        counts: { out_of_scope: 1, missing_required: 2, required_deleted: 0 },
      });
    });
  });

  test("rejects missing contract arguments with usage guidance", () => {
    for (const args of [[], ["--contract", "--json"]]) {
      const result = invoke(args);
      expect(result.code).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("Usage: bun run cli.ts");
    }
  });

  test("reports Git errors separately from engine results", () => {
    withRepo(({ dir, args }) => {
      const result = invoke(["--repo", join(dir, "missing-directory"), ...args.slice(2)]);
      expect(result.code).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("PATCH PACT  ERROR  Git failed:");
    });
  });
});
