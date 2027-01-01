import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { MAKERS_PHOTO } from "@/components/home/front/photos";

/** Who writes it, over the room they study for, and the team's own figures. */
export function Makers() {
  const { lang } = useLang();
  const c = COPY[lang].makers;
  return (
    <section className="fp-sec hp-makers" aria-labelledby="hp-makers-title">
      <div className="fp-wrap">
        <div className="hp-city">
          <img
            src={MAKERS_PHOTO.src}
            width={MAKERS_PHOTO.width}
            height={MAKERS_PHOTO.height}
            alt=""
            loading="lazy"
          />
          <div>
            <h2 id="hp-makers-title">{c.title}</h2>
            <p>{c.text}</p>
            <Link to="/about" className="hp-city-go">
              {c.more}
              <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <dl className="hp-figures">
          {c.figures.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd dir="ltr">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
