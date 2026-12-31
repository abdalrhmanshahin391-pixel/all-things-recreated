import { Link } from "@tanstack/react-router";
import { CourseImage } from "@/components/common/CourseImage";
import { OPENING_PHOTO, YEAR_PHOTOS } from "@/components/home/front/photos";
import { clock, num, ROOM } from "@/components/study/room/copy";
import {
  Arrow,
  Bar,
  Figure,
  sessionName,
  SessionList,
  type RoomLang,
} from "@/components/study/room/parts";
import type { Figures } from "@/lib/study-room/progress";
import { tally, type StudySession } from "@/lib/study-room/session";

export type RoomCourse = {
  id: string;
  title: string;
  /** The cover set in the admin. */
  image: string | null;
  year: number | null;
  questions: number;
  done: number;
};

export function DashboardView({
  lang,
  name,
  now,
  sessions,
  courses,
  figures,
  onDeviceOnly,
}: {
  lang: RoomLang;
  name: string;
  now: number;
  sessions: StudySession[];
  courses: RoomCourse[];
  /** Null while the answers are being read: the places stay, without a number. */
  figures: Figures | null;
  onDeviceOnly: boolean;
}) {
  const c = ROOM[lang];
  const open = sessions.find((s) => s.status === "open") ?? null;
  return (
    <>
      <h1>{c.hello(name)}</h1>
      <Now lang={lang} session={open} fresh={sessions.length === 0} courses={courses} />

      <dl className="sr-figures">
        <Figure label={c.dash.figures.questions} value={figures ? figures.questions : ""} />
        <Figure
          label={c.dash.figures.percent}
          value={!figures ? "" : figures.percent === null ? "0%" : `${figures.percent}%`}
          note={figures?.percent === null ? c.dash.figures.noAnswers : null}
        />
        <Figure label={c.dash.figures.today} value={figures ? figures.today : ""} />
        <Figure label={c.dash.figures.days} value={figures ? figures.days : ""} />
      </dl>

      <section className="sr-block" id="courses" aria-labelledby="sr-courses-title">
        <div className="sr-block-head">
          <h2 id="sr-courses-title">{c.dash.courses}</h2>
          <Link to="/courses" className="sr-link">
            {c.dash.all}
            <Arrow />
          </Link>
        </div>
        {courses.length === 0 ? (
          <p className="sr-empty">{c.dash.noCourses}</p>
        ) : (
          <ul className="sr-courses">
            {courses.map((x) => (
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
                    <Bar value={x.done} of={x.questions} />
                    <small>{c.dash.done(num(x.done), num(x.questions))}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SessionList sessions={sessions} lang={lang} now={now} onDeviceOnly={onDeviceOnly} />
    </>
  );
}

const yearPhoto = (year: number | null) => (YEAR_PHOTOS[year ?? "zero"] ?? YEAR_PHOTOS.zero)?.src;

/** The one thing to do next, on the city from the home page. */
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
  const photo = OPENING_PHOTO && (
    <img
      src={OPENING_PHOTO.src}
      srcSet={OPENING_PHOTO.srcSet}
      sizes="(min-width: 1024px) 1010px, 100vw"
      alt=""
      fetchPriority="high"
    />
  );
  if (!session) {
    const only = courses.length === 1 ? courses[0]! : null;
    return (
      <section className="sr-now">
        {photo}
        <div>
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
      {photo}
      <div>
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
      </div>
    </section>
  );
}
