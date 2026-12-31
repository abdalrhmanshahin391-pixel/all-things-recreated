import type { CSSProperties, ReactNode } from "react";
import { YearPhoto, yearLine } from "@/components/committee/parts";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";

/** The opening of the page of the years, the same by day and by night. */
export function YearsHead({
  title,
  note,
  children,
}: {
  title: string;
  note?: string | null;
  children: ReactNode;
}) {
  return (
    <header className="cm-head">
      <div>
        <h1>{title}</h1>
        <p>
          {note && <span className="cm-tag">{note}</span>}
          {children}
        </p>
      </div>
      <VersionSwitch variant="hero" />
    </header>
  );
}

/** One year: its photograph, with its name and what is in it at the foot. */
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
