export type Contract = { allow: string[]; require: string[] };

type ParseResult = { ok: true; contract: Contract } | { ok: false; message: string };

function normalizeSeparators(path: string): string {
  return path.replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/^(?:\.\/)+/, "");
}

export function normalizePath(path: string): string {
  return normalizeSeparators(path).replace(/\/$/, "");
}

export function parseContract(text: string): ParseResult {
  const contract: Contract = { allow: [], require: [] };
  const seen = { allow: new Set<string>(), require: new Set<string>() };
  let section: keyof Contract | undefined;

  for (const [index, raw] of text.split(/\r\n?|\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line === "[allow]" || line === "[require]") {
      section = line === "[allow]" ? "allow" : "require";
      continue;
    }
    const location = `Line ${index + 1}`;
    if (line.startsWith("[") && line.endsWith("]")) {
      return { ok: false, message: `${location}: Unknown section ${JSON.stringify(line)}.` };
    }
    if (!section) {
      return { ok: false, message: `${location}: Entry before a section.` };
    }

    const entry = normalizeSeparators(line);
    const directory = entry.endsWith("/");
    const segments = (directory ? entry.slice(0, -1) : entry).split("/");
    if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
      return { ok: false, message: `${location}: Invalid path ${JSON.stringify(line)}.` };
    }
    if (section === "require" && (directory || entry.includes("*"))) {
      return { ok: false, message: `${location}: [require] accepts only exact file paths.` };
    }
    if (section === "allow" && segments.some((s) => s !== "**" && s.includes("**"))) {
      return { ok: false, message: `${location}: ** must be a complete path segment.` };
    }
    if (seen[section].has(entry)) {
      return { ok: false, message: `${location}: Duplicate [${section}] entry ${JSON.stringify(entry)}.` };
    }
    seen[section].add(entry);
    contract[section].push(entry);
  }

  if (contract.allow.length === 0 && contract.require.length === 0) {
    return { ok: false, message: "Empty contract" };
  }
  if (contract.allow.length > 0) {
    for (const path of contract.require) {
      if (!isAllowed(path, contract.allow)) {
        return { ok: false, message: `Required path is not covered by [allow]: ${JSON.stringify(path)}` };
      }
    }
  }
  return { ok: true, contract };
}

export function matchPattern(pattern: string, path: string): boolean {
  const directory = pattern.endsWith("/");
  if (!pattern.includes("*")) {
    return directory ? path.startsWith(pattern) && path.length > pattern.length : pattern === path;
  }

  const parts = (directory ? pattern.slice(0, -1) : pattern).split("/");
  if (directory) parts.push("*", "**"); // Require at least one descendant segment.
  const segments = path === "" ? [] : path.split("/");

  // Each row marks the path prefixes that match the pattern prefix so far.
  let reachable = [true, ...segments.map(() => false)];
  for (const part of parts) {
    const next = segments.map(() => false);
    next.push(false);
    if (part === "**") {
      next[0] = reachable[0] ?? false;
      for (let i = 1; i <= segments.length; i++) {
        next[i] = Boolean(reachable[i] || next[i - 1]);
      }
    } else {
      // Search for literal fragments in order between the anchored ends.
      // This avoids regex backtracking with patterns containing many stars.
      const [head = "", ...fragments] = part.split("*");
      const tail = fragments.pop();
      for (const [i, segment] of segments.entries()) {
        if (!reachable[i]) continue;
        if (tail === undefined) {
          next[i + 1] = segment === head;
          continue;
        }
        const end = segment.length - tail.length;
        if (head.length > end || !segment.startsWith(head) || !segment.endsWith(tail)) continue;
        let cursor = head.length;
        for (const fragment of fragments) {
          const index = segment.indexOf(fragment, cursor);
          cursor = index === -1 ? segment.length + 1 : index + fragment.length;
          if (cursor > end) break;
        }
        next[i + 1] = cursor <= end;
      }
    }
    reachable = next;
  }
  return reachable[segments.length] ?? false;
}

export function isAllowed(path: string, allow: string[]): boolean {
  return allow.some((pattern) => matchPattern(pattern, path));
}
