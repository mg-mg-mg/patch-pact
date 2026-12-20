"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { checkNameStatusZ, type Violation } from "../src/check";
import { buildCorrectionRequest } from "../src/correction";

const REPO = "https://github.com/mg-mg-mg/patch-pact";
const DEMO_CONTRACT = `# Help page scope
[allow]
app/help/
tests/help.test.ts

[require]
app/help/page.tsx
tests/help.test.ts
`;
const DEMO_FAIL = { name: "demo-fail.status", text: "M\0app/help/page.tsx\0M\0.github/workflows/ci.yml\0" };
const DEMO_PASS = { name: "demo-fixed.status", text: "M\0app/help/page.tsx\0M\0tests/help.test.ts\0" };
const UPLOAD_CHECK_CONTRACT = "[allow]\n**";

const violationDetails = {
  out_of_scope: { label: "Out of scope", action: "Revert this change or explain why it belongs in scope." },
  missing_required: { label: "Missing required", action: "Add or restore this required path." },
  required_deleted: { label: "Required deleted", action: "Restore the deleted required path." },
  contract_error: { label: "Contract error", action: "Fix the scope contract and check again." },
} satisfies Record<Violation["kind"], { label: string; action: string }>;

const countKinds = ["out_of_scope", "missing_required", "required_deleted"] as const;

type Patch = { name: string; text: string };
type Upload = { state: "reading" | "error"; name: string } | ({ state: "ready" } & Patch);

// Only called after the engine has validated the contract. Project its entries
// into the correction template without making a second validation decision here.
function correctionScope(text: string) {
  const entries = { allow: [] as string[], require: [] as string[] };
  let section: keyof typeof entries = "allow";
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line === "[allow]" || line === "[require]") {
      section = line === "[allow]" ? "allow" : "require";
    } else {
      entries[section].push(line.replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/^(?:\.\/)+/, ""));
    }
  }
  return entries;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    const focused = document.activeElement;
    field.value = text;
    field.readOnly = true;
    field.tabIndex = -1;
    field.className = "clipboard-fallback";
    document.body.append(field);
    try {
      field.focus({ preventScroll: true });
      field.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    }
  }
}

function CorrectionRequest({ text }: { text: string }) {
  const [status, setStatus] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  async function copy() {
    if (status === "copying") return;
    setStatus("copying");
    setStatus(await copyText(text) ? "copied" : "failed");
  }

  return (
    <div className="correction">
      <div className="correction-heading">
        <div>
          <h3>Correction request</h3>
          <p>Send this back to your coding agent with the original task.</p>
        </div>
        <button type="button" className="button" onClick={copy}>Copy correction request</button>
      </div>
      <pre>{text}</pre>
      <p className="copy-status" role="status">
        {status === "copied" && "Copied to clipboard."}
        {status === "failed" && "Copy failed — select the text and copy manually."}
      </p>
    </div>
  );
}

export default function Home() {
  const [contract, setContract] = useState(DEMO_CONTRACT);
  const [upload, setUpload] = useState<Upload | null>(null);
  const selection = useRef(0);
  const patch = upload?.state === "ready" ? upload : null;

  // Parsing feedback remains available even while the editable contract is invalid.
  const parsed = useMemo(() => patch && checkNameStatusZ(UPLOAD_CHECK_CONTRACT, patch.text), [patch]);
  const result = useMemo(() => patch && checkNameStatusZ(contract, patch.text), [contract, patch]);
  const correction = useMemo(
    () => result && (result.status === "fail" || result.violations.length > 0)
      ? buildCorrectionRequest(correctionScope(contract), result.violations)
      : null,
    [contract, result],
  );

  function loadDemo(patch: Patch) {
    selection.current++;
    setUpload({ state: "ready", ...patch });
  }

  async function readPatch(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    event.currentTarget.value = "";
    const request = ++selection.current;
    setUpload({ state: "reading", name: file.name });
    try {
      const text = await file.text();
      if (selection.current === request) setUpload({ state: "ready", name: file.name, text });
    } catch {
      if (selection.current === request) setUpload({ state: "error", name: file.name });
    }
  }

  const verdict = result ? (result.status === "error" ? "ERROR" : result.verdict)
    : upload?.state === "error" ? "ERROR" : null;

  return (
    <>
      <a className="skip-link" href="#workspace">Skip to checker</a>
      <header className="topbar">
        <div className="frame topbar-inner">
          <div className="wordmark">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="26" height="26">
              <path d="M8 4H4v16h4m8-16h4v16h-4M8 12l3 3 5-6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            PATCH PACT
          </div>
          <nav aria-label="Project">
            <a className="repo-link" href={REPO}>GitHub <span aria-hidden="true">↗</span></a>
          </nav>
        </div>
      </header>

      <main className="frame" id="workspace" tabIndex={-1}>
        <div className="intro">
          <p className="eyebrow"><span className="signal" aria-hidden="true" /> Staged patch scope checker</p>
          <h1>Trust the agent.<br /><span>Verify the patch.</span></h1>
          <p className="explainer">Existing tests passing does not mean the patch followed the task. Paste a scope contract and the staged patch file to check what changed without permission — and what never changed at all.</p>
        </div>

        <div className="inputs">
          <section className="panel" aria-labelledby="contract-title">
            <h2 id="contract-title"><span className="step" aria-hidden="true">01</span> Scope contract</h2>
            <p className="hint" id="contract-hint">One pattern per line. <code>[allow]</code> accepts exact paths, <code>dir/</code>, <code>*</code>, <code>**</code>. <code>[require]</code> accepts exact paths.</p>
            <textarea aria-labelledby="contract-title" aria-describedby="contract-hint" className="editor" value={contract} onChange={(event) => setContract(event.currentTarget.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" rows={9} />
            <button className="button" type="button" onClick={() => setContract(DEMO_CONTRACT)}>Load demo contract</button>
          </section>

          <section className="panel patch-panel" aria-labelledby="patch-title">
            <h2 id="patch-title"><span className="step" aria-hidden="true">02</span> Staged patch</h2>
            <p className="hint" id="upload-hint">Choose a Git name-status file (<code>.status</code> or <code>.txt</code>).</p>
            <div className="upload">
              <input type="file" accept=".status,.txt" aria-label="Upload git name-status -z file" aria-describedby="upload-hint git-command" onChange={readPatch} />
              <div className="file-status" aria-live="polite">
                {upload ? <><b>{upload.name}</b><span className={upload.state === "error" || parsed?.status === "error" ? "warning" : undefined}>
                  {upload.state === "reading" ? "Reading file…" : upload.state === "error" ? "Could not read this file. Choose it again or try another file."
                    : parsed?.message ?? `${parsed?.checkedFiles ?? 0} staged ${(parsed?.checkedFiles ?? 0) === 1 ? "change" : "changes"} parsed`}
                </span></> : <span>No patch loaded yet.</span>}
              </div>
            </div>
            <div className="command" id="git-command">
              <span>Generate with:</span>
              <code>git diff --cached --name-status -z --find-renames &gt; patch.status</code>
            </div>
            <div className="demo-buttons">
              <button className="button demo-fail" type="button" onClick={() => loadDemo(DEMO_FAIL)}>Load demo patch (FAIL)</button>
              <button className="button demo-pass" type="button" onClick={() => loadDemo(DEMO_PASS)}>Load fixed patch (PASS)</button>
            </div>
          </section>
        </div>

        <section className="panel result" aria-labelledby="result-title" aria-live="polite">
          <h2 id="result-title"><span className="step" aria-hidden="true">03</span> Result</h2>
          <div className="verdict-line">
            <span className={`verdict ${verdict?.toLowerCase() ?? "waiting"}`}>{verdict ?? "Ready"}</span>
            <p>{result?.status === "pass" ? "The staged changes satisfy the scope contract."
              : result?.status === "fail" ? "The staged changes do not satisfy the scope contract."
              : result?.message ?? (upload?.state === "error" ? "The staged patch could not be read."
              : upload?.state === "reading" ? "Reading the staged patch…" : "Upload a staged patch or load a demo to see your result.")}</p>
          </div>
          {result && <dl className="counts">
            {countKinds.map((kind) => <div key={kind}>
              <dt>{violationDetails[kind].label}</dt><dd>{result.counts[kind]}</dd>
            </div>)}
          </dl>}
          {!!result?.violations.length && (
            <table aria-label="Scope violations">
              <thead><tr><th scope="col">Kind</th><th scope="col">Path or pattern</th><th scope="col">What to do</th></tr></thead>
              <tbody>{result.violations.map((violation) => {
                const detail = violationDetails[violation.kind];
                const subject = violation.kind === "out_of_scope" ? violation.path : violation.kind === "contract_error" ? violation.message : violation.pattern;
                return <tr key={`${violation.kind}:${subject}`}>
                  <td>{detail.label}</td>
                  <td>{violation.kind === "contract_error" ? subject : <code>{JSON.stringify(subject)}</code>}</td>
                  <td>{detail.action}</td>
                </tr>;
              })}</tbody>
            </table>
          )}
          {correction && <CorrectionRequest key={correction} text={correction} />}
        </section>
      </main>

      <footer className="frame footer">
        <p>Runs entirely in your browser. Nothing is uploaded. Local-only checker — no AI is called at runtime.</p>
        <a href={`${REPO}/blob/main/docs/evaluation.md`}>Evaluation notes <span aria-hidden="true">↗</span></a>
      </footer>
    </>
  );
}
