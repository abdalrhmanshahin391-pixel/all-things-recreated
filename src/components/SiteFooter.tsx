import { Link, useLocation, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, ArrowUp, ArrowUpRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { MadeByLaith } from "@/components/MadeByLaith";
import { Logo } from "@/components/brand/Logo";
import { FooterStethoscope } from "@/components/footer/FooterStethoscope";
import { FOOTER } from "@/components/footer/copy";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  canSee,
  isExternal,
  navLabel,
  targetHref,
  useNavItems,
  type NavItem,
} from "@/lib/site-structure";
import "@/components/footer/site-footer.css";

const EMAIL = "aquaqbank@gmail.com";

/**
 * The footer of every page. Its order is that of Uzywa's footer, the site's sister: the mark and
 * the way up, two short lines with one button, the links, the small print, then the name in large
 * pale letters. A stethoscope lies on the letters and listens to the Q.
 * From the admin: the name, the tagline, the signature, and the links placed under "Footer links".
 */
export function SiteFooter() {
  const { lang } = useLang();
  const c = FOOTER[lang === "ar" ? "ar" : "en"];
  const { user, isAdmin } = useAuth();
  const settings = useSiteSettings();
  // Nothing about payment on the home page for now; every other page keeps the refund policy.
  const home = useLocation({ select: (l) => l.pathname === "/" });

  const own = new Set([...c.columns.flatMap((col) => col.links), ...c.policies].map((l) => l.to));
  const added = useNavItems("footer").filter(
    (i) =>
      canSee(i, { signedIn: !!user, isAdmin }) &&
      !own.has(targetHref(i.target_kind, i.target_value)),
  );
  const policies = c.policies.filter((l) => !(home && l.to === "/refund-policy"));

  // The tagline from the admin may open with the site's name; the small print says it once.
  const taglineNamesSite = settings.tagline.startsWith(settings.site_name);

  return (
    <footer className="sf" aria-label={c.label}>
      <div className="sf-in">
        <div className="sf-top">
          <Link to="/" aria-label={c.home} className="sf-home">
            {/* The name alone: the mark is still the Aqua girl's head, and the footer has no girl. */}
            <Logo name={settings.site_name} mark={false} />
          </Link>
          <button type="button" className="sf-up" onClick={toTop}>
            {c.top}
            <ArrowUp size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div className="sf-grid">
          <div className="sf-word">
            <h2>
              {c.title[0]}
              <br />
              {c.title[1]}
            </h2>
            <p>{c.text}</p>
            <Link to="/courses" className="sf-btn">
              {c.button}
              <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </div>
          <div className="sf-cols">
            {c.columns.map((col, i) => (
              <nav key={col.heading} aria-label={col.heading}>
                <h3>{col.heading}</h3>
                <ul>
                  {col.links.map((l) => (
                    <li key={l.to}>
                      <Link to={l.to as LinkProps["to"]}>{l.label}</Link>
                    </li>
                  ))}
                  {i === c.columns.length - 1 &&
                    added.map((item) => (
                      <li key={item.id}>
                        <AddedLink item={item} label={navLabel(item, lang)} soon={c.soon} />
                      </li>
                    ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="sf-small">
          <a href={`mailto:${EMAIL}`} className="sf-mail" dir="ltr">
            {EMAIL}
            <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </a>
          <nav className="sf-legal" aria-label={c.legal}>
            {policies.map((l) => (
              <Link key={l.to} to={l.to as LinkProps["to"]}>
                {l.label}
              </Link>
            ))}
          </nav>
          <p className="sf-copy">
            <bdi>
              © {new Date().getFullYear()} {!taglineNamesSite && settings.site_name}
              {taglineNamesSite && settings.tagline}
            </bdi>
            {!taglineNamesSite && settings.tagline && <span>{settings.tagline}</span>}
          </p>
          {settings.show_signature && <MadeByLaith className="sf-sign" />}
        </div>
      </div>
      <FooterStethoscope />
    </footer>
  );
}

function toTop() {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: still ? "instant" : "smooth" });
}

/** A link that the admin placed in the footer. */
function AddedLink({ item, label, soon }: { item: NavItem; label: string; soon: string }) {
  const href = targetHref(item.target_kind, item.target_value);
  if (item.coming_soon)
    return (
      <span className="sf-soon" aria-disabled="true">
        {label} <small>{soon}</small>
      </span>
    );
  if (isExternal(item.target_kind, item.target_value))
    return (
      <a href={href} target="_blank" rel="noreferrer noopener">
        {label}
      </a>
    );
  return <Link to={href as LinkProps["to"]}>{label}</Link>;
}
