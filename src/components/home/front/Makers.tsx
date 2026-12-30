import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";

/** Who writes it, and how much there is. Words and figures only. */
export function Makers() {
  const { lang } = useLang();
  const c = COPY[lang].makers;
  return (
    <section className="fp-sec fp-pale" aria-labelledby="fp-makers-title">
      <div className="fp-wrap">
        <div className="fp-head fp-head-wide">
          <h2 id="fp-makers-title">{c.title}</h2>
          <p>{c.text}</p>
        </div>
        <dl className="fp-facts">
          {c.facts.map(([value, label]) => (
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
