import { Link } from "@tanstack/react-router";
import { ArrowRight, Plus } from "lucide-react";
import { AquaGirl } from "@/components/aqua-girl/AquaGirl";
import { useLang } from "@/components/LanguageProvider";
import { COPY, FRONT_FAQ } from "@/components/home/front/copy";

/** What people ask, then the last word. */
export function Closing({ signedIn }: { signedIn: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang];
  return (
    <>
      <section className="fp-sec fp-faq" aria-labelledby="fp-faq-title">
        <div className="fp-wrap fp-two">
          <h2 id="fp-faq-title">{c.faq.title}</h2>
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
      <section className="fp-night fp-end" aria-labelledby="fp-end-title">
        <div className="fp-wrap">
          <h2 id="fp-end-title">{c.end.title}</h2>
          <Link to={signedIn ? "/universities" : "/register"} className="fp-btn">
            {signedIn ? c.end.buttonUser : c.end.button}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
        {/* She stands on the edge of the night, and answers one question herself. */}
        <AquaGirl className="fp-end-girl" />
      </section>
    </>
  );
}
