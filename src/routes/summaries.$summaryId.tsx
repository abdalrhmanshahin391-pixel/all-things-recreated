import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Link2, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { READER as c, SUMMARIES } from "@/components/summary/copy";
import { SummaryView } from "@/components/summary/SummaryView";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import type { SummaryContent } from "@/lib/summaries.functions";
import { toast } from "sonner";
import { ProtectedContent } from "@/components/protect/ProtectedContent";

export const Route = createFileRoute("/summaries/$summaryId")({
  head: () => ({ meta: [{ title: "Summary — AquaQBank" }] }),
  component: () => (
    <ProtectedContent context="summary">
      <SummaryViewer />
    </ProtectedContent>
  ),
});

type Row = {
  id: string;
  title: string;
  subtitle: string | null;
  author_name: string | null;
  content: SummaryContent;
  created_at: string;
  is_public: boolean;
  share_slug: string | null;
};

function SummaryViewer() {
  const { summaryId } = Route.useParams();
  const settings = useSiteSettings();
  const { data, isLoading, error } = useQuery({
    queryKey: ["summary", summaryId],
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("summaries")
        .select("id,title,subtitle,author_name,content,created_at,is_public,share_slug")
        .eq("id", summaryId)
        .maybeSingle();
      if (error) throw error;
      return data as Row | null;
    },
  });

  return (
    <div className="fp sm sm-desk min-h-screen">
      <SiteHeader />

      <div className="sm-bar print:hidden">
        <div>
          <Link to="/summaries" className="sm-back">
            <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
            {c.back}
          </Link>
          {data?.is_public && (
            <button
              type="button"
              className="sm-quiet"
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                toast.success(SUMMARIES.copied);
              }}
            >
              <Link2 size={19} aria-hidden="true" />
              <span className="sm-wide">{c.share}</span>
            </button>
          )}
          <button type="button" className="fp-btn" onClick={() => window.print()}>
            <Printer size={18} aria-hidden="true" />
            {c.pdf}
          </button>
        </div>
      </div>

      {isLoading && (
        <p className="sm-said" aria-busy="true">
          {c.loading}
        </p>
      )}
      {error && (
        <p className="sm-said" role="alert">
          {c.failed}
        </p>
      )}
      {!isLoading && !error && !data && <p className="sm-said">{c.missing}</p>}

      {data && (
        <SummaryView
          content={data.content}
          siteName={settings.site_name}
          tagline={settings.tagline}
          authorName={data.author_name ?? undefined}
          createdAt={data.created_at}
        />
      )}
    </div>
  );
}
