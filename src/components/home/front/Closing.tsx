import { Plus } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { AquaWrite } from "@/components/aqua-girl/AquaWrite";
import { COPY, FRONT_FAQ } from "@/components/home/front/copy";

/** What people ask, under a title the water girl writes herself (she writes English only). The site's footer, right under it, has the last word. */
export function Closing() {
  const { lang } = useLang();
  return (
    <section className="fp-sec fp-faq hp-faq" aria-labelledby="fp-faq-title">
      <div className="fp-wrap fp-two">
        <h2 id="fp-faq-title">
          {lang === "ar" ? (
            COPY.ar.faq.title
          ) : (
            <AquaWrite title="faq" className="hp-writes" text={COPY.en.faq.title} />
          )}
        </h2>
        <div>
          {FRONT_FAQ[lang].map((f) => (
            <details key={f.q}>
              <summary>
                {f.q}
                <Plus size={22} strokeWidth={2} aria-hidden="true" />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
