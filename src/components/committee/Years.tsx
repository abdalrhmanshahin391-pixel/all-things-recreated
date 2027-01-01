import type { CSSProperties, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { YearPhoto, yearLine } from "@/components/committee/parts";

/** The opening of the page of the years, the same on both sides. */
export function YearsHead({
  title,
  note,
  children,
}: {
  title: ReactNode;
  note?: string | null;
  children: ReactNode;
}) {
  return (
    <header className="cm-head cm-head-plain">
      <div>
        <h1>{title}</h1>
        <p>
          {note && <span className="cm-tag">{note}</span>}
          {children}
        </p>
      </div>
    </header>
  );
}

/** One year: its photograph, and under it its name and what is in it. */
export function YearFace({
  number,
  name,
  more,
}: {
  number: number;
  name: string;
  more?: string | null;
}) {
  return (
    <>
      <YearPhoto number={number} />
      <span className="cm-year-words">
        <b>
          <bdi>{name}</bdi>
        </b>
        <small>
          <span>{yearLine(number)}</span>
          {more && <span>{more}</span>}
        </small>
      </span>
    </>
  );
}

/** How many places the last card takes, so that the grid of the years always ends full. */
export const yearsSpan = (years: number) =>
  ({ "--end-2": 2 - (years % 2), "--end-4": 4 - (years % 4) }) as CSSProperties;

/** The last place after the years, for the plan that runs through all of them. */
export function StudyPlanCard() {
  return (
    <Link to="/committee/study-plan" className="cm-year">
      <span className="cm-photo">
        <img src="/photos/study-plan.webp" width={1120} height={800} alt="" loading="lazy" />
      </span>
      <span className="cm-year-words">
        <b>Study plan</b>
        <small>Every subject, semester and exam type</small>
      </span>
    </Link>
  );
}
