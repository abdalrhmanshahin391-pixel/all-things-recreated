import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { UNIVERSITY_PHOTOS } from "@/components/home/front/photos";
import { useHomeUniversities, type HomeUniversity } from "@/hooks/useHomeUniversities";

/** Where a student starts: each university as a photograph of its own place. */
export function Universities() {
  const { lang } = useLang();
  const ar = lang === "ar";
  const unis = useHomeUniversities();
  if (unis.length === 0) return null;
  return (
    <section className="fp-sec" aria-labelledby="fp-uni-title">
      <div className="fp-wrap">
        <div className="fp-head">
          <h2 id="fp-uni-title">{ar ? "ابدأ من جامعتك." : "Start with your university."}</h2>
          <p>
            {ar
              ? "لكل جامعة سنواتها وموادها وامتحاناتها."
              : "Each one has its own years, courses and exams."}
          </p>
        </div>
        <ul className="fp-unis" data-count={Math.min(unis.length, 3)}>
          {unis.map((u) => (
            <li key={u.id}>
              <Tile uni={u} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Tile({ uni }: { uni: HomeUniversity }) {
  const { lang } = useLang();
  const ar = lang === "ar";
  const photo = UNIVERSITY_PHOTOS[uni.slug];
  const place = uni.home_tagline ?? [uni.city, uni.country].filter(Boolean).join(", ");
  const closed =
    (ar && uni.closed_note_ar) || uni.closed_note_en || (ar ? "قريبًا" : "Coming soon");
  const inner = (
    <>
      {photo && (
        <img
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt=""
          loading="lazy"
          style={{ objectPosition: photo.focus }}
        />
      )}
      <span className="fp-uni-text">
        <span>
          <b>{uni.short_name ?? uni.name}</b>
          <small>{uni.is_closed ? closed : place}</small>
        </span>
        {!uni.is_closed && <ArrowRight size={24} strokeWidth={2.2} aria-hidden="true" />}
      </span>
    </>
  );
  if (uni.is_closed) {
    return (
      <div className="fp-uni" data-closed>
        {inner}
      </div>
    );
  }
  return (
    <Link
      to="/u/$uniSlug"
      params={{ uniSlug: uni.slug }}
      className="fp-uni"
      data-photo={photo ? "" : undefined}
    >
      {inner}
    </Link>
  );
}
