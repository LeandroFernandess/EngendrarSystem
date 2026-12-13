/**
 * RNF-02: 100% of colors in the front-end come from the `@theme` tokens, and
 * animation durations come from the `--duration-*` / `--delay-*` tokens.
 * Scans every .ts/.tsx/.css file under src/ (except the tokens file itself)
 * for color literals, and every stylesheet for raw time values.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const TOKENS_FILE = path.join("src", "styles", "tokens.css");
const COLOR_LITERAL = /#(?:[0-9a-fA-F]{3,8})\b|rgba?\(/;
const DURATION_LITERAL = /(?<![\w-])(?:\d+|\d*\.\d+)(?:ms|s)\b/g;
const REDUCED_MOTION_RESET = "0.01ms";

/**
 * Lists every .ts, .tsx and .css file under `dir`, recursively.
 *
 * @yields The path of each file.
 */
function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      yield* walk(full);
    } else if (/\.(ts|tsx|css)$/.test(entry)) {
      yield full;
    }
  }
}

describe("RNF-02: no color literals outside tokens.css", () => {
  it("finds no hex/rgb literals in src/", () => {
    const offenders: string[] = [];
    for (const file of walk(SRC_DIR)) {
      if (file.endsWith(TOKENS_FILE)) continue;
      const content = readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        if (COLOR_LITERAL.test(line)) {
          offenders.push(
            `${path.relative(SRC_DIR, file)}:${index + 1}: ${line.trim()}`,
          );
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});

describe("RNF-02: no raw animation durations outside tokens.css", () => {
  it("finds only the reduced-motion reset in stylesheets", () => {
    const offenders: string[] = [];
    for (const file of walk(SRC_DIR)) {
      if (!file.endsWith(".css") || file.endsWith(TOKENS_FILE)) continue;
      const content = readFileSync(file, "utf8");
      content.split("\n").forEach((line, index) => {
        for (const match of line.matchAll(DURATION_LITERAL)) {
          if (match[0] !== REDUCED_MOTION_RESET) {
            offenders.push(
              `${path.relative(SRC_DIR, file)}:${index + 1}: ${match[0]}`,
            );
          }
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
