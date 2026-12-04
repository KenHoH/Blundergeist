/**
 * Atmosphere behind the landing hero, kept quiet so the headline and the PR
 * input stay the focus: a charcoal sky with a faint burgundy glow, a dim
 * blood moon on the right, a castle silhouette in front of it, and layered
 * hills along the bottom. Around the edges: bare branches, a few bats,
 * cemetery railings and drifting fog. The middle stays clear.
 * SVG and CSS gradients only (no images). The only motion is slow and
 * CSS-driven (bats, fog, window flicker), and it all
 * stops under prefers-reduced-motion.
 * Styles: globals.css, "Gothic hero backdrop".
 */

import type { CSSProperties } from "react";

/* ── Mansion ────────────────────────────────────────────────────────────── */

// Pointed-arch window: x, y = bottom-left corner.
const arch = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y}V${y - h + w * 0.6}Q${x} ${y - h} ${x + w / 2} ${y - h - w * 0.4}Q${x + w} ${y - h} ${x + w} ${y - h + w * 0.6}V${y}Z`;

// A few lit windows; most of the house stays dark.
const LIT_WINDOWS = [arch(202, 214, 16, 26), arch(76, 300, 13, 22), arch(160, 372, 16, 30), arch(312, 262, 13, 22)];

function Mansion() {
  return (
    <svg viewBox="0 0 420 520" className="h-full w-full" preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id="gb-house" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--gb-shadow-hi)" />
          <stop offset="100%" stopColor="var(--gb-shadow)" />
        </linearGradient>
        <radialGradient id="gb-win" cx="50%" cy="70%" r="70%">
          <stop offset="0%" stopColor="var(--color-blood-text)" />
          <stop offset="60%" stopColor="var(--color-blood)" />
          <stop offset="100%" stopColor="var(--color-wine)" />
        </radialGradient>
        <filter id="gb-win-glow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g fill="url(#gb-house)">
        {/* Wings */}
        <path d="M0 520V350L30 318 60 350V520Z" />
        <path d="M360 520V360L390 330 420 360V520Z" />
        {/* Main hall and its steep gable */}
        <path d="M118 520V280L210 176 302 280V520Z" />
        {/* Left tower */}
        <path d="M58 520V236H52L85 112 118 236H112V520Z" />
        {/* Central keep with the tallest spire */}
        <path d="M188 520V138H182L210 8 238 138H232V520Z" />
        {/* Right tower */}
        <path d="M300 520V214H293L325 90 357 214H350V520Z" />
        {/* Turrets */}
        <path d="M140 300V222H136L150 176 164 222H160V300Z" />
        <path d="M252 300V196H248L263 146 278 196H274V300Z" />
        {/* Finials */}
        <path d="M209 8h2v-8h-2zM84 112h2v-9h-2zM324 90h2v-9h-2z" />
      </g>

      <g filter="url(#gb-win-glow)" opacity="0.8">
        {LIT_WINDOWS.map((d, i) => (
          <path key={d} d={d} fill="url(#gb-win)" className="gb-window" style={{ animationDelay: `${-i * 2.3}s` }} />
        ))}
      </g>
      {/* Mullions */}
      <g stroke="var(--gb-shadow)" strokeWidth="1.5">
        <path d="M210 214v-28M168 372v-34" />
      </g>
    </svg>
  );
}

/* ── Outer wall ─────────────────────────────────────────────────────────── */

// Crenellated curtain wall: merlons every 16 units along the top.
const CURTAIN =
  "M0 150V114" +
  Array.from({ length: 13 }, (_, i) => `H${i * 16 + 8}V108H${i * 16 + 16}V114`).join("") +
  "H208V150Z";

// Curtain wall and two lesser towers stepping down from the mansion's left
// wing, so the castle reads as a larger estate rather than a single house.
function OuterWall() {
  return (
    <svg viewBox="0 0 208 150" className="h-full w-full" preserveAspectRatio="xMaxYMax meet">
      <g fill="var(--gb-shadow)">
        <path d={CURTAIN} />
        <path d="M40 150V62H35L53 2 71 62H66V150Z" />
        <path d="M52 2h2v-6h-2z" />
        <path d="M120 150V86H116L131 38 146 86H142V150Z" />
      </g>
      <g filter="url(#gb-win-glow)" opacity="0.7">
        <path d={arch(48, 100, 9, 16)} fill="url(#gb-win)" className="gb-window" style={{ animationDelay: "-4.1s" }} />
        <path d={arch(127, 118, 7, 12)} fill="url(#gb-win)" className="gb-window" style={{ animationDelay: "-1.7s" }} />
      </g>
    </svg>
  );
}

/* ── Branches ───────────────────────────────────────────────────────────── */

// [path, stroke width]. Each limb is split into segments of falling width so
// it tapers toward the twigs.
type Limb = readonly [string, number];

const BRANCH_LEFT: Limb[] = [
  ["M-12 30C30 28 64 46 110 46", 9],
  ["M108 46C150 46 172 28 212 34", 5.5],
  ["M210 34C238 38 262 58 302 54", 2.8],
  ["M300 54C318 52 330 44 348 47", 1.3],
  ["M70 42C80 66 70 90 86 118", 4],
  ["M86 118C92 130 90 146 102 160", 2],
  ["M102 160Q110 168 107 184", 1],
  ["M150 41C160 22 174 14 181 -6", 3],
  ["M182 31C198 58 222 70 230 96", 2.4],
  ["M230 96C234 108 248 112 252 128", 1.2],
  ["M250 47C262 32 282 26 290 10", 1.5],
  ["M120 46C127 66 146 74 150 92", 1.8],
  ["M140 72L129 86", 1],
  ["M38 33C46 18 40 8 52 -8", 3],
  ["M322 50C330 62 340 66 343 80", 0.9],
];

const BRANCH_RIGHT: Limb[] = [
  ["M412 16C370 20 344 8 300 20", 8],
  ["M302 20C262 30 250 54 210 58", 5],
  ["M212 58C182 62 170 48 140 56", 2.6],
  ["M141 56C128 60 118 72 103 70", 1.2],
  ["M360 16C350 40 362 66 344 96", 4],
  ["M344 96C336 110 340 126 326 142", 2],
  ["M326 142Q318 152 322 166", 1],
  ["M276 28C270 12 254 6 249 -8", 2.6],
  ["M250 49C244 74 224 84 221 110", 2.2],
  ["M221 110C218 122 207 128 204 141", 1.1],
  ["M188 58C181 41 167 36 160 22", 1.3],
  ["M388 17C394 40 385 60 393 86", 3],
  ["M170 52L158 66", 0.8],
];

function Branch({ limbs }: { limbs: Limb[] }) {
  return (
    <svg viewBox="0 0 400 200" className="h-full w-full" preserveAspectRatio="xMidYMin meet">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {limbs.map(([d, w]) => (
          <path key={d} d={d} strokeWidth={w} />
        ))}
      </g>
    </svg>
  );
}

/* ── Bats ───────────────────────────────────────────────────────────────── */

// Scalloped wings, a small body and pointed ears; wings flap from the body.
function Bat() {
  return (
    <svg viewBox="0 0 64 26" className="gb-bat-wings block h-auto w-full" fill="currentColor">
      <path d="M32 12C28 8 20 6 12 3L1 10Q8 10.5 10 15Q15 12.5 18 18Q24 14.5 28 20L32 23L36 20Q40 14.5 46 18Q49 12.5 54 15Q56 10.5 63 10L52 3C44 6 36 8 32 12Z" />
      <path d="M29.6 13L29.2 7.2L31.2 10H32.8L34.8 7.2L34.4 13Z" />
      <ellipse cx="32" cy="15" rx="2.6" ry="5" />
    </svg>
  );
}

// Positions keep the bats in the upper corners, clear of the headline; the
// smaller ones go on phones, and the one over the moon goes below 1280px,
// where the headline reaches the moon. --gb-drift: how far each one wanders
// sideways (negative = drifts left).
const BATS = [
  { pos: "left-[11%] top-[11%] w-[clamp(22px,2.3vw,38px)]", drift: "3.2vw", dur: "19s", flap: "1.3s", delay: "-3s" },
  { pos: "left-[25%] top-[6%] w-[clamp(14px,1.3vw,22px)] max-md:hidden", drift: "-2.4vw", dur: "23s", flap: "1.1s", delay: "-11s" },
  { pos: "right-[14%] top-[27%] w-[clamp(22px,2.4vw,40px)] max-xl:hidden", drift: "2.2vw", dur: "21s", flap: "1.45s", delay: "-7s" },
  { pos: "right-[31%] top-[10%] w-[clamp(12px,1.1vw,18px)] max-md:hidden", drift: "2vw", dur: "26s", flap: "1.2s", delay: "-16s" },
] as const;

/* ── Cemetery fence ─────────────────────────────────────────────────────── */

// Spear-topped railings on two rails, with a stouter post every 120 units.
function Fence({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 480 80" className="h-full w-full" preserveAspectRatio="xMinYMax slice">
      <defs>
        <pattern id={id} width="15" height="80" patternUnits="userSpaceOnUse">
          <path d="M6.3 16H8.7V80H6.3ZM7.5 4L10.5 13.5L7.5 12L4.5 13.5Z" />
        </pattern>
      </defs>
      <g fill="var(--gb-shadow-hi)">
        <rect width="480" height="80" fill={`url(#${id})`} />
        <rect y="22" width="480" height="2.5" />
        <rect y="64" width="480" height="2.5" />
        {[60, 180, 300, 420].map((x) => (
          <path key={x} d={`M${x - 4} 80V14H${x + 4}V80ZM${x - 5.5} 15H${x + 5.5}V11H${x - 5.5}Z`} />
        ))}
        {[60, 180, 300, 420].map((x) => (
          <circle key={x} cx={x} cy="7" r="4" />
        ))}
      </g>
    </svg>
  );
}

/* ── Hills ──────────────────────────────────────────────────────────────── */

// Three ridges, each darker and nearer than the last, for depth.
function Hills() {
  return (
    <svg viewBox="0 0 1600 320" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[26%] w-full">
      <defs>
        <linearGradient id="gb-hill-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--gb-ridge)" />
          <stop offset="100%" stopColor="var(--gb-shadow-hi)" />
        </linearGradient>
      </defs>
      <path
        fill="url(#gb-hill-far)"
        d="M0 120C140 92 260 80 400 96S640 150 800 138 1060 82 1220 88 1480 126 1600 112V320H0Z"
      />
      <path fill="var(--gb-shadow-hi)" d="M0 190C120 168 240 160 380 174S620 214 780 204 1040 164 1200 170 1480 208 1600 196V320H0Z" />
      <path fill="var(--color-night)" d="M0 256C150 236 300 230 460 242S760 270 940 262 1260 230 1420 236 1560 250 1600 248V320H0Z" />
    </svg>
  );
}

export function GothicBackdrop() {
  return (
    <div aria-hidden="true" className="gb-backdrop pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-night">
      {/* Charcoal sky with a faint burgundy glow behind the headline */}
      <div className="gb-sky absolute inset-0" />

      {/* Moon, partly off the right edge */}
      <div className="gb-moon absolute right-[-14vw] top-[4%] aspect-square w-[46vw] md:right-[-7vw] md:top-[9%] md:w-[clamp(220px,27vw,520px)] rounded-full" />

      {/* Bats wheeling in the upper corners */}
      {BATS.map((b) => (
        <div
          key={b.pos}
          className={`gb-bat absolute ${b.pos}`}
          style={{ "--gb-drift": b.drift, animationDuration: b.dur, animationDelay: b.delay } as CSSProperties}
        >
          <div className="gb-bat-bob" style={{ animationDuration: `calc(${b.dur} / 3)`, animationDelay: b.delay }}>
            <div className="gb-bat-flap" style={{ animationDuration: b.flap }}>
              <Bat />
            </div>
          </div>
        </div>
      ))}

      {/* Mansion standing in front of the moon, its outer wall stepping down to the left */}
      <div className="gb-estate absolute bottom-[12%] right-0 aspect-[420/520] w-[clamp(180px,24vw,460px)]">
        <Mansion />
      </div>
      {/* Its base sits on the far ridge (~19% up), which would otherwise hide the
          wall. Below 1280px it would reach the example links, so it's left out. */}
      <div className="gb-estate absolute bottom-[18%] right-[clamp(180px,24vw,460px)] aspect-[208/150] w-[clamp(90px,10vw,200px)] max-xl:hidden">
        <OuterWall />
      </div>

      <Hills />

      {/* Drifting fog over the hills */}
      <div className="gb-fog gb-fog--back absolute inset-x-0 bottom-0 h-[38%]" />
      <div className="gb-fog gb-fog--front absolute inset-x-0 bottom-0 h-[24%]" />

      {/* Cemetery railings along both bottom corners, fading toward the middle */}
      <div className="gb-fence gb-fence--left absolute bottom-0 left-0 h-[clamp(34px,7vh,72px)] w-[clamp(150px,26vw,480px)]">
        <Fence id="gb-rail-l" />
      </div>
      <div className="gb-fence gb-fence--right absolute bottom-0 right-0 h-[clamp(30px,6vh,64px)] w-[clamp(140px,24vw,440px)]">
        <Fence id="gb-rail-r" />
      </div>

      {/* Keep the very top and bottom dark so the nav and the next section sit cleanly */}
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-night to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-night to-transparent" />

      {/* Bare branches reaching in from the upper corners, cropped by the edges */}
      <div className="gb-branch absolute left-0 top-0 aspect-[2/1] w-[clamp(170px,26vw,500px)]">
        <Branch limbs={BRANCH_LEFT} />
      </div>
      <div className="gb-branch absolute right-0 top-0 aspect-[2/1] w-[clamp(150px,24vw,460px)]">
        <Branch limbs={BRANCH_RIGHT} />
      </div>
    </div>
  );
}
