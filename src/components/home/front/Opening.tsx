import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { OPENING_PHOTO } from "@/components/home/front/photos";

/**
 * The opening screen: a statue under an open sky, with the bar, the words and one button. On a phone
 * the words stand in the sky above it; from 1024px they stand in the middle of the photograph.
 */
export function Opening({ bar, signedIn }: { bar: ReactNode; signedIn: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang].opening;
  const photo = OPENING_PHOTO;
  return (
    <section
      className="fp-open"
      data-photo={photo ? "" : undefined}
      aria-labelledby="fp-open-title"
    >
      {photo && (
        <img
          className="fp-open-photo"
          src={photo.src}
          srcSet={photo.srcSet}
          sizes="(min-width: 768px) 100vw, 130vw"
          width={photo.width}
          height={photo.height}
          alt={photo.alt[lang]}
          fetchPriority="high"
        />
      )}
      {bar}
      <div className="fp-wrap">
        <div className="fp-open-in">
          <h1 id="fp-open-title">
            {c.title[0]}
            <br />
            {c.title[1]}
          </h1>
          <p>{c.text}</p>
          <Link to={signedIn ? "/universities" : "/register"} className="fp-btn">
            {signedIn ? c.buttonUser : c.button}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
      </div>
      {photo?.credit && (
        <small className="fp-open-credit">
          {lang === "ar" ? "تصوير: " : "Photo: "}
          <bdi>{photo.credit}</bdi>
        </small>
      )}
    </section>
  );
}
