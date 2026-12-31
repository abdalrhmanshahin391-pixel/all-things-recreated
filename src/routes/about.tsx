import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/about/AboutPage";

const DESCRIPTION =
  "AquaQBank is made by medical students: questions with their explanations, clinical cases and sources, by year and subject. Who we are, why we built it, and what we believe about patients.";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About us — AquaQBank" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "About us — AquaQBank" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://aquaqbank.com/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://aquaqbank.com/about" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: "About AquaQBank",
          url: "https://aquaqbank.com/about",
          mainEntity: {
            "@type": "Organization",
            "@id": "https://aquaqbank.com/#organization",
            name: "AquaQBank Academy",
            url: "https://aquaqbank.com/",
            email: "aquaqbank@gmail.com",
            founder: [
              { "@type": "Person", name: "Abdalrhman Shaheen" },
              { "@type": "Person", name: "Laith Shaheen" },
            ],
          },
        }),
      },
    ],
  }),
  component: AboutPage,
});
