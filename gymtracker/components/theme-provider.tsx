"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type GymNoteTheme = "light" | "navy";

type ThemeContextValue = {
  theme: GymNoteTheme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "gymnote-theme";
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function readTheme(): GymNoteTheme {
  if (typeof document === "undefined") {
    return "light";
  }
  return document.documentElement.classList.contains("navy") ? "navy" : "light";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function applyTheme(theme: GymNoteTheme) {
  document.documentElement.classList.toggle("navy", theme === "navy");
  localStorage.setItem(STORAGE_KEY, theme);
  emit();
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<GymNoteTheme>(
    subscribe,
    readTheme,
    () => "light",
  );

  const toggleTheme = useCallback(() => {
    applyTheme(readTheme() === "navy" ? "light" : "navy");
  }, []);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
