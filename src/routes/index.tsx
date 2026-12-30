import { Fragment, type ReactElement } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { IS_MAINTENANCE_MODE } from "@/config/maintenance";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroShowcase, ShowcaseFilm } from "@/components/home/HeroShowcase";
import { useAuth } from "@/hooks/useAuth";
import { DuoFeatureRow } from "@/components/home/DuoFeatureRow";
import { homeCoursesQuery } from "@/components/home/CoursesStrip";
import { PackagesStrip, homePackagesQuery } from "@/components/home/PackagesStrip";
import { UniversityStrip } from "@/components/home/UniversityStrip";
import { FooterCTA } from "@/components/home/FooterCTA";
import { SectionRenderer } from "@/components/pagebuilder/SectionRenderer";
import { fetchPageTreeBySlug, type SectionNode } from "@/lib/site-structure";
import { homeUniversitiesQuery } from "@/hooks/useHomeUniversities";
import { HomeFaq, HOME_FAQ } from "@/components/home/HomeFaq";
import { ExamRoom } from "@/components/home/ExamRoom";
import { EveryQuestionSection } from "@/components/home/EveryQuestionSection";
import { EthicsRoom } from "@/components/home/EthicsRoom";
import { InstallAppBanner } from "@/components/InstallAppButton";
import { NotificationsPrompt } from "@/components/NotificationsPrompt";
import { AcademyHome } from "@/components/home/academy/AcademyHome";
import { EventEntryButtons } from "@/components/events/EventButtons";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import ogImage from "@/assets/aquaqbank-og-gold.jpg.asset.json";
import "@/components/home/home.css";


const homeSectionsQuery = queryOptions({
  queryKey: ["home-sections"],
  queryFn: () => fetchPageTreeBySlug("home"),
  staleTime: 10 * 60_000,
  gcTime: 30 * 60_000,
  refetchOnMount: false,
});

export const Route = createFileRoute("/")({
  // Warm every home query on the server so the page ships with its content.
  loader: async ({ context }) => {
    if (IS_MAINTENANCE_MODE) return;
    await Promise.all([
      context.queryClient.ensureQueryData(homeSectionsQuery),
      context.queryClient.ensureQueryData(homeCoursesQuery),
      context.queryClient.ensureQueryData(homePackagesQuery),
      context.queryClient.ensureQueryData(homeUniversitiesQuery),
    ]);
  },
  head: () => ({
    // Title/description/og:title/og:description come from the sitewide defaults
    // in __root.tsx — the homepage is the canonical home of that copy.
    meta: [
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://aquaqbank.com/" },

      { property: "og:image", content: `https://aquaqbank.com${ogImage.url}` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "AquaQBank Academy — gold A emblem logo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `https://aquaqbank.com${ogImage.url}` },
    ],
    links: [{ rel: "canonical", href: "https://aquaqbank.com/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: HOME_FAQ.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],

  }),
  component: Index,
});

/** The order of the page: the reasons are in the design notes, one new background per step. */
const HOME_ORDER = [
  "hero",
  "feature1",
  "results",
  "feature2",
  "exam_prep",
  "universities",
  "packages",
  "ethics",
  "footer_cta",
] as const;
type HomeKey = (typeof HOME_ORDER)[number];

/**
 * The built-in sections in the page's own order, without those switched off in the admin.
 * A section added in the admin keeps its place after the built-in section it follows there.
 */
function arrangeHome(tree: SectionNode[] | undefined): Array<HomeKey | SectionNode> {
  if (!tree || tree.length === 0) return [...HOME_ORDER];
  const shown = new Set<HomeKey>();
  const added = new Map<HomeKey | "top", SectionNode[]>();
  let after: HomeKey | "top" = "top";
  for (const node of tree) {
    const key = HOME_ORDER.find((k) => k === node.builtin_key);
    if (key) {
      after = key;
      if (node.visible !== false) shown.add(key);
    } else if (!node.builtin_key && node.visible !== false) {
      added.set(after, [...(added.get(after) ?? []), node]);
    }
  }
  if (shown.has("feature1")) shown.add("ethics");
  return [
    ...(added.get("top") ?? []),
    ...HOME_ORDER.flatMap((key) => [...(shown.has(key) ? [key] : []), ...(added.get(key) ?? [])]),
  ];
}

function Index() {
  const { t } = useTranslation();
  const { theme } = useSiteSettings();
  const { user } = useAuth();

  const { data: tree } = useQuery(homeSectionsQuery);

  if (theme === "academy") {
    return (
      <div className="bg-background text-foreground min-h-screen">
        <SiteHeader />
        <EventEntryButtons />
        <AcademyHome />
        <InstallAppBanner />
        <NotificationsPrompt />
      </div>
    );
  }

  // The film shows and hides with the hero, the paintings with the first feature row, and the
  // questions people ask with the closing call: they have no switch of their own in the admin.
  const builtins: Record<HomeKey, ReactElement> = {
    hero: (
      <>
        <HeroShowcase signedIn={!!user} />
        <ShowcaseFilm />
      </>
    ),
    feature1: (
      <DuoFeatureRow
        eyebrow={t("cms.home.feature1.eyebrow")}
        title={t("cms.home.feature1.title")}
        body={t("cms.home.feature1.body")}
        variant="subjects"
      />
    ),
    exam_prep: <ExamRoom />,
    results: <EveryQuestionSection />,
    packages: <PackagesStrip />,
    feature2: (
      <DuoFeatureRow
        eyebrow={t("cms.home.feature2.eyebrow")}
        title={t("cms.home.feature2.title")}
        body={t("cms.home.feature2.body")}
        variant="notebook"
      />
    ),
    universities: <UniversityStrip />,
    ethics: <EthicsRoom />,
    footer_cta: (
      <>
        <div className="aq-faq">
          <HomeFaq />
        </div>
        <FooterCTA />
      </>
    ),
  };

  return (
    <div className="aq-home min-h-screen">
      <SiteHeader home />
      <EventEntryButtons />
      <div className="relative z-10">
        {arrangeHome(tree).map((item) =>
          typeof item === "string" ? (
            <Fragment key={item}>{builtins[item]}</Fragment>
          ) : (
            <div key={item.id} className="mx-auto max-w-5xl px-5 md:px-9 py-14">
              <SectionRenderer node={item} />
            </div>
          ),
        )}
      </div>

      <InstallAppBanner />
      <NotificationsPrompt />
    </div>
  );
}
