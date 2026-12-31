import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/components/LanguageProvider";
import { ABOUT } from "@/components/about/copy";
import { FrontBar } from "@/components/home/front/FrontBar";
import { UNIVERSITY_PHOTOS } from "@/components/home/front/photos";
import { useAuth } from "@/hooks/useAuth";
import "@/components/home/front/front.css";
import "@/components/about/about.css";

/**
 * About us, in the design of the home page (Dec 2026). The order follows Uzywa's About page: who we
 * are, why, where it began, what we believe. The question in the opening is a drawing whose pen marks
 * write themselves once; it is one SVG file, so it needs no script here.
 */
export function AboutPage() {
  const { lang } = useLang();
  const { user, loading } = useAuth();
  const c = ABOUT[lang];
  const signedIn = !!user;
  const ysmu = UNIVERSITY_PHOTOS.ysmu;
  const start = signedIn ? "/universities" : "/register";
  const arrow = <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />;

  return (
    <div className="fp ab min-h-screen">
      {signedIn && <SiteHeader />}
      {!signedIn && !loading && <FrontBar />}
      <main>
        <section className="fp-wrap ab-open" aria-labelledby="ab-title">
          <div>
            <p className="ab-kicker">{c.opening.kicker}</p>
            <h1 id="ab-title">{c.opening.title}</h1>
            <p className="ab-text">{c.opening.text}</p>
            <div className="ab-actions">
              <Link to={start} className="fp-btn">
                {signedIn ? c.buttonUser : c.button}
                {arrow}
              </Link>
              <a href="#story" className="ab-more">
                {c.opening.more}
              </a>
            </div>
          </div>
          <img
            className="ab-sheet"
            src="/about/question-read-by-three.svg"
            width={560}
            height={616}
            alt={c.opening.sheet}
          />
        </section>

        <section id="story" className="fp-pale ab-story" aria-labelledby="ab-story-title">
          <div className="fp-wrap fp-two">
            <h2 id="ab-story-title">{c.story.title}</h2>
            <div>
              {c.story.text.map((p) => (
                <p key={p} className="ab-text">
                  {p}
                </p>
              ))}
            </div>
          </div>
        </section>

        <section className="fp-wrap ab-room" aria-labelledby="ab-yerevan-title">
          <div className="ab-card" data-photo={ysmu ? "" : undefined}>
            <div className="ab-card-words">
              <h2 id="ab-yerevan-title">{c.yerevan.title}</h2>
              <p className="ab-text">{c.yerevan.text}</p>
              <ul className="ab-facts">
                {c.yerevan.facts.map(([value, label]) => (
                  <li key={label}>
                    <strong dir="ltr">{value}</strong>
                    {label}
                  </li>
                ))}
              </ul>
              <Link to="/universities" className="fp-uni-go">
                {c.yerevan.open}
                {arrow}
              </Link>
            </div>
            {ysmu && (
              <img
                src={ysmu.src}
                width={ysmu.width}
                height={ysmu.height}
                alt={
                  lang === "ar"
                    ? "جامعة يريفان الطبية الحكومية"
                    : "Yerevan State Medical University"
                }
                loading="lazy"
                style={{ objectPosition: ysmu.focus }}
              />
            )}
          </div>
        </section>

        <section className="ab-patient" aria-labelledby="ab-patient-title">
          <img
            src="/photos/yerevan-dusk.webp"
            width={1546}
            height={1261}
            alt={c.patient.photo}
            loading="lazy"
          />
          <div className="fp-wrap">
            <h2 id="ab-patient-title">{c.patient.title}</h2>
            <p className="ab-text">{c.patient.text}</p>
          </div>
        </section>
        <ul className="fp-wrap ab-points">
          {c.patient.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>

        <section className="fp-wrap ab-room" aria-labelledby="ab-voices-title">
          <div className="ab-voices-head">
            <h2 id="ab-voices-title">{c.voices.title}</h2>
            <p className="ab-text">{c.voices.text}</p>
          </div>
          <ul className="ab-voices">
            {c.voices.list.map((v) => (
              <li key={v.name}>
                <p>
                  <b>{v.name}</b>
                  <small>{v.years}</small>
                </p>
                <div>
                  <blockquote>{v.quote}</blockquote>
                  <small>{v.theme}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="fp-night fp-end" aria-labelledby="ab-end-title">
          <div className="fp-wrap">
            <h2 id="ab-end-title">{c.end.title}</h2>
            <Link to={start} className="fp-btn">
              {signedIn ? c.buttonUser : c.end.button}
              {arrow}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
