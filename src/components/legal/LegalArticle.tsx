import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FOOTER } from "@/components/footer/copy";
import { Bar } from "@/components/universities/parts";
import { LEGAL_UPDATED } from "@/lib/legal-content";
import "@/components/home/front/front.css";
import "@/components/guides/guides.css";

/** True for lines like "5. PRICES, BILLING AND PAYMENT" (a section heading). */
function isHeading(line: string) {
  const t = line.trim();
  if (!t || t.length > 90) return false;
  if (/^\d+\.\d/.test(t)) return false; // 5.1 … is body text
  return /^\d+[.)]\s/.test(t) || /^[A-Z\u0600-\u06FF][^a-z]*$/.test(t);
}

/** Terms, privacy or refunds, as a white sheet on the home page's paper, with the way to the other two. */
export function LegalArticle({ title, body }: { title: string; body: string | null }) {
  const { i18n } = useTranslation();
  const c = FOOTER[(i18n.language ?? "").startsWith("ar") ? "ar" : "en"];
  const lines = (body ?? "").split("\n").map((line) => line.trim());
  const dated = lines.some((t) => t.includes(LEGAL_UPDATED));
  return (
    <div className="fp fp-paper gd min-h-screen">
      <Bar />
      <main className="fp-wrap">
        <div className="gd-read">
          <nav className="gd-langs" aria-label={c.legal}>
            {c.policies.map((p) => (
              <Link key={p.to} to={p.to}>
                {p.label}
              </Link>
            ))}
          </nav>
          <h1>{title}</h1>
          {!dated && <p className="gd-lead">Last updated: {LEGAL_UPDATED}</p>}
          <article className="gd-legal">
            {lines.some(Boolean) ? (
              lines.map((t, i) => {
                if (!t) return null;
                if (isHeading(t)) return <h2 key={i}>{t}</h2>;
                if (t.startsWith("- ")) {
                  return (
                    <p key={i} data-item="">
                      {t.slice(2)}
                    </p>
                  );
                }
                return <p key={i}>{t}</p>;
              })
            ) : (
              <p>This document has not been published yet.</p>
            )}
          </article>
        </div>
      </main>
    </div>
  );
}
