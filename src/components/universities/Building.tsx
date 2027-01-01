import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { AquaGirl } from "@/components/aqua-girl/AquaGirl";
import { COPY } from "@/components/home/front/copy";
import { useAuth } from "@/hooks/useAuth";
import { universityYearsQuery, type University, type UniversityYear } from "@/lib/university-page";

/** Windows on a floor when no year has more courses than this. */
const WINDOWS = 7;
const LAST_FLOOR = "aqb.universityFloor";

const nameOf = (y: UniversityYear) => {
  const c = COPY.en.years;
  if (y.kind === "zero") return y.coursesYear === null ? y.label : c.zero;
  return y.kind === "all" ? c.every : (c.names[y.number] ?? y.label);
};
const count = (n: number, one: string) =>
  `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

/**
 * The university drawn as a building: a floor for each year and a lit window for each course that is
 * open. A floor shows what is on it and leads there, to its courses and to its resources, so the two
 * halves of the site meet in one place. The Aqua girl stands on the roof.
 */
export function Building({
  uni,
  courses,
  resources,
}: {
  uni: University;
  /** Whether this visitor may go to the courses, and to the resources (the admin's cards say). */
  courses: boolean;
  resources: boolean;
}) {
  const { user } = useAuth();
  const { data: all = [] } = useQuery(universityYearsQuery(uni.id));
  const [picked, setPicked] = useState<string | null>(null);
  // a student studies one year for a year, so the page opens on the floor they chose last
  useEffect(() => {
    try {
      setPicked(localStorage.getItem(LAST_FLOOR));
    } catch {
      /* no storage: the lowest floor */
    }
  }, []);
  const pick = (key: string) => {
    setPicked(key);
    try {
      localStorage.setItem(LAST_FLOOR, key);
    } catch {
      /* the choice lasts as long as the page */
    }
  };
  const years = all.filter(
    (y) => (courses && y.courses.length > 0) || (resources && y.resourcesYear !== null),
  );
  if (years.length < 2) return null;
  const year = years.find((y) => y.key === picked) ?? years[0]!;
  const windows = Math.max(WINDOWS, ...years.map((y) => y.courses.length));
  const open = year.courses.filter((c) => c.open);
  const inside = [
    courses && open.length > 0 && count(open.length, "course"),
    courses && !!year.questions && count(year.questions, "question"),
  ].filter(Boolean);

  return (
    <section className="un-campus" aria-labelledby="un-campus-title">
      <div className="fp-wrap">
        <div className="un-campus-words">
          <h2 id="un-campus-title">Every year has its floor.</h2>
          <p>
            {courses
              ? "Each lit window is a course you can open now. Pick your floor and go in."
              : "Pick your floor and go in."}
          </p>
        </div>

        <div className="un-house">
          <AquaGirl className="un-house-girl" />
          <span className="un-roof" aria-hidden="true">
            <b>{uni.short_name || uni.name}</b>
          </span>
          <div
            className="un-floors"
            role="group"
            aria-labelledby="un-campus-title"
            style={{ "--windows": windows } as CSSProperties}
          >
            {[...years].reverse().map((y) => (
              <button
                key={y.key}
                type="button"
                className="un-floor"
                aria-pressed={y === year}
                aria-controls="un-floor"
                aria-label={nameOf(y)}
                onClick={() => pick(y.key)}
              >
                <b>{y.kind === "all" ? "All" : y.number}</b>
                <span className="un-windows">
                  {light(windows, courses ? y.courses.filter((c) => c.open).length : 0).map(
                    (on, i) => (
                      <i key={i} data-on={on || undefined} />
                    ),
                  )}
                </span>
              </button>
            ))}
          </div>
          <span className="un-steps" aria-hidden="true" />
        </div>

        <div className="un-inside" id="un-floor" aria-live="polite">
          <h3>{nameOf(year)}</h3>
          <p>
            {inside.length > 0
              ? inside.join(", ")
              : courses && year.courses.length > 0
                ? `${count(year.courses.length, "course")} coming soon`
                : ""}
          </p>
          {courses && year.courses.length > 0 && (
            <ul>
              {year.courses.map((c) => (
                <li key={c.id}>
                  {c.open ? (
                    <Link to="/courses/$courseId" params={{ courseId: c.id }}>
                      <bdi>{c.title}</bdi>
                      <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
                    </Link>
                  ) : (
                    <span>
                      <bdi>{c.title}</bdi>
                      <small>Soon</small>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="un-inside-go">
            {courses && open.length > 0 && (
              <Link to="/courses" hash={`year-${year.coursesYear}`} className="fp-btn">
                Open its courses
              </Link>
            )}
            {resources &&
              year.resourcesYear !== null &&
              // the resources ask a visitor to sign in on their first page
              (user ? (
                <Link
                  to="/committee/$year"
                  params={{ year: String(year.resourcesYear) }}
                  search={{ sem: undefined, mod: undefined }}
                  className="fp-btn un-btn-line"
                >
                  Its resources
                </Link>
              ) : (
                <Link to="/committee" className="fp-btn un-btn-line">
                  Its resources
                </Link>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Which windows of a floor are lit: as many as asked, from the middle outwards. */
function light(windows: number, lit: number) {
  const middle = (windows - 1) / 2;
  const order = Array.from({ length: windows }, (_, i) => i).sort(
    (a, b) => Math.abs(a - middle) - Math.abs(b - middle) || a - b,
  );
  const on = new Set(order.slice(0, lit));
  return Array.from({ length: windows }, (_, i) => on.has(i));
}
