import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { IS_MAINTENANCE_MODE } from "@/config/maintenance";
import { SiteHeader } from "@/components/SiteHeader";
import { homeCoursesQuery } from "@/components/home/CoursesStrip";
import { homePackagesQuery } from "@/components/home/PackagesStrip";
import { fetchPageTreeBySlug } from "@/lib/site-structure";
import { homeUniversitiesQuery } from "@/hooks/useHomeUniversities";
import { courseYearsQuery } from "@/hooks/useCourseYears";
import { FRONT_FAQ } from "@/components/home/front/copy";
import { InstallAppBanner } from "@/components/InstallAppButton";
import { NotificationsPrompt } from "@/components/NotificationsPrompt";
import { FrontPage } from "@/components/home/front/FrontPage";
import { AcademyHome } from "@/components/home/academy/AcademyHome";
import { EventEntryButtons } from "@/components/events/EventButtons";
import { useSiteSettings } from "@/hooks/useSiteSettings";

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
      // A failed read is left for the browser to try again, and does not hold the page back.
      context.queryClient.prefetchQuery(courseYearsQuery),
    ]);
  },
  head: () => ({
    // Title/description/og:title/og:description come from the sitewide defaults
    // in __root.tsx — the homepage is the canonical home of that copy.
    meta: [
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://aquaqbank.com/" },

      { property: "og:image", content: "https://aquaqbank.com/aquaqbank-og.png?v=2" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content:
          "AquaQBank. For the nights before the exam. An X-ray of a hand over a city at night",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://aquaqbank.com/aquaqbank-og.png?v=2" },
    ],
    links: [{ rel: "canonical", href: "https://aquaqbank.com/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FRONT_FAQ.en.map((f) => ({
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

function Index() {
  const { theme } = useSiteSettings();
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
  return <FrontPage tree={tree} />;
}
