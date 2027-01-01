import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ENGLISH_ONLY } from "@/i18n";
import { Logo } from "@/components/brand/Logo";
import { EventEntryButtons } from "@/components/events/EventButtons";
import { useLang } from "@/components/LanguageProvider";
import { ThemeButton } from "@/components/ThemeButton";
import {
  canSee,
  isExternal,
  navLabel,
  targetHref,
  useNavItems,
  type NavItem,
} from "@/lib/site-structure";

/**
 * The bar of the home page for visitors: no strip of its own, it stands on the page.
 * Its links are the ones set in the admin. Signed-in people get the site's full bar instead.
 */
export function FrontBar() {
  const { lang, toggle } = useLang();
  const ar = lang === "ar";
  const [open, setOpen] = useState(false);
  const links = useNavItems("header").filter((l) => canSee(l, { signedIn: false, isAdmin: false }));
  const close = () => setOpen(false);
  const language = !ENGLISH_ONLY && (
    <button type="button" className="fp-bar-link" onClick={toggle} lang={ar ? "en" : "ar"}>
      {ar ? "English" : "العربية"}
    </button>
  );

  return (
    <header className="fp-bar" data-open={open ? "" : undefined}>
      <div className="fp-wrap fp-bar-in">
        <Link to="/" aria-label="AquaQBank" onClick={close}>
          <Logo className="fp-logo" />
        </Link>
        <nav className="fp-bar-nav" aria-label={ar ? "القائمة" : "Main"}>
          {links.map((l) => (
            <BarLink key={l.id} item={l} />
          ))}
        </nav>
        <div className="fp-bar-end">
          {language && <span className="fp-bar-wide">{language}</span>}
          <ThemeButton />
          <Link to="/login" className="fp-bar-link">
            {ar ? "تسجيل الدخول" : "Sign in"}
          </Link>
          <button
            type="button"
            className="fp-bar-menu"
            aria-expanded={open}
            aria-controls="fp-menu"
            aria-label={ar ? "القائمة" : "Menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <i />
            <i />
          </button>
        </div>
      </div>
      {open && (
        <nav id="fp-menu" className="fp-menu fp-wrap" aria-label={ar ? "القائمة" : "Menu"}>
          <EventEntryButtons place="header" />
          {links.map((l) => (
            <BarLink key={l.id} item={l} onClick={close} />
          ))}
          <Link to="/register" className="fp-bar-link" onClick={close}>
            {ar ? "إنشاء حساب" : "Create an account"}
          </Link>
          {language}
        </nav>
      )}
    </header>
  );
}

function BarLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const { lang } = useLang();
  const href = targetHref(item.target_kind, item.target_value);
  const label = navLabel(item, lang);
  if (item.coming_soon) {
    return (
      <span className="fp-bar-link" aria-disabled="true">
        {label} <small>{lang === "ar" ? "قريبًا" : "soon"}</small>
      </span>
    );
  }
  if (isExternal(item.target_kind, item.target_value)) {
    return (
      <a className="fp-bar-link" href={href} target="_blank" rel="noopener" onClick={onClick}>
        {label}
      </a>
    );
  }
  return (
    <Link className="fp-bar-link" to={href as never} onClick={onClick}>
      {label}
    </Link>
  );
}
