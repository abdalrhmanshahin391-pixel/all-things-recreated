import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { Drawing } from "@/components/auth/Drawing";
import { COPY } from "@/components/home/front/copy";
import { NIGHT_PHOTO } from "@/components/home/front/photos";

/** The emblems are the universities' own files, as they are on the team's other site. */
const EMBLEMS = [
  { id: "mutah", src: "/universities/mutah-emblem.webp", width: 559, height: 640 },
  { id: "ysmu", src: "/universities/ysmu-emblem.webp", width: 640, height: 640 },
] as const;

/**
 * The opening screen: a night of studying above a city, and an X-ray that draws itself as if held up
 * to the window. Under the words, the two universities where the team studies.
 */
export function Opening({ bar, signedIn }: { bar: ReactNode; signedIn: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang].opening;
  return (
    <section className="hp-open" aria-labelledby="hp-open-title">
      <picture>
        <source media="(width < 768px)" srcSet={NIGHT_PHOTO.phone} />
        <img
          src={NIGHT_PHOTO.src}
          srcSet={NIGHT_PHOTO.srcSet}
          sizes="100vw"
          width={NIGHT_PHOTO.width}
          height={NIGHT_PHOTO.height}
          alt=""
          fetchPriority="high"
        />
      </picture>
      {bar}
      <div className="fp-wrap hp-open-in">
        <div className="hp-open-words">
          <h1 id="hp-open-title">
            {c.title[0]}
            <br />
            {c.title[1]}
          </h1>
          <p>{c.text}</p>
          <Link to={signedIn ? "/dashboard" : "/register"} className="fp-btn">
            {signedIn ? c.buttonUser : c.button}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
        <div className="hp-xray">
          <Drawing name="hand" alt={c.xray} />
        </div>
        <div className="hp-unis">
          <ul aria-label={c.unis}>
            {EMBLEMS.map(({ id, ...emblem }) => (
              <li key={id}>
                <span data-uni={id}>
                  <img {...emblem} alt="" />
                </span>
                <div>
                  <strong>{c.places[id][0]}</strong>
                  <small>{c.places[id][1]}</small>
                </div>
              </li>
            ))}
          </ul>
          <p>{c.own}</p>
        </div>
      </div>
    </section>
  );
}
