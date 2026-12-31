import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useServerFn } from "@tanstack/react-start";
import { deleteSummary, toggleSummaryPublic } from "@/lib/summaries.functions";
import { FrontBar } from "@/components/home/front/FrontBar";
import { SiteHeader } from "@/components/SiteHeader";
import {
  SummariesGuest,
  SummariesView,
  type SummaryRow as Row,
} from "@/components/summary/SummariesView";
import { SUMMARIES as c } from "@/components/summary/copy";
import { toast } from "sonner";

export const Route = createFileRoute("/summaries/")({
  head: () => ({
    meta: [
      { title: "Summaries — AquaQBank" },
      {
        name: "description",
        content: "A whole topic on a few pages, with tables, traps and a recap.",
      },
    ],
  }),
  component: SummariesHub,
});

async function fetchMine(userId: string): Promise<Row[]> {
  const { data, error } = await (supabase.from as any)("summaries")
    .select("id,title,subtitle,source_type,is_public,share_slug,created_at,author_name")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Row[];
}

function SummariesHub() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  useEffect(() => {
    if (!loading && user && !isAdmin) guardRedirect(navigate);
  }, [loading, user, isAdmin, navigate]);
  const { data: rows, isError } = useQuery({
    queryKey: ["my-summaries", user?.id],
    queryFn: () => fetchMine(user!.id),
    enabled: !!user?.id,
  });

  const delFn = useServerFn(deleteSummary);
  const togFn = useServerFn(toggleSummaryPublic);

  const del = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-summaries"] });
      toast.success(c.removed);
    },
  });

  const tog = useMutation({
    mutationFn: ({ id, isPublic }: { id: string; isPublic: boolean }) =>
      togFn({ data: { id, isPublic } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-summaries"] }),
  });

  if (!loading && !user) {
    return (
      <div className="fp sm min-h-screen">
        <FrontBar />
        <SummariesGuest />
      </div>
    );
  }

  return (
    <div className="fp sm min-h-screen">
      <SiteHeader />
      <SummariesView
        rows={rows}
        failed={isError}
        onShow={(r) => tog.mutate({ id: r.id, isPublic: !r.is_public })}
        onCopy={(r) => {
          navigator.clipboard.writeText(`${window.location.origin}/summaries/${r.id}`);
          toast.success(c.copied);
        }}
        onDelete={(r) => {
          if (confirm(c.sure)) del.mutate(r.id);
        }}
      />
    </div>
  );
}
