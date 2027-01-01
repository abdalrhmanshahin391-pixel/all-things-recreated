import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { PickYear } from "@/components/universities/PickYear";
import { Bar, Photo, Place, spaceName, Tags, Where } from "@/components/universities/parts";
import { useAuth } from "@/hooks/useAuth";
import {
  closedNote,
  universitiesQuery,
  universityCountsQuery,
  universityLine,
  universityQuery,
  universityTilesQuery,
  type NextHub,
  type University,
} from "@/lib/university-page";
import { publicUniversityImageUrl } from "@/lib/university-image";
import {
  pickText,
  TILE_DEFAULTS,
  tileIcon,
  type TileKind,
  type UniversityTile,
} from "@/lib/university-tiles";

const NEXT: Record<NextHub, TileKind> = {
  courses: "courses",
  lectures: "lectures",
  committee: "resources",
};

/**
 * One university. Its picture is the one that was opened on the list; under it the cards set in the
 * admin, then the years, then the way to the other universities.
 */
export function UniversityPage({ slug, next }: { slug: string; next?: NextHub }) {
  const { isAdmin } = useAuth();
  const { lang } = useLang();
  const { data: uni, isLoading } = useQuery(universityQuery(slug));
  const inside = !!uni && (!uni.is_closed || isAdmin);
  const { data: rows, isPending } = useQuery({
    ...universityTilesQuery(uni?.id ?? ""),
    enabled: inside,
  });
  const { data: list = [] } = useQuery(universitiesQuery);
  const others = list.filter((u) => u.slug !== slug);

  useEffect(() => {
    if (uni) localStorage.setItem("ysmu:lastUniversitySlug", uni.slug);
  }, [uni]);

  if (!uni) {
    return (
      <div className="fp un min-h-screen">
        <Bar />
        <main className="fp-wrap un-list" aria-busy={isLoading || undefined}>
          {!isLoading && (
            <header className="un-head">
              <h1>This university is not here.</h1>
              <p>It may have been hidden or removed.</p>
              <Link to="/universities" className="fp-btn">
                All universities
              </Link>
            </header>
          )}
        </main>
      </div>
    );
  }

  // Lectures were taken off the site: their card never shows, not even to admins.
  const cards = (rows?.length ? rows : builtIn(uni))
    .filter((t) => t.kind !== "lectures" && (t.visible || isAdmin))
    .sort((a, b) => a.sort_order - b.sort_order);
  const may = (kind: TileKind) => cards.some((t) => t.kind === kind && (!t.locked || isAdmin));
  const logo = publicUniversityImageUrl(uni.storage_path) ?? uni.logo_url;
  const text = uni.is_closed
    ? closedNote(uni, lang) || "This university is not open yet. Check back soon."
    : universityLine(uni.description);

  return (
    <div className="fp un min-h-screen">
      <Bar />
      <main>
        <section className="un-top" data-closed={!inside || undefined}>
          <Photo uni={uni} first />
          <div className="fp-wrap">
            <div className="un-top-way">
              <Link to="/universities" viewTransition>
                <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
                All universities
              </Link>
              {isAdmin && (
                <Link to="/admin/uni-tiles/$uniId" params={{ uniId: uni.id }} className="un-edit">
                  <Pencil size={17} strokeWidth={2.2} aria-hidden="true" />
                  Edit cards
                </Link>
              )}
            </div>
            <div className="un-top-words">
              {logo && uni.cover_path && <img className="un-logo" src={logo} alt="" />}
              <Tags uni={uni} />
              <h1>{spaceName(uni)}</h1>
              <Where uni={uni} />
              {text && <p className="un-note">{text}</p>}
              {uni.is_closed && isAdmin && <p className="un-note">Closed for students.</p>}
            </div>
          </div>
        </section>

        {inside && (
          <ul
            className="fp-wrap un-doors"
            data-count={Math.min(cards.length, 4)}
            aria-busy={isPending || undefined}
          >
            {!isPending &&
              cards.map((t) => (
                <li key={t.id}>
                  <Door
                    uni={uni}
                    tile={t}
                    isAdmin={isAdmin}
                    came={!!next && NEXT[next] === t.kind}
                  />
                </li>
              ))}
          </ul>
        )}
        {inside && !isPending && (may("courses") || may("resources")) && (
          <PickYear uni={uni} courses={may("courses")} resources={may("resources")} />
        )}

        {others.length > 0 && (
          <section className="fp-wrap un-others" aria-labelledby="un-others-title">
            <h2 id="un-others-title">Also on AquaQBank</h2>
            <ul className="un-places">
              {others.map((u) => (
                <li key={u.id} data-closed={u.is_closed || undefined}>
                  <Place uni={u} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

/** The cards of a university that has none of its own in the admin yet. */
function builtIn(uni: University): UniversityTile[] {
  return (["courses", "resources"] as const).map((kind, i) => ({
    id: kind,
    university_id: uni.id,
    kind,
    badge_en: "",
    badge_ar: "",
    visible: true,
    sort_order: i,
    ...TILE_DEFAULTS[kind],
  }));
}

/** One card of the admin's: its title, its line, its count or badge, and the way in. */
function Door({
  uni,
  tile,
  isAdmin,
  came,
}: {
  uni: University;
  tile: UniversityTile;
  isAdmin: boolean;
  came: boolean;
}) {
  const { lang } = useLang();
  const { data: counts } = useQuery(universityCountsQuery(uni.id));
  const Icon = tileIcon(tile.icon, tile.kind);
  const title = pickText(tile.title_en, tile.title_ar, lang);
  const badge = pickText(tile.badge_en, tile.badge_ar, lang).trim();
  const soon =
    pickText(tile.lock_note_en ?? "", tile.lock_note_ar ?? "", lang).trim() || "Coming soon";
  const n = tile.kind === "courses" ? counts?.courses : counts?.resources;
  const soonToo = counts?.soon ? `, ${counts.soon} coming soon` : "";
  const label =
    tile.kind === "courses"
      ? `${n === 1 ? "course" : "courses"} open${soonToo}`
      : n === 1
        ? "year available"
        : "years available";
  const counted = (tile.kind === "courses" || tile.kind === "resources") && n !== undefined;
  const signs = [
    isAdmin && !tile.visible && "Hidden from students",
    tile.locked && (isAdmin ? `Locked for students: ${soon}` : soon),
    tile.kind === "resources" && !tile.locked && "Free",
  ].filter(Boolean);
  const look = `fp-btn${tile.kind === "courses" ? "" : " un-btn-ink"}`;
  const way = (
    <>
      Open {title}
      <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
    </>
  );
  return (
    <article className="un-door" data-came={came || undefined}>
      <Icon size={30} strokeWidth={1.8} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{pickText(tile.subtitle_en, tile.subtitle_ar, lang)}</p>
      {signs.length > 0 && (
        <p className="un-tags">
          {signs.map((s) => (
            <span key={String(s)}>{s}</span>
          ))}
        </p>
      )}
      <div className="un-door-end">
        <p className="un-fact">
          {badge ? (
            <strong>{badge}</strong>
          ) : (
            counted && (
              <>
                <strong>{n}</strong> {label}
              </>
            )
          )}
        </p>
        {(!tile.locked || isAdmin) &&
          (/^https?:/i.test(tile.href) ? (
            <a href={tile.href} target="_blank" rel="noopener noreferrer" className={look}>
              {way}
            </a>
          ) : (
            <Link
              to={(tile.href || "/") as never}
              search={{ u: uni.slug } as never}
              className={look}
            >
              {way}
            </Link>
          ))}
      </div>
    </article>
  );
}
