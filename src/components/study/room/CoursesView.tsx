import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { CourseImage } from "@/components/common/CourseImage";
import { YEAR_PHOTOS } from "@/components/home/front/photos";
import type { CatalogueCourse, CatalogueYear } from "@/components/study/room/catalogue";
import { num, ROOM } from "@/components/study/room/copy";
import { COURSES as c } from "@/components/study/room/menu-copy";
import { Arrow, Bar } from "@/components/study/room/parts";
import { prefetchCoursePage } from "@/lib/course-page";
import "@/components/study/room/courses.css";

/**
 * Every course, year by year. The years are the slides of a histology box: a specimen under its
 * glass and a label at the end. Going down the page the specimens slide away and the labels stay at
 * the top, so any year is one tap from any other.
 */
export function CoursesView({
  title,
  text,
  years,
  mine,
  isAdmin,
  firstSearch = "",
  recall,
}: {
  title: string;
  text: string;
  years: CatalogueYear[];
  /** The student's own courses, by id, with how many questions they answered in each. */
  mine: Map<string, { done: number }>;
  isAdmin: boolean;
  firstSearch?: string;
  recall?: ReactNode;
}) {
  const [search, setSearch] = useState(firstSearch);
  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      years.map((y) => ({
        ...y,
        courses: q ? y.courses.filter((x) => x.title.toLowerCase().includes(q)) : y.courses,
      })),
    [years, q],
  );
  const found = shown.filter((y) => y.courses.length > 0);
  const last = found.length > 1 ? found[found.length - 1] : undefined;
  const draw = (y: CatalogueYear) => <Year key={y.year} item={y} mine={mine} isAdmin={isAdmin} />;

  return (
    <>
      <div className="sr-head cs-head">
        <div>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
        <label className="sr-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={c.search}
            aria-label={c.search}
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label={c.clear}>
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      {years.length > 1 && <Slides years={shown} />}

      {found.length === 0 ? (
        <div className="cs-none" role="status">
          <p>{c.none(search.trim())}</p>
          <button type="button" className="sr-link" onClick={() => setSearch("")}>
            {c.clear}
          </button>
        </div>
      ) : (
        found.filter((y) => y !== last).map(draw)
      )}
      {/* On a tall screen the last year needs room under it, or its label could not bring it up. */}
      <div className={last && "cs-last"}>
        {last && draw(last)}
        {recall}
      </div>
    </>
  );
}

/** The picture of a year. What belongs to every year has the city they all live in. */
const CITY = { src: "/photos/yerevan-dusk.webp", width: 1546, height: 1261 };
const photoOf = (y: { kind: string; year: number }) =>
  YEAR_PHOTOS[y.kind === "year" ? y.year : y.kind] ?? (y.kind === "all" ? CITY : YEAR_PHOTOS.zero);
/** A label has room for two short words. */
const shortName = (y: CatalogueYear) =>
  y.kind === "zero" ? c.zero : y.kind === "all" ? c.every : y.name;

/** Which year is being read: the last one whose heading has passed under the labels. */
function useYearInView(years: CatalogueYear[]) {
  const [year, setYear] = useState<number | null>(null);
  const ids = years.filter((y) => y.courses.length > 0).map((y) => y.year);
  const key = ids.join(",");
  useEffect(() => {
    let waiting = 0;
    const look = () => {
      waiting = 0;
      let now: number | null = null;
      for (const id of key.split(",").filter(Boolean)) {
        const top = document.getElementById(`year-${id}`)?.getBoundingClientRect().top;
        if (top !== undefined && top < 160) now = Number(id);
      }
      setYear(now);
    };
    const soon = () => {
      waiting ||= requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(waiting);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, [key]);
  return year;
}

function Slides({ years }: { years: CatalogueYear[] }) {
  const now = useYearInView(years);
  const row = useRef<HTMLUListElement>(null);
  // On a phone the row is wider than the screen: the label of the year being read comes into view.
  useEffect(() => {
    const box = row.current;
    const label = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !label) return;
    box.scrollTo({ left: label.offsetLeft - (box.clientWidth - label.offsetWidth) / 2 });
  }, [now]);
  return (
    <nav className="cs-tray" aria-label={c.slides}>
      <ul ref={row} style={{ "--n": years.length } as CSSProperties}>
        {years.map((y) => {
          const photo = photoOf(y);
          const inside = (
            <>
              <span className="cs-glass" data-kind={y.kind}>
                {photo && <img src={photo.src} width={photo.width} height={photo.height} alt="" />}
              </span>
              <span className="cs-label">
                <b>{shortName(y)}</b>
                <small>{c.courses(y.courses.length)}</small>
              </span>
            </>
          );
          return (
            <li key={y.year}>
              {y.courses.length > 0 ? (
                <a
                  href={`#year-${y.year}`}
                  className="cs-slide"
                  aria-current={y.year === now ? "true" : undefined}
                >
                  {inside}
                </a>
              ) : (
                <span className="cs-slide" data-off="">
                  {inside}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Year({
  item,
  mine,
  isAdmin,
}: {
  item: CatalogueYear;
  mine: Map<string, { done: number }>;
  isAdmin: boolean;
}) {
  const [semester, setSemester] = useState<1 | 2 | null>(null);
  const id = `year-${item.year}`;
  const has = ([1, 2] as const).filter((s) => item.courses.some((x) => x.semester === s));
  const courses = semester ? item.courses.filter((x) => x.semester === semester) : item.courses;
  const questions = item.courses.reduce((n, x) => n + x.questions, 0);
  return (
    <section className="cs-year" id={id} aria-labelledby={`${id}-name`}>
      <div className="cs-year-head">
        <div>
          <h2 id={`${id}-name`}>
            <bdi>{item.name}</bdi>
          </h2>
          <p>
            {c.courses(item.courses.length)}
            {questions > 0 && `, ${c.questions(questions)}`}
          </p>
        </div>
        {item.kind === "year" && has.length > 0 && (
          <div className="sr-tabs" role="group" aria-label={c.bySemester}>
            {[null, ...has].map((s) => (
              <button
                key={s ?? "all"}
                type="button"
                aria-pressed={semester === s}
                onClick={() => setSemester(s)}
              >
                {s ? c.semester[s] : c.all}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="cs-grid">
        {courses.map((x) => (
          <li key={x.id}>
            <Card course={x} photo={photoOf(item)?.src} mine={mine.get(x.id)} isAdmin={isAdmin} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Card({
  course: x,
  photo,
  mine,
  isAdmin,
}: {
  course: CatalogueCourse;
  /** The picture of its year, for a course with no cover of its own. */
  photo?: string;
  mine?: { done: number };
  isAdmin: boolean;
}) {
  const client = useQueryClient();
  const closed = x.soon && !isAdmin;
  const tag = x.soon
    ? { label: closed ? c.soon : c.soonAdmin, color: null }
    : x.badge && { label: x.badge.label, color: x.badge.color };
  const inside = (
    <>
      <span className="cs-photo">
        {x.image ? (
          <CourseImage value={x.image} alt="" />
        ) : (
          photo && <img src={photo} alt="" loading="lazy" />
        )}
        {tag && (
          <span className="cs-tag">
            {tag.color && <i style={{ background: tag.color }} />}
            {tag.label}
          </span>
        )}
      </span>
      <span className="cs-body">
        <b>
          <bdi>{x.title}</bdi>
        </b>
        <small>
          {x.questions > 0 && <strong>{c.questions(x.questions)}</strong>}
          {x.questions > 0 && x.topics > 0 && ", "}
          {x.topics > 0 && c.topics(x.topics)}
        </small>
        {x.semester && <small>{c.semester[x.semester]}</small>}
        {!closed && (
          <span className="cs-foot">
            {mine && mine.done > 0 && (
              <span className="cs-done">
                <Bar value={mine.done} of={x.questions} />
                <small>
                  {ROOM.en.dash.done(num(Math.min(mine.done, x.questions)), num(x.questions))}
                </small>
              </span>
            )}
            <span className="cs-go">
              {mine ? (
                mine.done > 0 ? (
                  c.go
                ) : (
                  c.start
                )
              ) : x.price ? (
                <>
                  {c.unlock}
                  <em>
                    {x.was && <s>{x.was}</s>} {x.price}
                    {x.offerEnds && ` ${c.until(day(x.offerEnds))}`}
                  </em>
                </>
              ) : (
                <>
                  {c.open}
                  <em>
                    {x.was && <s>{x.was}</s>} {c.free}
                    {x.offerEnds && ` ${c.until(day(x.offerEnds))}`}
                  </em>
                </>
              )}
              <Arrow />
            </span>
          </span>
        )}
      </span>
    </>
  );
  if (closed) {
    return (
      <div className="cs-card" data-closed="">
        {inside}
      </div>
    );
  }
  const load = () => prefetchCoursePage(client, x.id);
  return (
    <Link
      to="/courses/$courseId"
      params={{ courseId: x.id }}
      className="cs-card"
      onPointerEnter={load}
      onTouchStart={load}
    >
      {inside}
    </Link>
  );
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** The places of the page while the courses are read. */
export function CoursesBlank() {
  return (
    <div aria-hidden="true" className="cs-blank">
      <div />
      <div />
      <ul className="cs-grid">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <li key={i} />
        ))}
      </ul>
    </div>
  );
}
