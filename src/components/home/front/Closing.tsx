import { Plus } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY, FRONT_FAQ } from "@/components/home/front/copy";

/** What people ask. The site's footer, right under it, has the last word. */
export function Closing() {
  const { lang } = useLang();
  return (
    <section className="fp-sec fp-faq hp-faq" aria-labelledby="fp-faq-title">
      <div className="fp-wrap fp-two">
        <h2 id="fp-faq-title">{COPY[lang].faq.title}</h2>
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
