import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AquaJuggle } from "@/components/aqua-girl/AquaJuggle";
import { COPY } from "@/components/home/front/copy";
import { universityYearsQuery, type University, type UniversityYear } from "@/lib/university-page";

const nameOf = (y: UniversityYear) => {
  const c = COPY.en.years;
  if (y.kind === "zero") return y.coursesYear === null ? y.label : c.zero;
  return y.kind === "all" ? c.every : (c.names[y.number] ?? y.label);
};

/**
 * The years of a university: the Aqua girl juggles them, a ball for each, and a button for each leads
 * to its courses, or to its resources when it has no course. The ball of the button under the pointer
 * stands out.
 */
export function PickYear({
  uni,
  courses,
  resources,
}: {
  uni: University;
  /** Whether this visitor may go to the courses, and to the resources (the admin's cards say). */
  courses: boolean;
  resources: boolean;
}) {
  const { data: all = [] } = useQuery(universityYearsQuery(uni.id));
  const [lit, setLit] = useState<number | null>(null);
  const toCourses = (y: UniversityYear) => courses && y.courses.length > 0;
  const years = all.filter((y) => toCourses(y) || (resources && y.resourcesYear !== null));
  if (years.length < 2) return null;
  const numbers = years.filter((y) => y.kind !== "all" && y.number < 10).map((y) => y.number);

  return (
    <section className="un-campus" aria-labelledby="un-campus-title">
      <div className="fp-wrap">
        <div className="un-campus-words">
          <h2 id="un-campus-title">Which year are you in?</h2>
          <p>{courses ? "Pick it and go to its courses." : "Pick it and go to its resources."}</p>
          <ul className="un-years">
            {years.map((y) => {
              const shine = y.kind === "all" ? null : y.number;
              const same = {
                className: "un-year",
                onMouseEnter: () => setLit(shine),
                onMouseLeave: () => setLit(null),
                onFocus: () => setLit(shine),
                onBlur: () => setLit(null),
                children: nameOf(y),
              };
              return (
                <li key={y.key}>
                  {toCourses(y) ? (
                    <Link to="/courses" hash={`year-${y.coursesYear}`} {...same} />
                  ) : (
                    <Link
                      to="/committee/$year"
                      params={{ year: String(y.resourcesYear) }}
                      search={{ sem: undefined, mod: undefined }}
                      {...same}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        {numbers.length > 1 && <AquaJuggle className="un-juggle" numbers={numbers} lit={lit} />}
      </div>
    </section>
  );
}
