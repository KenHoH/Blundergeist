import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const css = readFileSync(resolve(__dirname, "globals.css"), "utf8");

function tokens(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    out[m[1]] = m[2].toLowerCase();
  }
  return out;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const EXPECTED: Record<string, string> = {
  night: "#141317",
  surface: "#1c1b21",
  raised: "#26242c",
  line: "#3a3742",
  blood: "#c91624",
  "blood-text": "#f45b67",
  wine: "#5e1219",
  ivory: "#f3eeea",
  ash: "#b9b3b0",
  "del-bg": "#3d171c",
  "del-fg": "#ffc2c7",
  "add-bg": "#13301f",
  "add-fg": "#b5f2c6",
  green: "#5fd68a",
  blue: "#7cb4ff",
  amber: "#f2c14e",
  cyan: "#5ad4e6",
  orange: "#ff9a4d",
};

describe("theme tokens", () => {
  it("defines every token with the exact value", () => {
    const t = tokens();
    for (const [name, value] of Object.entries(EXPECTED)) {
      expect(t[name], `--color-${name}`).toBe(value);
    }
  });

  it("text pairs pass AA", () => {
    const t = tokens();
    const pairs: Array<[string, string]> = [];
    for (const fg of ["ivory", "ash", "blood-text"]) {
      for (const bg of ["night", "surface", "raised"]) pairs.push([t[fg], t[bg]]);
    }
    pairs.push(["#ffffff", t.blood]);
    pairs.push([t["del-fg"], t["del-bg"]]);
    pairs.push([t["add-fg"], t["add-bg"]]);
    for (const hue of ["green", "blue", "amber", "cyan", "orange"]) {
      pairs.push([t[hue], t.surface], [t[hue], t.raised]);
    }
    for (const [fg, bg] of pairs) {
      expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("legacy tokens are gone", () => {
    expect(css).not.toMatch(/--color-(ink|ember|crimson)\b/);
  });

  it("display font is Cinzel", () => {
    expect(css).toMatch(/--font-display:[^;]*var\(--font-cinzel\)/);
  });

  it("component classes use tokens", () => {
    const start = css.indexOf(".lp-card {");
    const layer = css.indexOf("@layer components");
    expect(start).toBeGreaterThan(-1);
    expect(layer).toBeGreaterThan(-1);
    // End of the @layer block: first line that is exactly "}" after it.
    const end = css.indexOf("\n}\n", layer);
    const block = css.slice(start, end);
    expect(block).not.toMatch(/rgba\(201,\s*22,\s*36/);
    expect(block).not.toMatch(/#5a0d14|#8a111b/i);
  });
});
