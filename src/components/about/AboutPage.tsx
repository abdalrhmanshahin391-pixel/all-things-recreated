import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { AquaGirl } from "@/components/aqua-girl/AquaGirl";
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
          <AquaGirl className="ab-girl" />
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
            src="/photos/hospital-corridor.webp"
            width={1800}
            height={1121}
            alt={c.patient.photo}
            loading="lazy"
          />
          <div className="fp-wrap">
            <h2 id="ab-patient-title">{c.patient.title}</h2>
            <p className="ab-text">{c.patient.text}</p>
          </div>
        </section>

        <section className="fp-wrap ab-ward" aria-labelledby="ab-ward-title">
          <h2 id="ab-ward-title">{c.ward.title}</h2>
          <ul>
            {c.ward.points.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="fp-wrap ab-end" aria-labelledby="ab-end-title">
          <div className="ab-end-card">
            <img
              src="/photos/writing-hands.webp"
              width={1339}
              height={1310}
              alt=""
              loading="lazy"
            />
            <div>
              <h2 id="ab-end-title">{c.end.title}</h2>
              <p>{c.end.text}</p>
              <Link to={start} className="fp-btn">
                {signedIn ? c.buttonUser : c.end.button}
                {arrow}
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
