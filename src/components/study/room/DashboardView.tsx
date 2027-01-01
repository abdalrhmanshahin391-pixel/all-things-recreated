import { Link } from "@tanstack/react-router";
import { CourseImage } from "@/components/common/CourseImage";
import { YEAR_PHOTOS } from "@/components/home/front/photos";
import { clock, num, ROOM } from "@/components/study/room/copy";
import { Arrow, Bar, sessionName, SessionList, type RoomLang } from "@/components/study/room/parts";
import { lastUsedFirst, type Figures } from "@/lib/study-room/progress";
import { tally, type StudySession } from "@/lib/study-room/session";

export type RoomCourse = {
  id: string;
  title: string;
  /** The cover set in the admin. */
  image: string | null;
  year: number | null;
  questions: number;
  done: number;
  /** Questions by their last answer: right and wrong. */
  right: number;
  wrong: number;
};

/** Courses shown to a student who has not started any. */
const FIRST = 6;

export function DashboardView({
  lang,
  name,
  now,
  sessions,
  courses,
  figures,
  onDeviceOnly,
  onRemoveSession,
}: {
  lang: RoomLang;
  name: string;
  now: number;
  sessions: StudySession[];
  courses: RoomCourse[];
  /** Null while the answers are being read: the places stay, without a number. */
  figures: Figures | null;
  onDeviceOnly: boolean;
  onRemoveSession: (id: string) => Promise<void>;
}) {
  const c = ROOM[lang];
  const open = sessions.find((s) => s.status === "open") ?? null;
  const started = lastUsedFirst(courses, sessions);
  const shown = started.length ? started : courses.slice(0, FIRST);
  const others = courses.length - shown.length;
  const wrong = courses.filter((x) => x.wrong > 0).sort((a, b) => b.wrong - a.wrong);
  const f = c.dash.figures;
  const line = !figures
    ? []
    : figures.percent === null
      ? [f.noAnswers]
      : [
          f.today(figures.today),
          ...(figures.days > 0 ? [f.days(figures.days)] : []),
          f.percent(figures.percent),
          f.questions(figures.questions),
        ];
  return (
    <>
      <h1>{c.hello(name)}</h1>
      <ul className="sr-line" aria-busy={figures ? undefined : true}>
        {line.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>

      <div className="sr-desk" data-two={wrong.length ? "" : undefined}>
        <Now lang={lang} session={open} fresh={sessions.length === 0} courses={courses} />
        {wrong.length > 0 && (
          <section className="sr-now" aria-labelledby="sr-wrong-title">
            <h2 id="sr-wrong-title">{c.dash.mistakes.title}</h2>
            <p>{c.dash.mistakes.text(wrong.reduce((n, x) => n + x.wrong, 0))}</p>
            <ul className="sr-wrong">
              {wrong.slice(0, 3).map((x) => (
                <li key={x.id}>
                  <Link
                    to="/courses/$courseId/new"
                    params={{ courseId: x.id }}
                    search={{ only: "wrong" }}
                  >
                    <bdi>{x.title}</bdi>
                    <b>{num(x.wrong)}</b>
                    <Arrow />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section className="sr-block" id="courses" aria-labelledby="sr-courses-title">
        <div className="sr-block-head">
          <h2 id="sr-courses-title">{c.dash.courses}</h2>
          {others > 0 ? (
            <Link to="/my/courses" className="sr-link">
              {c.dash.others(others)}
              <Arrow />
            </Link>
          ) : (
            <Link to="/courses" className="sr-link">
              {c.dash.all}
              <Arrow />
            </Link>
          )}
        </div>
        {courses.length === 0 ? (
          <p className="sr-empty">{c.dash.noCourses}</p>
        ) : (
          <ul className="sr-courses">
            {shown.map((x) => (
              <li key={x.id}>
                <Link to="/courses/$courseId" params={{ courseId: x.id }} className="sr-course">
                  <span className="sr-course-photo">
                    {x.image ? (
                      <CourseImage value={x.image} alt="" />
                    ) : (
                      // No cover yet: the picture of its year, as on the home page.
                      <img src={yearPhoto(x.year)} alt="" loading="lazy" />
                    )}
                  </span>
                  <span className="sr-course-body">
                    <b>
                      <bdi>{x.title}</bdi>
                    </b>
                    <span className="sr-stats">
                      <span>{c.dash.completed}</span>
                      <Bar value={x.done} of={x.questions} />
                      <b dir="ltr">{share(x.done, x.questions)}%</b>
                      {x.done > 0 && (
                        <>
                          <span>{c.dash.score}</span>
                          <span className="sr-score-bar">
                            <Bar value={x.right} of={x.done} />
                          </span>
                          <b dir="ltr">{Math.round((x.right / x.done) * 100)}%</b>
                        </>
                      )}
                    </span>
                    <small>{c.dash.done(num(x.done), num(x.questions))}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SessionList
        sessions={sessions}
        lang={lang}
        now={now}
        onDeviceOnly={onDeviceOnly}
        onRemove={onRemoveSession}
      />
    </>
  );
}

/** How much of a course is done: never 0% once it is started, nor 100% before its end. */
const share = (done: number, of: number) =>
  done > 0 && of > 0 ? Math.max(1, Math.floor((done / of) * 100)) : 0;

const yearPhoto = (year: number | null) => (YEAR_PHOTOS[year ?? "zero"] ?? YEAR_PHOTOS.zero)?.src;

/** The one thing to do next. */
function Now({
  lang,
  session,
  fresh,
  courses,
}: {
  lang: RoomLang;
  session: StudySession | null;
  fresh: boolean;
  courses: RoomCourse[];
}) {
  const c = ROOM[lang];
  if (!session) {
    const only = courses.length === 1 ? courses[0]! : null;
    return (
      <section className="sr-now">
        <h2>{fresh ? c.dash.firstTitle : c.dash.doneTitle}</h2>
        <p>{fresh ? c.dash.firstText : c.dash.doneText}</p>
        <div className="sr-now-go">
          {only ? (
            <Link to="/courses/$courseId/new" params={{ courseId: only.id }} className="sr-btn">
              {c.nav.newSession}
              <Arrow />
            </Link>
          ) : courses.length ? (
            <a href="#courses" className="sr-btn">
              {c.dash.choose}
              <Arrow />
            </a>
          ) : (
            <Link to="/courses" className="sr-btn">
              {c.dash.choose}
              <Arrow />
            </Link>
          )}
        </div>
      </section>
    );
  }
  const t = tally(session);
  const facts = [
    session.courseTitle,
    c.dash.answeredOf(t.answered, t.total),
    t.right > 0 ? c.dash.right(t.right) : null,
    session.secondsLeft !== null ? c.dash.timeLeft(clock(session.secondsLeft)) : null,
  ].filter(Boolean);
  return (
    <section className="sr-now">
      <h2>
        <bdi>{sessionName(session, c)}</bdi>
      </h2>
      <p>{facts.join(" · ")}</p>
      <Bar value={t.answered} of={t.total} />
      <div className="sr-now-go">
        <Link
          to="/courses/$courseId/session/$sessionId"
          params={{ courseId: session.courseId, sessionId: session.id }}
          className="sr-btn"
        >
          {c.dash.continue}
          <Arrow />
        </Link>
        <Link
          to="/courses/$courseId/new"
          params={{ courseId: session.courseId }}
          className="sr-link"
        >
          {c.dash.another}
        </Link>
      </div>
    </section>
  );
}
