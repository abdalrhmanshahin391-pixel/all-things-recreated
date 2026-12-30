import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { BubbleField } from "@/components/home/BubbleField";
import { QuestionDemo } from "@/components/home/QuestionDemo";
import { Recording } from "@/components/home/Recording";

const HEADLINE = "Master the art of learning";

/**
 * The top of the home page: one sentence, one button and a real question to answer, on an answer
 * sheet that fills in under the pointer. The headline is typed in letter by letter (CSS only).
 */
export function HeroShowcase({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <section className="aq-hero" dir="ltr" lang="en" aria-labelledby="aq-hero-title">
      <BubbleField line="rgba(18, 17, 23, 0.15)" fill="#3c82f6" />
      <div className="aq-hero-in">
        <p className="aq-lockup">Your personal learning companion</p>
        <h1 id="aq-hero-title" className="aq-h1">
          <span className="sr-only">{HEADLINE}</span>
          <span aria-hidden="true">
            {[...HEADLINE].map((ch, i) => (
              <span
                key={i}
                className={i === HEADLINE.length - 1 ? "aq-ch aq-ch-last" : "aq-ch"}
                style={{ "--i": i } as CSSProperties}
              >
                {ch}
              </span>
            ))}
          </span>
        </h1>
        <Link to={signedIn ? "/universities" : "/register"} className="aq-btn">
          {signedIn ? "Universities" : "Get started"} <ArrowRight size={18} strokeWidth={2.4} />
        </Link>
        <div className="aq-hero-q">
          <QuestionDemo />
        </div>
      </div>
    </section>
  );
}

/** Right under the hero: the question bank itself, in a wide card that grows with the scroll. */
export function ShowcaseFilm() {
  const { lang } = useLang();
  const label =
    lang === "ar"
      ? "تسجيل شاشة: حل سؤال في بنك الأسئلة"
      : "Screen recording: solving a question in the question bank";
  return (
    <section className="aq-film" aria-label={lang === "ar" ? "بنك الأسئلة" : "Question bank"}>
      <div className="aq-film-card">
        <Recording name="qbank" label={label} />
      </div>
    </section>
  );
}
