import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, MapPin } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/components/LanguageProvider";
import { FrontBar } from "@/components/home/front/FrontBar";
import { UNIVERSITY_COVERS, UNIVERSITY_PHOTOS } from "@/components/home/front/photos";
import { useAuth } from "@/hooks/useAuth";
import { publicUniversityImageUrl } from "@/lib/university-image";
import {
  closedNote,
  universityCountsQuery,
  universityLine,
  type NextHub,
  type University,
} from "@/lib/university-page";
import { parseTags, tagLabel } from "@/lib/university-tags";
import "@/components/home/front/front.css";
import "@/components/universities/universities.css";

/** The site's bar for a student who is in, the home page's for a visitor. */
export function Bar() {
  const { user, loading } = useAuth();
  if (user) return <SiteHeader />;
  return loading ? <div className="un-bar-wait" /> : <FrontBar />;
}

/** What we call our space for a university, where that is not the university's own name in the admin. */
const SPACE_NAMES: Record<string, string> = { ysmu: "YerevanQbank" };
export const spaceName = (uni: University) => SPACE_NAMES[uni.slug] ?? uni.name;

/** One name for the same thing on two pages: --un-name, used at the end of universities.css. */
const named = (part: string, uni: University) =>
  ({ "--un-name": `${part}-${uni.slug.replace(/[^\w-]/g, "-")}` }) as CSSProperties;

/**
 * The university's own picture: ours if there is one (photos.ts), or the one set in the admin. It has the same name on the list and on the
 * university's page, so in browsers that can, it grows from one into the other when it is opened.
 */
export function Photo({ uni, first }: { uni: University; first?: boolean }) {
  const ours = UNIVERSITY_PHOTOS[uni.slug]?.src;
  const sources = [
    UNIVERSITY_COVERS[uni.slug],
    publicUniversityImageUrl(uni.cover_path),
    ours,
    publicUniversityImageUrl(uni.storage_path) ?? uni.logo_url,
  ].filter((s): s is string => !!s);
  const [at, setAt] = useState(0);
  useEffect(() => setAt(0), [uni.id]);
  const src = sources[at];
  return (
    <span className="un-photo" data-uni={uni.slug} style={named("uni", uni)}>
      {src && (
        <img
          src={src}
          alt=""
          loading={first ? undefined : "lazy"}
          onError={() => setAt((n) => n + 1)}
        />
      )}
    </span>
  );
}

export function Tags({ uni }: { uni: University }) {
  const { lang } = useLang();
  const tags = parseTags(uni.tags);
  if (!uni.is_closed && tags.length === 0) return null;
  return (
    <p className="un-tags">
      {uni.is_closed && <span data-soon="">Coming soon</span>}
      {tags.map((tag, i) => (
        <span key={i} data-color={tag.color}>
          {tagLabel(tag, lang)}
        </span>
      ))}
    </p>
  );
}

export function Where({ uni }: { uni: University }) {
  const place = [uni.city, uni.country].filter(Boolean).join(", ");
  if (!place) return null;
  return (
    <p className="un-where">
      <MapPin size={18} strokeWidth={2} aria-hidden="true" />
      {place}
    </p>
  );
}

/** One university as a place: its picture is the door. */
export function Place({ uni, next }: { uni: University; next?: NextHub }) {
  const { lang } = useLang();
  const { data: counts } = useQuery({
    ...universityCountsQuery(uni.id),
    enabled: !uni.is_closed,
  });
  const note = uni.is_closed ? closedNote(uni, lang) : universityLine(uni.description);
  const inner = (
    <>
      <Photo uni={uni} first={!uni.is_closed} />
      <div className="un-place-words" style={named("uni-words", uni)}>
        <Tags uni={uni} />
        <h2>{spaceName(uni)}</h2>
        <Where uni={uni} />
        {note && <p className="un-note">{note}</p>}
        {!uni.is_closed && (
          <div className="un-place-end">
            {!!counts?.courses && (
              <p className="un-fact">
                <strong>{counts.courses}</strong>{" "}
                {counts.courses === 1 ? "course open" : "courses open"}
              </p>
            )}
            {!!counts?.resources && (
              <p className="un-fact">
                <strong>{counts.resources}</strong>{" "}
                {counts.resources === 1 ? "year of resources" : "years of resources"}
              </p>
            )}
            <span className="fp-btn">
              Go inside
              <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </span>
          </div>
        )}
      </div>
    </>
  );
  if (uni.is_closed) return <div className="un-place">{inner}</div>;
  return (
    <Link
      to="/u/$uniSlug"
      params={{ uniSlug: uni.slug }}
      search={next ? { next } : undefined}
      viewTransition
      className="un-place"
    >
      {inner}
    </Link>
  );
}
