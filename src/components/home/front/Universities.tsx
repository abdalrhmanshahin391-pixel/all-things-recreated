import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { UNIVERSITY_PHOTOS } from "@/components/home/front/photos";
import { useHomeUniversities, type HomeUniversity } from "@/hooks/useHomeUniversities";

/** Where a student starts: a card for each university. One alone stands beside the words. */
export function Universities() {
  const { lang } = useLang();
  const c = COPY[lang].universities;
  const unis = useHomeUniversities();
  if (unis.length === 0) return null;
  const alone = unis.length === 1;
  return (
    <section className="fp-sec" aria-labelledby="fp-uni-title">
      <div className={`fp-wrap${alone ? " fp-one" : ""}`}>
        <div className="fp-head">
          <h2 id="fp-uni-title">{c.title}</h2>
          <p>{c.text}</p>
        </div>
        <ul className="fp-unis">
          {unis.map((u) => (
            <li key={u.id}>
              <Card uni={u} alone={alone} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Card({ uni, alone }: { uni: HomeUniversity; alone: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang].universities;
  const photo = UNIVERSITY_PHOTOS[uni.slug];
  const place = uni.home_tagline ?? [uni.city, uni.country].filter(Boolean).join(", ");
  const closed = (lang === "ar" && uni.closed_note_ar) || uni.closed_note_en || c.soon;
  const inner = (
    <>
      <span className="fp-uni-photo">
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
        <b dir="auto">{uni.short_name ?? uni.name}</b>
      </span>
      <span className="fp-uni-body">
        <span className="fp-uni-name">{uni.name}</span>
        <span className="fp-uni-place">{uni.is_closed ? closed : place}</span>
        {/* The figures are the whole site's, so they stand on the card only while there is one. */}
        {alone && !uni.is_closed && (
          <span className="fp-uni-facts">
            {c.facts.map(([value, label]) => (
              <span key={label}>
                <strong dir="ltr">{value}</strong>
                <small>{label}</small>
              </span>
            ))}
          </span>
        )}
        {!uni.is_closed && (
          <span className="fp-uni-go">
            {c.open}
            <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
          </span>
        )}
      </span>
    </>
  );
  if (uni.is_closed) return <div className="fp-uni">{inner}</div>;
  return (
    <Link to="/u/$uniSlug" params={{ uniSlug: uni.slug }} className="fp-uni">
      {inner}
    </Link>
  );
}
