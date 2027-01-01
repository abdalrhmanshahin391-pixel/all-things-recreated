import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LegalArticle } from "@/components/legal/LegalArticle";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { TERMS_EN, TERMS_AR } from "@/lib/legal-content";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — AquaQBank" },
      {
        name: "description",
        content:
          "The terms you agree to when creating an account or buying access to AquaQBank's solved university archive questions.",
      },
      { property: "og:title", content: "Terms of Service — AquaQBank" },
      { property: "og:description", content: "Terms of Service for AquaQBank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  const s = useSiteSettings();
  const { i18n } = useTranslation();
  const isAr = (i18n.language ?? "").startsWith("ar");
  const body = isAr ? s.terms_ar?.trim() || TERMS_AR : s.terms_en?.trim() || TERMS_EN;
  return <LegalArticle title={isAr ? "شروط الاستخدام" : "Terms of Service"} body={body} />;
}
