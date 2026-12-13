/**
 * Fails when the Node runtime depends on the legacy Django code.
 *
 * The server must not import or read `BACKUP/`, and must not run Python or
 * Django files. Comments may name the legacy code; test fixtures (captured
 * from Django) and the tests are skipped: they are not runtime.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const scanned = [
  "server",
  "package.json",
  "frontend/vite.config.ts",
  "frontend/playwright.config.ts",
];
const skipped = [path.join("server", "tests"), path.join("server", "scripts", "checkRuntime.mjs")];
const forbidden = [
  { pattern: /BACKUP\//, reason: "references BACKUP/" },
  { pattern: /legacy-django/, reason: "references the legacy Django code" },
  {
    pattern: /["'`](python3?|manage\.py)\b|\.venv\b|requirements[\w-]*\.txt|gunicorn|whitenoise/i,
    reason: "references Python/Django tooling",
  },
  { pattern: /\.py["'`]/, reason: "references a Python file" },
];

/** Lists the files under a path, skipping fixtures and generated folders. */
function files(target) {
  const absolute = path.join(root, target);
  if (skipped.some((skip) => target.startsWith(skip))) return [];
  let stat;
  try {
    stat = statSync(absolute);
  } catch {
    return [];
  }
  if (!stat.isDirectory()) return [target];
  return readdirSync(absolute).flatMap((name) =>
    name === "node_modules" ? [] : files(path.join(target, name)),
  );
}

const problems = [];
for (const file of scanned.flatMap(files)) {
  if (file.endsWith(".py")) {
    problems.push(`${file}: Python file in the runtime`);
    continue;
  }
  const lines = readFileSync(path.join(root, file), "utf8").split("\n");
  lines.forEach((line, index) => {
    if (/^\s*(\*|\/\/|\/\*)/.test(line)) return;
    for (const { pattern, reason } of forbidden) {
      if (pattern.test(line)) problems.push(`${file}:${index + 1}: ${reason}`);
    }
  });
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Runtime check: no dependency on BACKUP/ or Python.");
