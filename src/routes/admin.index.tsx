import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Cabinet, Counter } from "@/components/admin/Cabinet";
import { AdminHubEditor } from "@/components/admin/AdminHubEditor";
import { saveAdminHubLayout } from "@/lib/admin-hub.functions";
import {
  mergeLayout,
  REMOVED_ADMIN_ROUTES,
  type HubLayout,
  type HubTile,
} from "@/lib/admin-hub-defaults";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Administration Site — AquaQBank" },
      {
        name: "description",
        content: "Central admin hub: content, navigation, pages, users, courses, theme and more.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Administration Site — AquaQBank" },
      { property: "og:description", content: "Central admin hub for managing the whole site." },
    ],
  }),
  component: AdminHome,
});

function AdminHome() {
  const { isAdmin, isCommitteeHead, loading } = useAuth();
  const canAccess = isAdmin || isCommitteeHead;
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isAr = (i18n.language ?? "").startsWith("ar");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [override, setOverride] = useState<HubLayout | null>(null);

  useEffect(() => {
    if (!loading && !canAccess) guardRedirect(navigate);
  }, [loading, canAccess, navigate]);

  const { data: stored } = useQuery({
    queryKey: ["admin-hub-layout"],
    enabled: canAccess,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await (supabase.from as any)("admin_hub_layout")
        .select("layout")
        .maybeSingle();
      return (data?.layout ?? null) as unknown;
    },
  });

  const layout = override ?? mergeLayout(stored);
  const favorites = layout.favorites ?? [];

  // Automatically heal the stored database layout if it contains obsolete tiles
  useEffect(() => {
    if (!isAdmin || !stored) return;
    const raw = JSON.stringify(stored);
    if (
      raw.includes("124") ||
      raw.includes("24.1") ||
      raw.includes("final-approval") ||
      raw.includes("mcq-generator") ||
      [...REMOVED_ADMIN_ROUTES].some((r) => raw.includes(`"${r}"`))
    ) {
      const sanitized = mergeLayout(stored);
      void saveAdminHubLayout({ data: { layout: sanitized } });
    }
  }, [isAdmin, stored]);

  async function toggleFavorite(tileKey: string) {
    const isFav = favorites.includes(tileKey);
    const nextFavs = isFav ? favorites.filter((id) => id !== tileKey) : [...favorites, tileKey];
    const nextLayout: HubLayout = {
      ...layout,
      favorites: nextFavs,
    };
    setOverride(nextLayout);
    try {
      await saveAdminHubLayout({ data: { layout: nextLayout } });
      toast.success(isFav ? "Removed from favourites" : "Added to favourites");
    } catch (err) {
      console.error(err);
      toast.error("Could not update favourites");
    }
  }

  // Find all favorite tiles from available groups
  const allTiles = layout.groups.flatMap((g) => g.tiles);
  const favoriteTiles = favorites
    .map((favId) => allTiles.find((t) => (t.id === favId || t.to === favId) && !t.hidden))
    .filter((t): t is HubTile => Boolean(t));

  const nameOf = (t: HubTile) => (isAr && t.labelAr ? t.labelAr : t.label);
  const waiting = useWaiting(isAdmin);
  const [find, setFind] = useState("");
  const wanted = find.trim().toLowerCase();

  // Committee heads see only the committee's own tools.
  const committeeTools = new Set(["/admin/committee-log", "/committee/manage-team"]);
  const groups = layout.groups
    .map((g) => ({
      id: g.id,
      name: isAr && g.labelAr ? g.labelAr : g.label,
      tiles: g.tiles.filter(
        (t) =>
          !t.hidden &&
          (isAdmin || committeeTools.has(t.to)) &&
          (!wanted || `${t.label} ${t.labelAr ?? ""} ${g.label}`.toLowerCase().includes(wanted)),
      ),
    }))
    .filter((g) => g.tiles.length > 0);

  async function handleSave(next: HubLayout) {
    setSaving(true);
    try {
      await saveAdminHubLayout({ data: { layout: next } });
      setOverride(next);
      setEditing(false);
    } catch (err) {
      console.error(err);
      alert("Could not save the layout.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="fp-wrap hb">
      <div className="hb-head">
        <div>
          <h1>Administration Site</h1>
          <p>
            {isCommitteeHead && !isAdmin
              ? "Committee management tools for the head of لجنة الطب والجراحة."
              : "Everything you can manage, each in its own drawer."}
          </p>
        </div>
        {isAdmin && !editing && (
          <div className="hb-side">
            <div className="hb-find">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder="Find a tool"
                aria-label="Find a tool"
              />
            </div>
            <button type="button" onClick={() => setEditing(true)} className="ad-quiet hb-edit">
              <Pencil size={16} aria-hidden="true" /> Edit layout
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <AdminHubEditor
          initial={layout}
          saving={saving}
          onSave={handleSave}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <Counter
            tiles={favoriteTiles}
            nameOf={nameOf}
            onStar={isAdmin ? (t) => void toggleFavorite(t.id || t.to) : undefined}
          />
          <Cabinet
            groups={groups}
            waiting={waiting}
            isStarred={(t) => favorites.includes(t.id) || favorites.includes(t.to)}
            nameOf={nameOf}
            onStar={isAdmin ? (t) => void toggleFavorite(t.id || t.to) : undefined}
          />
        </>
      )}
    </main>
  );
}

/** How many messages and question reports nobody has opened yet: their drawers stand open. */
function useWaiting(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ["admin-hub-waiting"],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const count = async (table: string, status: string) => {
        const { count: n } = await (supabase.from as any)(table)
          .select("id", { count: "exact", head: true })
          .eq("status", status);
        return n ?? 0;
      };
      const [support, reports] = await Promise.all([
        count("support_requests", "new"),
        count("question_reports", "pending"),
      ]);
      return { "/admin/support": support, "/admin/question-reports": reports };
    },
  });
  return (data ?? {}) as Record<string, number>;
}
