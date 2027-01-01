import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getTheme, keepTheme, setTheme, watchTheme, type Theme } from "@/lib/theme";

/** Light or dark, and the way to change it. The server draws the light one; <head> has already put the class on. */
export function useTheme(): { theme: Theme; dark: boolean; toggle: () => void } {
  const theme = useSyncExternalStore(watchTheme, getTheme, () => "light" as const);
  return {
    theme,
    dark: theme === "dark",
    toggle: () => setTheme(theme === "dark" ? "light" : "dark"),
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(keepTheme, []);
  return <>{children}</>;
}
