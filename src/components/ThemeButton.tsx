import { Moon, Sun } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";

/** The moon in the bars. Signed-in people also have "Dark mode" in their menu. */
export function ThemeButton() {
  const { dark, toggle } = useTheme();
  const { lang } = useLang();
  const label =
    lang === "ar"
      ? dark
        ? "الوضع الفاتح"
        : "الوضع الداكن"
      : dark
        ? "Switch to light mode"
        : "Switch to dark mode";
  return (
    <button type="button" className="th-btn" onClick={toggle} aria-label={label} title={label}>
      {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  );
}
