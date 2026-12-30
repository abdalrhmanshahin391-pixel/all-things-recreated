import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { Recording } from "@/components/home/front/Recording";

/** What there is to study from, shown as it is on the site. */
export function Library() {
  const { lang } = useLang();
  const ar = lang === "ar";
  const c = COPY[lang].library;
  return (
    <section className="fp-sec" aria-labelledby="fp-lib-title">
      <div className="fp-wrap">
        <div className="fp-head">
          <h2 id="fp-lib-title">{c.title}</h2>
          <p>{c.text}</p>
        </div>
        <div className="fp-clips">
          <figure>
            <Recording
              name="resources"
              label={ar ? "تسجيل شاشة: مكتبة كل سنة" : "Screen recording: each year's library"}
            />
            <figcaption>
              <b>{c.files.title}</b>
              {c.files.text}
            </figcaption>
          </figure>
          <figure>
            <Recording
              name="lectures"
              label={ar ? "تسجيل شاشة: محاضرة مسجّلة" : "Screen recording: a recorded lecture"}
            />
            <figcaption>
              <b>{c.lectures.title}</b>
              {c.lectures.text}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
