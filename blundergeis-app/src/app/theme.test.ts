import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const css = readFileSync(resolve(__dirname, "globals.css"), "utf8");

describe("theme", () => {
  it("display font is Cinzel", () => {
    expect(css).toMatch(/--font-display:[^;]*var\(--font-cinzel\)/);
  });
});
