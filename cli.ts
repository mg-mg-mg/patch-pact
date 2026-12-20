import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { checkNameStatusZ, type Violation } from "./src/check";
import { parseContract } from "./src/contract";
import { buildCorrectionRequest } from "./src/correction";

interface CliIO {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const usage = "Usage: bun run cli.ts [--repo <dir>] --contract <file.pact> [--json]";

function displayPath(path: string): string {
  return JSON.stringify(path).slice(1, -1);
}

function violationLine(violation: Violation): string {
  const value = violation.kind === "out_of_scope" ? violation.path
    : violation.kind === "contract_error" ? violation.message : violation.pattern;
  return `  ${violation.kind.padEnd(19)}${displayPath(value)}\n`;
}

export function runCli(argv: string[], io: CliIO = {
  stdout: (text) => { process.stdout.write(text); },
  stderr: (text) => { process.stderr.write(text); },
}): number {
  const error = (message: string): 2 => {
    io.stderr(`PATCH PACT  ERROR  ${message}\n`);
    return 2;
  };

  let repo = ".";
  let contractFile: string | undefined;
  let json = false;
  // `bun run check -- ...` may forward the separator to the script.
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--json") {
      json = true;
    } else if (arg === "--repo" || arg === "--contract") {
      const value = args[++i];
      if (!value || value.startsWith("--")) return error(`Missing value for ${arg}.\n${usage}`);
      if (arg === "--repo") repo = value;
      else contractFile = value;
    } else {
      return error(`Unknown argument ${JSON.stringify(arg)}.\n${usage}`);
    }
  }
  if (contractFile === undefined) return error(`--contract is required.\n${usage}`);

  let contractText: string;
  try {
    contractText = readFileSync(contractFile, "utf8");
  } catch (cause) {
    return error(`Cannot read contract ${JSON.stringify(contractFile)}: ${String(cause)}`);
  }

  const git = spawnSync("git", ["-C", repo, "diff", "--cached", "--name-status", "-z", "--find-renames"], {
    encoding: "utf8",
  });
  if (git.status !== 0 || git.error) {
    return error(`Git failed: ${git.error?.message || git.stderr?.trim() || git.signal || `exit ${git.status}`}`);
  }

  const result = checkNameStatusZ(contractText, git.stdout);
  const code = result.status === "pass" ? 0 : result.status === "fail" ? 1 : 2;
  if (json) {
    io.stdout(`${JSON.stringify(result, null, 2)}\n`);
  } else if (result.status === "error") {
    return error(result.message ?? result.errorCode ?? "Unknown check error.");
  } else if (result.status === "pass") {
    io.stdout(`PATCH PACT  PASS  ${result.checkedFiles} staged file(s) satisfy the contract.\nContract: ${displayPath(contractFile)}\n`);
  } else {
    io.stdout(`PATCH PACT  FAIL  ${result.violations.length} violation(s)\n`);
    io.stdout(result.violations.map(violationLine).join(""));
    const parsed = parseContract(contractText);
    const correction = parsed.ok ? buildCorrectionRequest(parsed.contract, result.violations) : null;
    if (correction) io.stdout(`\n--- Correction request ---\n${correction}\n`);
  }
  return code;
}

if (import.meta.main) process.exit(runCli(process.argv.slice(2)));
