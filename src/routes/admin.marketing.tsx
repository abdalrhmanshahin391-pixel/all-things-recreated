import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Users as UsersIcon,
  Activity,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/admin/marketing")({
  head: () => ({ meta: [{ title: "Marketing — AquaQBank" }] }),
  component: MarketingPage,
});

type Stats = {
  total_users: number;
  active_now: number;
  opened_today: number;
};

function MarketingPage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    else if (!loading && user && !isAdmin) guardRedirect(navigate);
  }, [loading, user, isAdmin, navigate]);

  async function load() {
    setRefreshing(true);
    const { data, error: err } = await (supabase.rpc as any)("admin_marketing_stats");
    if (err) setError(err.message);
    else setStats(data as Stats);
    setRefreshing(false);
  }

  useEffect(() => {
    if (isAdmin) {
      load();
      const t = setInterval(() => { if (!document.hidden) load(); }, 120_000);
      return () => clearInterval(t);
    }
  }, [isAdmin]);

  if (loading || !user || !isAdmin) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-6xl px-6 pt-32 pb-20">
        <div className="mb-10 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="mb-3 text-xs font-semibold text-amber-700 first-letter:uppercase">
              Admin · Marketing
            </p>
            <h1 className="text-4xl md:text-5xl font-semibold flex items-center gap-3">
              <BarChart3 className="w-9 h-9 text-amber-700" />
              Audience overview
            </h1>
          </div>
          <button
            onClick={load}
            disabled={refreshing}
            className="px-4 py-2 rounded-lg border border-border text-sm font-semibold hover:bg-muted disabled:opacity-50"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {!stats ? (
          <div className="text-muted-foreground">Loading stats…</div>
        ) : (
          <>
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <BigCard
                icon={<Activity className="w-5 h-5" />}
                label="Active right now"
                value={stats.active_now}
                hint="Last 5 minutes"
                tone="emerald"
              />
              <BigCard
                icon={<Clock className="w-5 h-5" />}
                label="Opened today"
                value={stats.opened_today}
                hint="Unique users since midnight"
                tone="amber"
              />
              <BigCard
                icon={<UsersIcon className="w-5 h-5" />}
                label="Total registered"
                value={stats.total_users}
                hint="All-time accounts"
                tone="rose"
              />
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function BigCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint: string;
  tone: "emerald" | "amber" | "rose";
}) {
  const ring =
    tone === "emerald"
      ? "from-emerald-600 to-emerald-600 border-emerald-200 text-emerald-700"
      : tone === "amber"
        ? "from-amber-600 to-amber-600 border-amber-200 text-amber-700"
        : "from-rose-600 to-rose-600 border-rose-200 text-rose-700";
  return (
    <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br ${ring} p-6`}>
      <div className="flex items-center gap-2 text-xs first-letter:uppercase font-semibold opacity-80">
        {icon} {label}
      </div>
      <div className="mt-4 text-5xl font-bold text-foreground">{value.toLocaleString()}</div>
      <div className="mt-2 text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}
