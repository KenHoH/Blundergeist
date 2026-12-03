// Shared by the root layout (server) and <PumpkinIntro> (client). Kept out of
// the "use client" module so the layout receives the real string, not a
// client reference.

/** sessionStorage key: set once the intro has played in this browser session. */
export const INTRO_STORAGE_KEY = "blundergeist:intro-played";

/**
 * Attribute on <html> that holds the intro's state:
 *   playing    the pumpkin is on screen, the page underneath is locked
 *   revealing  the black veil is fading out over the page
 *   done       finished (or dismissed) in this page load
 *   skip       already played this session, or reduced motion is on
 * No attribute at all (scripts disabled) also means no intro.
 */
export const INTRO_ATTR = "data-intro";

/**
 * Runs inline in <head>, before the first paint, so a returning visitor never
 * sees a black flash and a first-time visitor never sees the page flash
 * before the overlay appears. Storage errors (blocked storage) skip the intro:
 * without storage it could not be kept to once per session.
 */
export const PUMPKIN_INTRO_BOOT_SCRIPT = `(function(){var d=document.documentElement,s="skip";try{if(!sessionStorage.getItem(${JSON.stringify(
  INTRO_STORAGE_KEY
)})&&!matchMedia("(prefers-reduced-motion: reduce)").matches)s="playing"}catch(e){}d.setAttribute(${JSON.stringify(INTRO_ATTR)},s)})();`;
