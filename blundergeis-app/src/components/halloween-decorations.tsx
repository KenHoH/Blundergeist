import type React from "react";

// Halloween illustrations framing the landing page from both sides.
//
// They live in two fixed "rails": the empty gutters left and right of the
// page container (their width is set per breakpoint in globals.css, see
// .hw-rail). Each piece is sized and placed inside its rail so it never
// reaches the content column, and the whole layer sits behind the content in
// the stacking order, so it can't cover text or controls. Purely decorative:
// hidden from assistive tech, never intercepts clicks, motion is stilled for
// prefers-reduced-motion, and it is hidden on phones.

type Motion = "float" | "bob" | "flutter" | "sway" | "drift" | "tilt" | "dangle";

interface Decoration {
  /** File name in /public/img/halloween. */
  src: string;
  /** Intrinsic pixel size of the asset (keeps the aspect ratio before load). */
  w: number;
  h: number;
  /** Vertical anchor, as a share of the viewport height. Use `bottom` for the lower corners. */
  top?: string;
  bottom?: string;
  /** Where in the rail's free width: 0 = against the viewport edge, 1 = against the content. */
  pos: number;
  /** Width as a share of the rail, capped by `vh` (share of viewport height) and `max` (px). */
  fill: number;
  vh: number;
  min: number;
  max: number;
  rot: number;
  flip?: boolean;
  motion: Motion;
  /** Seconds. Negative delays desynchronise the loops from the first frame. */
  dur: number;
  delay: number;
  /**
   * First breakpoint it shows at: 1 = tablet (768px+), 2 = laptop (1024px+),
   * 3 = desktop with real gutters (1400px+).
   */
  tier: 1 | 2 | 3;
  /** Spider only: the silk line it hangs from, in px. */
  thread?: number;
}

const LEFT: Decoration[] = [
  // Cobweb tucked into the upper-left corner.
  { src: "spider-web", w: 136, h: 148, top: "-1.5vh", pos: 0, fill: 0.95, vh: 18, min: 56, max: 150, rot: -6, motion: "sway", dur: 14, delay: -3, tier: 2 },
  { src: "spider", w: 105, h: 124, top: "22vh", pos: 0.25, fill: 0.45, vh: 8, min: 40, max: 62, rot: 0, motion: "dangle", dur: 9, delay: -2, tier: 3, thread: 100 },
  { src: "ghost", w: 180, h: 194, top: "36vh", pos: 0.3, fill: 0.85, vh: 16, min: 46, max: 132, rot: -8, motion: "float", dur: 7, delay: -1, tier: 1 },
  { src: "skull", w: 149, h: 153, top: "60vh", pos: 0.6, fill: 0.6, vh: 11, min: 44, max: 92, rot: 10, motion: "sway", dur: 9, delay: -5, tier: 3 },
  { src: "pumpkin", w: 191, h: 193, bottom: "3vh", pos: 0.2, fill: 0.85, vh: 15, min: 48, max: 128, rot: -5, motion: "bob", dur: 5.5, delay: -2.5, tier: 1 },
];

const RIGHT: Decoration[] = [
  { src: "bat", w: 122, h: 75, top: "7vh", pos: 0.35, fill: 0.7, vh: 9, min: 44, max: 104, rot: 8, motion: "flutter", dur: 10, delay: -4, tier: 1 },
  { src: "bat-small", w: 110, h: 70, top: "15vh", pos: 0.85, fill: 0.4, vh: 5, min: 30, max: 56, rot: -10, flip: true, motion: "flutter", dur: 12, delay: -8, tier: 3 },
  { src: "witch-hat", w: 214, h: 176, top: "24vh", pos: 0.15, fill: 0.9, vh: 15, min: 52, max: 140, rot: 9, motion: "drift", dur: 8, delay: -1, tier: 2 },
  { src: "broom", w: 176, h: 210, top: "45vh", pos: 0.55, fill: 0.7, vh: 17, min: 48, max: 118, rot: -16, motion: "sway", dur: 11, delay: -6, tier: 3 },
  { src: "candy", w: 121, h: 80, top: "68vh", pos: 0.2, fill: 0.55, vh: 7, min: 40, max: 78, rot: -14, motion: "bob", dur: 6.5, delay: -3, tier: 3 },
  { src: "cat", w: 168, h: 232, bottom: "2vh", pos: 0.5, fill: 0.75, vh: 19, min: 46, max: 120, rot: 0, motion: "tilt", dur: 9, delay: -2, tier: 1 },
];

function DecorationItem({ d }: { d: Decoration }) {
  const style = {
    top: d.top,
    bottom: d.bottom,
    "--hw-pos": d.pos,
    "--hw-w": `clamp(${d.min}px, min(calc(var(--hw-rail) * ${d.fill}), ${d.vh}vh), ${d.max}px)`,
    "--hw-rot": `${d.rot}deg`,
    "--hw-flip": d.flip ? -1 : 1,
    "--hw-dur": `${d.dur}s`,
    "--hw-delay": `${d.delay}s`,
    ...(d.thread ? { "--hw-thread": `${d.thread}px` } : {}),
  } as React.CSSProperties;

  return (
    <span className={`hw-item hw-tier-${d.tier}`} style={style}>
      <span className={`hw-anim hw-${d.motion}${d.thread ? " hw-thread" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static decorative PNGs, sized by CSS */}
        <img src={`/img/halloween/${d.src}.png`} width={d.w} height={d.h} alt="" draggable={false} decoding="async" />
      </span>
    </span>
  );
}

export function HalloweenDecorations() {
  return (
    <div aria-hidden="true" className="hw-layer pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none">
      <div className="hw-rail hw-rail--left">
        {LEFT.map((d) => (
          <DecorationItem key={d.src} d={d} />
        ))}
      </div>
      <div className="hw-rail hw-rail--right">
        {RIGHT.map((d) => (
          <DecorationItem key={d.src} d={d} />
        ))}
      </div>
    </div>
  );
}
