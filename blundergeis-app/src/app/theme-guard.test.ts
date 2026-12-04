import { it, expect } from "vitest";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

// Readability floor for the landing page, review page, diff popup and summary
// popup: no arbitrary text size under 12px.
const SCOPE = [
  "src/app/page.tsx",
  "src/app/review/[owner]/[repo]/[pr]/page.tsx",
  "src/app/review/[owner]/[repo]/[pr]/review-client-view.tsx",
  "src/components/landing-sections.tsx",
  "src/components/hero-preview.tsx",
  "src/components/pr-input-form.tsx",
  "src/components/best-move-card.tsx",
  "src/components/move-list.tsx",
  "src/components/chess-board-panel.tsx",
  "src/components/chess-board.tsx",
  "src/components/eval-bar.tsx",
  "src/components/eval-sparkline.tsx",
  "src/components/summary-modal.tsx",
  "src/components/commit-diff-modal.tsx",
  "src/components/commit-diff-file.tsx",
];

function tinyText(src: string): string[] {
  return [...src.matchAll(/text-\[(\d+(?:\.\d+)?)px\]|fontSize: "(\d+(?:\.\d+)?)px"/g)]
    .filter((m) => parseFloat(m[1] ?? m[2]) < 12)
    .map((m) => m[0]);
}

for (const file of SCOPE) {
  const path = resolve(__dirname, "../..", file);
  it.skipIf(!existsSync(path))(`${file}: no text under 12px`, () => {
    expect(tinyText(readFileSync(path, "utf8"))).toEqual([]);
  });
}
