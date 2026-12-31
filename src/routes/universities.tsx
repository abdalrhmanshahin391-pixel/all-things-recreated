import { createFileRoute } from "@tanstack/react-router";
import { UniversitiesPage } from "@/components/universities/UniversitiesPage";
import { readNext, universitiesQuery } from "@/lib/university-page";

export const Route = createFileRoute("/universities")({
  validateSearch: readNext,
  head: () => ({
    meta: [
      { title: "YSMU Study Materials & Question Banks — AquaQBank" },
      {
        name: "description",
        content:
          "Yerevan State Medical University study materials on AquaQBank: YSMU question banks, video lectures and committee notes by year and course. Browse every university on the platform.",
      },
      { property: "og:title", content: "YSMU Study Materials & Question Banks — AquaQBank" },
      {
        property: "og:description",
        content:
          "Yerevan State Medical University study materials on AquaQBank: YSMU question banks, video lectures and committee notes by year and course.",
      },
      { property: "og:url", content: "https://aquaqbank.com/universities" },
    ],

    links: [{ rel: "canonical", href: "https://aquaqbank.com/universities" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Universities — AquaQBank",
          description: "Medical universities available on AquaQBank.",
          url: "https://aquaqbank.com/universities",
        }),
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(universitiesQuery),
  component: UniversitiesRoute,
});

function UniversitiesRoute() {
  const { next } = Route.useSearch();
  return <UniversitiesPage next={next} />;
}
