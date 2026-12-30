import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { RaziWordmark } from "@/components/brand/RaziWordmark";
import { BubbleField } from "@/components/home/BubbleField";
import { useAuth } from "@/hooks/useAuth";

export function FooterCTA() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const signedIn = !!user;

  const userCtaText = (() => {
    const text = t("cms.home.footer.ctaUser");
    if (
      text === "Go to My Courses" ||
      text === "إلى دوراتي" ||
      text === "Explore available university" ||
      !text
    ) {
      return (i18n.language || "").startsWith("ar")
        ? "استكشف الجامعات المتاحة"
        : "Explore available universities";
    }
    return text;
  })();

  return (
    <section className="aq-room aq-close">
      <div className="aq-room-card on-dark-panel">
        <BubbleField line="rgba(255, 255, 255, 0.3)" fill="#ffffff" />
        <div className="aq-close-in">
          <div className="mb-6 flex justify-center">
            <RaziWordmark size={28} color="white" />
          </div>
          <h2 className="aq-h2 aq-h2-room first-letter:uppercase">
            {signedIn ? t("cms.home.footer.titleUser") : t("cms.home.footer.titleGuest")}
          </h2>
          {!signedIn && (
            <p className="aq-lead first-letter:uppercase">{t("cms.home.footer.body")}</p>
          )}
          {signedIn ? (
            <Link to="/universities" className="aq-btn aq-btn-white">
              {userCtaText}
            </Link>
          ) : (
            <Link to="/register" className="aq-btn aq-btn-white">
              {t("cms.home.footer.ctaGuest")}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
