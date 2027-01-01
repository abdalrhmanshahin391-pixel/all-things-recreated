import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Plus } from "lucide-react";
import { CourseImage } from "@/components/common/CourseImage";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";
import { YEAR_PHOTOS } from "@/components/home/front/photos";
import { Years } from "@/components/home/front/Years";
import { ago, count, MY_COPY, num, word } from "@/components/my-courses/copy";
import { prefetchCoursePage } from "@/lib/course-page";
import {
  myCoursesDetailQuery,
  myCoursesQuery,
  type CourseDetail,
  type MyCourse,
  type MyYear,
} from "@/lib/my-courses";
import "@/components/home/front/front.css";
import "@/components/my-courses/my-courses.css";

/** Below this many courses the drawing over the list would say no more than the list itself. */
const DRAW_FROM = 3;

/**
 * My Courses, in the design of the home page. Each course is drawn as a banded strip, like a
 * chromosome: a band for each topic, as long as its share of the questions, filled as the student
 * answers. Only what the site knows is shown; before the first answer nothing is said about progress.
 */
export function MyCourses({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { lang } = useLang();
  const c = MY_COPY[lang];
  const list = useQuery(myCoursesQuery(userId, isAdmin));
  const years = list.data ?? [];
  const all = years.flatMap((y) => y.courses);
  const detail = useQuery(
    myCoursesDetailQuery(
      userId,
      all.map((x) => x.id),
    ),
  ).data;
  const last = all
    .filter((x) => detail?.courses[x.id]?.last)
    .sort((a, b) => detail!.courses[b.id]!.last!.localeCompare(detail!.courses[a.id]!.last!))[0];

  if (list.isPending || list.isError || all.length === 0) {
    const words = list.isError ? c.error : list.isPending ? null : c.empty;
    return (
      <div className="fp mc min-h-screen">
        <SiteHeader />
        <main>
          <header className="mc-top" aria-busy={list.isPending || undefined}>
            <div className="fp-wrap">
              <h1>{words?.title ?? c.title}</h1>
              <p>{words?.text ?? `${c.loading}…`}</p>
              {list.isError && (
                <button type="button" className="fp-btn" onClick={() => void list.refetch()}>
                  {c.error.again}
                </button>
              )}
            </div>
          </header>
          {/* Nothing here yet: the home page's cards, one for each year, to choose from. */}
          {list.isSuccess && <Years />}
        </main>
      </div>
    );
  }

  const known = all.map((x) => detail?.courses[x.id]).filter((d) => d !== undefined);
  const topics = known.reduce((sum, d) => sum + d.topics, 0);
  const answered = known.reduce((sum, d) => sum + d.answered, 0);
  const questions = all.reduce((sum, x) => sum + x.questions, 0);
  const drawn = all.length >= DRAW_FROM && topics > 0;

  return (
    <div className="fp mc min-h-screen">
      <SiteHeader />
      <main>
        <header className="mc-top" data-drawn={drawn || undefined}>
          <div className="fp-wrap">
            <div className="mc-top-words">
              <h1>{c.title}</h1>
              <p>{drawn ? c.text : topics > 0 ? c.textFew : c.textPlain}</p>
              <ul className="mc-facts">
                <Fact value={all.length} label={word(lang, "course", all.length)} />
                {topics > 0 && <Fact value={topics} label={word(lang, "topic", topics)} />}
                <Fact value={questions} label={word(lang, "question", questions)} />
                {answered > 0 && <Fact value={answered} label={c.answered} blue />}
              </ul>
              {last && (
                <p className="mc-last">
                  {c.lastIn}{" "}
                  <Link to="/courses/$courseId" params={{ courseId: last.id }}>
                    <bdi>{last.title}</bdi>
                    <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
                  </Link>
                </p>
              )}
            </div>
            {drawn && <Shelf years={years} detail={detail!.courses} />}
          </div>
        </header>

        <div className="fp-wrap mc-years">
          {years.map((y) => (
            <YearSection key={y.year} item={y} detail={detail?.courses} isAdmin={isAdmin} />
          ))}
          <p className="mc-more">
            {c.more.title}
            <Link to="/courses" className="fp-years-all">
              {c.more.link}
              <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function Fact({ value, label, blue }: { value: number; label: string; blue?: boolean }) {
  return (
    <li data-blue={blue || undefined}>
      <strong dir="ltr">{num(value)}</strong>
      <span>{label}</span>
    </li>
  );
}

function useYearName() {
  const { lang } = useLang();
  const c = COPY[lang].years;
  return (y: MyYear) =>
    y.kind === "zero" ? c.zero : y.kind === "all" ? c.every : (c.names[y.year] ?? y.label);
}

/** All the courses side by side, as tall as their questions. It is also the way to jump down the page. */
function Shelf({ years, detail }: { years: MyYear[]; detail: Details }) {
  const { lang } = useLang();
  const name = useYearName();
  const drawn = years
    .map((y) => ({ ...y, courses: y.courses.filter((x) => x.questions > 0) }))
    .filter((y) => y.courses.length > 0);
  const most = Math.max(...drawn.flatMap((y) => y.courses.map((x) => x.questions)));
  const total = drawn.reduce((sum, y) => sum + y.courses.length, 0);
  return (
    <nav
      className="mc-shelf"
      aria-label={MY_COPY[lang].figure}
      style={{ "--all": total } as CSSProperties}
    >
      {drawn.map((y) => (
        <div key={y.year} style={{ "--n": y.courses.length } as CSSProperties}>
          <span className="mc-shelf-row">
            {y.courses.map((x) => (
              <a
                key={x.id}
                href={`#course-${x.id}`}
                title={x.title}
                aria-label={x.title}
                style={{ height: `${Math.max(12, Math.round((x.questions / most) * 100))}%` }}
              >
                <Bands detail={detail[x.id]} />
              </a>
            ))}
          </span>
          {drawn.length > 1 && (
            <a href={`#year-${y.year}`} className="mc-shelf-year" aria-label={name(y)}>
              {y.kind === "year" ? y.year : y.kind === "zero" ? "0" : "∞"}
            </a>
          )}
        </div>
      ))}
    </nav>
  );
}

type Details = Record<string, CourseDetail | undefined>;

/** One course as its topics. Sections are arms with a waist between them, as in a chromosome. */
function Bands({ detail }: { detail?: CourseDetail }) {
  let i = 0;
  return (
    <span className="mc-bands" aria-hidden="true">
      {detail?.parts.map((part) => (
        <span
          key={part.id}
          style={{ flexGrow: part.topics.reduce((sum, t) => sum + t.questions, 0) }}
        >
          {part.topics.map((t) => (
            <i key={t.id} data-tone={i++ % 3} style={{ flexGrow: t.questions }}>
              {t.answered > 0 && (
                <b style={{ "--done": Math.min(1, t.answered / t.questions) } as CSSProperties} />
              )}
            </i>
          ))}
        </span>
      ))}
    </span>
  );
}

/** The course as one bar: right, wrong and not solved yet. */
function Marks({ right, answered, of }: { right: number; answered: number; of: number }) {
  const { lang } = useLang();
  const wrong = answered - right;
  const words = MY_COPY[lang].marks(right, wrong, Math.max(0, of - answered));
  return (
    <span className="mc-marks" role="img" aria-label={words} title={words}>
      {right > 0 && <i data-mark="right" style={{ flexGrow: right }} />}
      {wrong > 0 && <i data-mark="wrong" style={{ flexGrow: wrong }} />}
      {of > answered && <i style={{ flexGrow: of - answered }} />}
    </span>
  );
}

function YearSection({
  item,
  detail,
  isAdmin,
}: {
  item: MyYear;
  detail?: Details;
  isAdmin: boolean;
}) {
  const { lang } = useLang();
  const name = useYearName()(item);
  const photo = YEAR_PHOTOS[item.kind === "year" ? item.year : item.kind];
  const questions = item.courses.reduce((sum, x) => sum + x.questions, 0);
  const answered = item.courses.reduce((sum, x) => sum + (detail?.[x.id]?.answered ?? 0), 0);
  const id = `year-${item.year}`;
  return (
    <section className="mc-year" id={id} aria-labelledby={`${id}-name`}>
      <div className="mc-year-side">
        <div className="mc-year-card">
          <div className="fp-uni-photo">
            {photo && (
              <img
                src={photo.src}
                width={photo.width}
                height={photo.height}
                alt=""
                loading="lazy"
              />
            )}
            <h2 id={`${id}-name`} dir="auto">
              {name}
            </h2>
          </div>
          <p>
            <span>{count(lang, "course", item.courses.length)}</span>
            {questions > 0 && <span>{count(lang, "question", questions)}</span>}
            {answered > 0 && (
              <span className="mc-blue">{MY_COPY[lang].ofQuestions(answered, questions)}</span>
            )}
          </p>
        </div>
      </div>
      <ul className="mc-list">
        {item.courses.map((x) => (
          <li key={x.id} id={`course-${x.id}`}>
            <CourseRow
              course={x}
              detail={detail?.[x.id]}
              yearPhoto={photo?.src}
              closed={x.comingSoon && !isAdmin}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CourseRow({
  course,
  detail,
  yearPhoto,
  closed,
}: {
  course: MyCourse;
  detail?: CourseDetail;
  yearPhoto?: string;
  closed: boolean;
}) {
  const { lang } = useLang();
  const c = MY_COPY[lang];
  const queryClient = useQueryClient();
  const started = !!detail && detail.answered > 0;
  const facts = [
    course.semester && COPY[lang].years.semester[course.semester],
    course.questions > 0 && count(lang, "question", course.questions),
    detail && detail.topics > 0 && count(lang, "topic", detail.topics),
  ].filter(Boolean);
  const title = <bdi>{course.title}</bdi>;
  const load = () => prefetchCoursePage(queryClient, course.id);
  return (
    <article className="mc-course">
      <div className="mc-course-main">
        <span className="mc-course-photo">
          {/* A course with no picture of its own borrows its year's. */}
          {course.image ? (
            <CourseImage value={course.image} alt="" />
          ) : (
            yearPhoto && <img src={yearPhoto} alt="" loading="lazy" />
          )}
        </span>
        <div className="mc-course-body">
          <h3>
            {closed ? (
              title
            ) : (
              <Link
                to="/courses/$courseId"
                params={{ courseId: course.id }}
                onPointerEnter={load}
                onTouchStart={load}
              >
                {title}
              </Link>
            )}
          </h3>
          <p className="mc-course-facts">
            {facts.map((f, i) => (
              <span key={i}>{f}</span>
            ))}
          </p>
          {detail && course.questions > 0 && (
            <Marks right={detail.right} answered={detail.answered} of={course.questions} />
          )}
          {detail && (started || detail.saved > 0) && (
            <p className="mc-course-done">
              {started && <b>{c.ofQuestions(detail.answered, course.questions)}</b>}
              {started && (
                <span>{c.right(Math.round((detail.right / detail.answered) * 100))}</span>
              )}
              {detail.saved > 0 && <span>{c.saved(detail.saved)}</span>}
              {detail.last && (
                <span className="mc-when">
                  {c.studied}: {ago(lang, detail.last)}
                </span>
              )}
            </p>
          )}
          {course.comingSoon ? (
            <span className="mc-soon">{c.soon}</span>
          ) : (
            <span className="mc-go" aria-hidden="true">
              {started ? c.go : c.start}
              <ArrowRight size={19} strokeWidth={2.4} />
            </span>
          )}
        </div>
      </div>
      {detail && detail.topics > 0 && (
        <details className="mc-topics">
          <summary>
            {c.inside}
            <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
          </summary>
          <ul>
            {detail.parts
              .flatMap((p) => p.topics)
              .map((t) => (
                <li key={t.id}>
                  <bdi>{t.name}</bdi>
                  <span dir="ltr" data-started={t.answered > 0 || undefined}>
                    {t.answered > 0 && `${num(t.answered)} / `}
                    {num(t.questions)}
                  </span>
                </li>
              ))}
          </ul>
        </details>
      )}
    </article>
  );
}
