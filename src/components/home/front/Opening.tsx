import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { AquaNight } from "@/components/aqua-girl/AquaNight";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";

/**
 * The opening screen: the words on the page's stained paper (home.css), and the water girl up late.
 * Under the words, the two universities where the team studies.
 */
export function Opening({ bar, signedIn }: { bar: ReactNode; signedIn: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang].opening;
  return (
    <section className="hp-open" aria-labelledby="hp-open-title">
      {bar}
      <div className="fp-wrap hp-open-in">
        <div className="hp-open-words">
          <h1 id="hp-open-title">
            {c.title[0]}
            <br />
            {c.title[1]}
          </h1>
          <dl className="hp-numbers">
            {c.figures.map(([figure, what]) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>{figure}</dd>
              </div>
            ))}
          </dl>
          <Link to={signedIn ? "/universities" : "/register"} className="fp-btn">
            {signedIn ? c.buttonUser : c.button}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
        <AquaNight className="hp-girl" alt={c.night} />
        <div className="hp-unis">
          <ul aria-label={c.unis}>
            {(["mutah", "ysmu"] as const).map((id) => (
              <li key={id}>
                <strong>{c.places[id][0]}</strong>
                <small>{c.places[id][1]}</small>
              </li>
            ))}
          </ul>
          <p>{c.own}</p>
        </div>
      </div>
    </section>
  );
}
