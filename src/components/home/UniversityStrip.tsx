import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { useHomeUniversities, type HomeUniversity as Uni } from "@/hooks/useHomeUniversities";
import { UniversityTags } from "@/components/common/UniversityTags";
import { useLang } from "@/components/LanguageProvider";

const BADGE_LABEL: Record<NonNullable<Uni["home_badge"]>, string> = {
  NEW: "New",
  POPULAR: "Popular",
  COMING_SOON: "Coming soon",
};

/**
 * UniversityStrip — the coloured moment of the home page: one big card per university, two side
 * by side on a phone. Reads home_visible / home_badge / home_order / home_tagline.
 */
export function UniversityStrip() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const unis = useHomeUniversities();

  if (unis.length === 0) return null;

  return (
    <section className="aq-sec">
      <div className="aq-wrap">
        <div className="aq-head">
          <p className="aq-label first-letter:uppercase">{t("cms.home.universities.eyebrow")}</p>
          <h2 className="aq-h2 first-letter:uppercase">{t("cms.home.universities.title")}</h2>
        </div>
        <div className="aq-unis" data-many={unis.length > 2 || undefined}>
          {unis.map((u, i) => {
            const soon = lang === "ar" ? "قريبًا" : "Coming soon";
            const badge = u.is_closed ? soon : u.home_badge ? BADGE_LABEL[u.home_badge] : null;
            const closedNote =
              lang === "ar" ? u.closed_note_ar || u.closed_note_en : u.closed_note_en;
            const tagline = u.home_tagline ?? [u.city, u.country].filter(Boolean).join(", ");
            const inner = (
              <>
                {badge && <span className="aq-uni-badge">{badge}</span>}
                <h3 className="aq-uni-name">{u.short_name ?? u.name}</h3>
                <p className="aq-uni-note">{(u.is_closed && closedNote) || tagline}</p>
                <UniversityTags tags={u.tags} lang={lang} className="mt-3" />
                {!u.is_closed && (
                  <span className="aq-uni-open">
                    {t("cms.home.universities.open")} <ArrowRight size={16} strokeWidth={2.4} />
                  </span>
                )}
              </>
            );

            if (u.is_closed) {
              return (
                <div key={u.id} aria-disabled="true" className="aq-uni" data-closed>
                  {inner}
                </div>
              );
            }

            return (
              <Link
                key={u.id}
                to="/u/$uniSlug"
                params={{ uniSlug: u.slug }}
                className="aq-uni"
                data-tone={i % 3}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
