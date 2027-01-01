import { createFileRoute } from "@tanstack/react-router";
import { UniversityPage } from "@/components/universities/UniversityPage";
import {
  readNext,
  universitiesQuery,
  universityCountsQuery,
  universityLine,
  universityQuery,
  universityTilesQuery,
  universityYearsQuery,
} from "@/lib/university-page";

export const Route = createFileRoute("/u/$uniSlug")({
  validateSearch: readNext,
  loader: async ({ params, context }) => {
    try {
      // The university is read once here and kept, and the rest of its page is started right away, so
      // it opens with everything already on the way.
      const client = context.queryClient;
      const data = await client.ensureQueryData(universityQuery(params.uniSlug));
      if (data && typeof window !== "undefined") {
        void client.prefetchQuery(universityTilesQuery(data.id));
        void client.prefetchQuery(universityCountsQuery(data.id));
        void client.prefetchQuery(universityYearsQuery(data.id));
        void client.prefetchQuery(universitiesQuery);
      }
      return {
        name: data?.name ?? null,
        description: universityLine(data?.description),
        city: data?.city ?? null,
        country: data?.country ?? null,
      };
    } catch {
      return { name: null, description: null, city: null, country: null };
    }
  },
  head: ({ params, loaderData }) => {
    const name = loaderData?.name ?? "University";
    const title = `${name} — AquaQBank`;
    const place = [loaderData?.city, loaderData?.country].filter(Boolean).join(", ");
    const description =
      loaderData?.description ||
      `Question banks, video lectures and committee resources for ${name}${place ? ` in ${place}` : ""} on AquaQBank.`;
    const url = `https://aquaqbank.com/u/${params.uniSlug}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "EducationalOrganization",
            name,
            description,
            url,
            ...(place ? { address: place } : {}),
          }),
        },
      ],
    };
  },
  component: UniversityRoute,
});

function UniversityRoute() {
  const { uniSlug } = Route.useParams();
  const { next } = Route.useSearch();
  return <UniversityPage key={uniSlug} slug={uniSlug} next={next} />;
}
