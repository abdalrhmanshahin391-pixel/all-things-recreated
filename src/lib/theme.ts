// Light or dark. The choice is kept on the device; without one the site is light. <html> carries the
// class "dark" and src/theme.css does the rest.
export type Theme = "light" | "dark";

const KEY = "aqua-theme";
/** What the phone's own bar is coloured: the page under it. */
const BAR: Record<Theme, string> = { light: "#ffffff", dark: "#0f1013" };

/** Runs in <head> before the first paint, so a dark page never shows white first. */
export const themeBootScript = `try{if(localStorage.getItem('${KEY}')==='dark')document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark')}catch(e){}`;

const listeners = new Set<() => void>();
let theme: Theme | undefined;

function saved(): Theme {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function show(next: Theme) {
  theme = next;
  document.documentElement.classList.toggle("dark", next === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[next]);
  listeners.forEach((tell) => tell());
}

export function getTheme(): Theme {
  return (theme ??= saved());
}

export function setTheme(next: Theme) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* it holds until the page is closed */
  }
  show(next);
}

export function watchTheme(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

/** Once, for the whole site: the choice made in another tab is followed here, and paper is always light. */
export function keepTheme(): () => void {
  show(getTheme());
  const other = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) show(saved());
  };
  const root = document.documentElement;
  const print = () => root.classList.remove("dark");
  const printed = () => root.classList.toggle("dark", getTheme() === "dark");
  window.addEventListener("storage", other);
  window.addEventListener("beforeprint", print);
  window.addEventListener("afterprint", printed);
  return () => {
    window.removeEventListener("storage", other);
    window.removeEventListener("beforeprint", print);
    window.removeEventListener("afterprint", printed);
  };
}
