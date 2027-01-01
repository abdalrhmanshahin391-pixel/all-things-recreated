import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { guardRedirect } from "@/lib/guard-redirect";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Pencil, Star } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { ToolPicture } from "@/components/admin/ToolPicture";
import "@/components/admin/admin-home.css";
import { supabase } from "@/integrations/supabase/client";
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
    // A copy run on a computer uses the live database: it must not rewrite the live site's layout.
    if (!isAdmin || !stored || import.meta.env.DEV) return;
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

  function renderTile(t: HubTile) {
    const isFav = favorites.includes(t.id) || favorites.includes(t.to);
    const star = isFav ? `Remove ${nameOf(t)} from favourites` : `Add ${nameOf(t)} to favourites`;
    const inner = (
      <>
        <span className="ah-round">
          <ToolPicture tile={t} />
        </span>
        {nameOf(t)}
      </>
    );
    return (
      <li key={t.id} className="ah-tool">
        {t.external ? (
          <a href={t.to} target="_blank" rel="noreferrer" className="ah-link">
            {inner}
          </a>
        ) : (
          <Link to={t.to as never} className="ah-link">
            {inner}
          </Link>
        )}
        {isAdmin && (
          <button
            type="button"
            className="ah-star"
            aria-pressed={isFav}
            aria-label={star}
            title={star}
            onClick={() => void toggleFavorite(t.id || t.to)}
          >
            <Star size={19} aria-hidden="true" />
          </button>
        )}
      </li>
    );
  }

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
    <>
      <main className="fp-wrap ah">
        <div className="ah-head">
          <div>
            <h1>Administration Site</h1>
            <p>
              {isCommitteeHead && !isAdmin
                ? "Committee management tools for the head of لجنة الطب والجراحة."
                : "Everything you can manage, in one place."}
            </p>
          </div>
          {isAdmin && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="ad-quiet ah-edit">
              <Pencil size={16} aria-hidden="true" /> Edit layout
            </button>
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
            {favoriteTiles.length > 0 && (
              <section className="ah-group">
                <h2>{isAr ? "الأدوات المفضلة" : "Favourites"}</h2>
                <ul className="ah-tools">{favoriteTiles.map(renderTile)}</ul>
              </section>
            )}
            {layout.groups.map((group) => {
              // Committee heads see only the committee's own tools.
              const tiles = group.tiles.filter(
                (t) =>
                  !t.hidden &&
                  (isAdmin || ["/admin/committee-log", "/committee/manage-team"].includes(t.to)),
              );
              if (tiles.length === 0) return null;
              return (
                <section key={group.id} className="ah-group">
                  <h2>{isAr && group.labelAr ? group.labelAr : group.label}</h2>
                  <ul className="ah-tools">{tiles.map(renderTile)}</ul>
                </section>
              );
            })}
          </>
        )}
      </main>
    </>
  );
}
