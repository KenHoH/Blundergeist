import type { CSSProperties } from "react";

export interface VampireSpinnerProps {
  /**
   * Diameter: a number (px) or any CSS length. Defaults to 64px on phones,
   * growing to 76px on wider screens.
   */
  size?: number | string;
  /**
   * Accessible name. Leave it out when nearby text already says what is
   * loading; the spinner is then hidden from assistive tech.
   */
  label?: string;
  className?: string;
}

/**
 * Circular loading spinner in the vampire palette: a dark crimson track with
 * a glowing blood-red arc turning clockwise (~1.35s per turn) over a softly
 * pulsing halo. Pure SVG + CSS; styles in globals.css, "Vampire spinner".
 * Under prefers-reduced-motion it turns more slowly and the halo holds still.
 */
export function VampireSpinner({ size, label, className = "" }: VampireSpinnerProps) {
  const style =
    size === undefined
      ? undefined
      : ({ "--vs-size": typeof size === "number" ? `${size}px` : size } as CSSProperties);

  return (
    <span
      className={`vampire-spinner ${className}`}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="vampire-spinner__halo" />
      <svg className="vampire-spinner__ring" viewBox="0 0 80 80" focusable="false">
        <circle className="vampire-spinner__track" cx="40" cy="40" r="33" />
        {/* pathLength 100: the dash pattern is a percentage of the circle. */}
        <circle className="vampire-spinner__arc" cx="40" cy="40" r="33" pathLength={100} />
      </svg>
    </span>
  );
}
