import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { GuideMarkdown } from "@/components/guides/GuideMarkdown";
import { Bar } from "@/components/universities/parts";
import {
  GUIDE_LANGS,
  GUIDE_LANG_LABEL,
  HUB_COPY,
  guidePath,
  type GuideLang,
  type LocalizedGuide,
} from "@/lib/guides";
import "@/components/home/front/front.css";
import "@/components/guides/guides.css";

/** The home page's paper, bar and type. */
function Page({ lang, children }: { lang: GuideLang; children: ReactNode }) {
  return (
    <div className="fp fp-paper gd min-h-screen" lang={lang}>
      <Bar />
      <main className="fp-wrap">{children}</main>
    </div>
  );
}

function LangSwitcher({ lang, slug }: { lang: GuideLang; slug?: string }) {
  return (
    <nav aria-label="Language" className="gd-langs">
      {GUIDE_LANGS.map((l) => (
        <Link
          key={l}
          to={guidePath(l, slug)}
          aria-current={l === lang ? "true" : undefined}
          hrefLang={l}
          lang={l}
        >
          {GUIDE_LANG_LABEL[l]}
        </Link>
      ))}
    </nav>
  );
}

const arrow = <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />;

export function GuidesHub({ lang, guides }: { lang: GuideLang; guides: LocalizedGuide[] }) {
  const copy = HUB_COPY[lang];
  return (
    <Page lang={lang}>
      <LangSwitcher lang={lang} />
      <h1>{copy.heading}</h1>
      <p className="gd-lead">{copy.intro}</p>
      {guides.length === 0 ? (
        <p className="gd-lead">{copy.empty}</p>
      ) : (
        <ul className="gd-list">
          {guides.map((g) => (
            <li key={g.id}>
              <div>
                <h2>{g.title}</h2>
                {g.summary ? <p>{g.summary}</p> : null}
              </div>
              <Link
                to={guidePath(lang, g.slug)}
                className="fp-btn"
                aria-label={`${copy.read}: ${g.title}`}
              >
                {copy.read}
                {arrow}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

export function GuideArticle({ lang, guide }: { lang: GuideLang; guide: LocalizedGuide | null }) {
  const copy = HUB_COPY[lang];
  if (!guide) {
    return (
      <Page lang={lang}>
        <h1>Not found</h1>
        <p className="gd-lead">{copy.empty}</p>
        <Link to={guidePath(lang)} className="fp-btn">
          {copy.heading}
        </Link>
      </Page>
    );
  }
  return (
    <Page lang={lang}>
      <div className="gd-read">
        <Link to={guidePath(lang)} className="gd-back">
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
          {copy.heading}
        </Link>
        <LangSwitcher lang={lang} slug={guide.slug} />
        <h1>{guide.title}</h1>
        {guide.summary ? <p className="gd-lead">{guide.summary}</p> : null}
        <article>
          <GuideMarkdown body={guide.body} />
        </article>
        {guide.courseId ? (
          <Link to="/courses/$courseId" params={{ courseId: guide.courseId }} className="fp-btn">
            {copy.read}
            {arrow}
          </Link>
        ) : null}
      </div>
    </Page>
  );
}
