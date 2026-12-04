import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

// Guards the readability theme on the in-scope pages: landing, review,
// diff popup, summary popup. See docs/superpowers/specs/2026-12-04-readability-theme-design.md.

type Rule = "tinyText" | "hex" | "rgba" | "legacy" | "palette" | "opacity";
const ALL: Rule[] = ["tinyText", "hex", "rgba", "legacy", "palette", "opacity"];

const SCOPE: Record<string, Rule[]> = {
  "src/app/page.tsx": ALL,
  "src/app/review/[owner]/[repo]/[pr]/page.tsx": ALL,
  "src/app/review/[owner]/[repo]/[pr]/review-client-view.tsx": ALL,
  "src/components/landing-sections.tsx": ALL,
  "src/components/hero-preview.tsx": ALL,
  "src/components/pr-input-form.tsx": ALL,
  "src/components/gothic-backdrop.tsx": ALL,
  "src/components/best-move-card.tsx": ALL,
  "src/components/move-list.tsx": ALL,
  "src/components/chess-board-panel.tsx": ALL,
  "src/components/eval-bar.tsx": ALL,
  "src/components/eval-sparkline.tsx": ALL,
  "src/components/summary-modal.tsx": ALL,
  "src/components/commit-diff-modal.tsx": ALL,
  "src/components/commit-diff-file.tsx": ALL,
  "src/lib/review-verdict.ts": ALL,
  // Board square colours are out of scope; only the type floor applies.
  "src/components/chess-board.tsx": ["tinyText"],
};

const TOKENS =
  "night|surface|raised|line|blood-text|blood|wine|green|blue|amber|cyan|orange|add-bg|add-fg|del-bg|del-fg";
const UTIL = "bg|text|border|from|via|to|ring|fill|stroke|outline|divide|shadow|decoration|accent|caret";
const HUES =
  "red|rose|pink|emerald|green|teal|cyan|sky|amber|yellow|orange|blue|indigo|violet|purple|zinc|neutral|stone|gray|slate";

/** Source with // line comments and block comments blanked out. */
function code(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

function find(src: string, re: RegExp): string[] {
  return [...src.matchAll(re)].map((m) => m[0]);
}

const CHECKS: Record<Rule, (src: string) => string[]> = {
  tinyText: (s) =>
    find(s, /text-\[(\d+(?:\.\d+)?)px\]/g).filter((m) => parseFloat(m.slice(6)) < 12),
  // Not preceded by a word char, so "repo#142" style PR refs are not hex.
  hex: (s) => find(s.replace(/&#\w+;/g, ""), /(?<![\w])#[0-9a-fA-F]{3,8}\b/g),
  rgba: (s) => find(s, /rgba?\(/g),
  legacy: (s) =>
    find(s, /(?:\b[a-z]+-|--color-)(?:ink|ember|crimson(?:-hover|-active)?)(?![a-z])/g),
  palette: (s) => [
    ...find(s, new RegExp(`\\b(?:${UTIL})-(?:${HUES})-\\d{2,3}\\b`, "g")),
    ...find(s, new RegExp(`\\b(?:${UTIL})-(?:white|black)\\/\\d+`, "g")),
    ...find(s, /\bbg-black\b/g),
  ],
  opacity: (s) => [
    ...find(s, new RegExp(`\\b(?:${UTIL})-(?:${TOKENS})\\/(\\d+)\\b`, "g")).filter(
      (m) => !["10", "30", "60"].includes(m.split("/")[1]),
    ),
    ...find(s, new RegExp(`\\b(?:${UTIL})-(?:ivory|ash)\\/\\d+`, "g")),
  ],
};

for (const [file, rules] of Object.entries(SCOPE)) {
  const path = resolve(__dirname, "../..", file);
  describe.skipIf(!existsSync(path))(file, () => {
    const src = existsSync(path) ? code(readFileSync(path, "utf8")) : "";
    for (const rule of rules) {
      it(rule, () => {
        expect(CHECKS[rule](src)).toEqual([]);
      });
    }
  });
}
