import { createFileRoute } from "@tanstack/react-router";
import { SupportPage } from "@/components/support/SupportPage";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — AquaQBank" },
      {
        name: "description",
        content:
          "Get help with payments, course access, or anything technical. Reach our team by message, email, or chat.",
      },
      { property: "og:title", content: "Support — AquaQBank" },
      {
        property: "og:description",
        content: "Get help with payments, course access, or anything technical.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupportPage,
});
