"use client";

import { useSyncExternalStore, useCallback } from "react";

export interface BoardColors {
  name: string;
  dark: string;
  light: string;
  highlight: string;
}

export const BOARD_THEMES: Record<string, BoardColors> = {
  // Default. Neutral, so red stays reserved for risk and Blunders, and the
  // last-move highlight is gold rather than another red.
  stone: {
    name: "Crypt Stone",
    light: "#d4cec3",
    dark: "#77726a",
    highlight: "#f2c14e",
  },
  blood: {
    name: "Blood Moon",
    light: "#d9c2b0",
    dark: "#993535",
    highlight: "#ff3b3b",
  },
  pumpkin: {
    name: "Pumpkin Patch",
    light: "#f3d9a4",
    dark: "#c8601a",
    highlight: "#3b1f0b",
  },
  haunted: {
    name: "Haunted Violet",
    light: "#8e6bb5",
    dark: "#3b2257",
    highlight: "#ff8a1f",
  },
  graveyard: {
    name: "Graveyard Fog",
    light: "#c9ccc4",
    dark: "#4a5a50",
    highlight: "#b7ff6a",
  },
  witch: {
    name: "Witch's Brew",
    light: "#b5d99c",
    dark: "#4b2a6b",
    highlight: "#ffb02e",
  },
};

const STORAGE_KEY = "blundergeist_board_colors";

const defaultThemeState = {
  preset: "stone",
  colors: BOARD_THEMES.stone,
};

let listeners: Array<() => void> = [];

function subscribe(listener: () => void) {
  listeners.push(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
    window.removeEventListener("storage", listener);
  };
}

function getSnapshot(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function getServerSnapshot(): string {
  return "";
}

export function useBoardTheme() {
  const storeValue = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  let state = defaultThemeState;
  if (storeValue) {
    try {
      const parsed = JSON.parse(storeValue);
      if (parsed?.preset && BOARD_THEMES[parsed.preset]) {
        state = {
          preset: parsed.preset,
          colors: BOARD_THEMES[parsed.preset],
        };
      } else if (parsed?.preset === "custom" && parsed?.colors?.dark && parsed?.colors?.light) {
        state = {
          preset: "custom",
          colors: {
            highlight: "#ff8a1f",
            ...parsed.colors,
          },
        };
      }
    } catch {
      // Fallback to default
    }
  }

  const selectPreset = useCallback((presetKey: string) => {
    const preset = BOARD_THEMES[presetKey];
    if (!preset) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ preset: presetKey, colors: preset })
      );
      listeners.forEach((l) => l());
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setCustomColors = useCallback((dark: string, light: string, highlight = "#ff8a1f") => {
    const custom: BoardColors = {
      name: "Custom",
      dark,
      light,
      highlight,
    };
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ preset: "custom", colors: custom })
      );
      listeners.forEach((l) => l());
    } catch {
      // Ignore storage errors
    }
  }, []);

  return {
    colors: state.colors,
    activePreset: state.preset,
    presets: BOARD_THEMES,
    selectPreset,
    setCustomColors,
  };
}
