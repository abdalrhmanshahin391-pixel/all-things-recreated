import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";

/** Who writes it. Words only; the figures stand on the university's card. */
export function Makers() {
  const { lang } = useLang();
  const c = COPY[lang].makers;
  return (
    <section className="fp-sec fp-pale" aria-labelledby="fp-makers-title">
      <div className="fp-wrap fp-two fp-makers">
        <h2 id="fp-makers-title">{c.title}</h2>
        <p>{c.text}</p>
      </div>
    </section>
  );
}
