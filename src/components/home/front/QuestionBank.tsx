import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { LiveQuestion } from "@/components/home/front/LiveQuestion";

/** The product itself: a real question to answer, on a dark ground. */
export function QuestionBank() {
  const { lang } = useLang();
  const c = COPY[lang].question;
  return (
    <section className="fp-night" aria-labelledby="fp-bank-title">
      <div className="fp-wrap fp-two">
        <div className="fp-head">
          <h2 id="fp-bank-title">{c.title}</h2>
          <p>{c.text}</p>
        </div>
        <LiveQuestion />
      </div>
    </section>
  );
}
