import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Lock, type LucideIcon } from "lucide-react";
import { YEAR_PHOTOS } from "@/components/home/front/photos";
import { subjectPhoto } from "@/components/committee/subject-photos";
import { Bar } from "@/components/universities/parts";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { publicCourseImageUrl } from "@/lib/course-image";
import { iconOf } from "@/lib/committee-meta";
import type { CommitteeVersion } from "@/lib/committee-version";
import "@/components/home/front/front.css";
import "@/components/committee/committee.css";

/*
 * The committee's library: one step inside the university. A year is the photograph that was opened,
 * a semester is a row of its subjects, a subject is a tile with its sign. The AQUA summaries and the university's resources are two sides of the
 * same library: one paper, with the stains on it in other colours.
 */

/** `named` gives an element one name on two pages, so opening it grows it from one into the other. */
export const named = (name: string) =>
  ({ "--cm-name": `cm-${name.replace(/[^\w-]/g, "-")}` }) as CSSProperties;

/** `side` lays the page on the stained paper of the home page, in the colours of that side. */
export function CommitteeShell({
  side,
  children,
}: {
  side?: CommitteeVersion;
  children: ReactNode;
}) {
  return (
    <div className={`fp cm min-h-screen${side ? " fp-paper" : ""}`} data-side={side}>
      <Bar />
      <main className="cm-main">
        <div className="fp-wrap">{children}</div>
      </main>
    </div>
  );
}

/** The line over every page: the way back on one side, what the page offers on the other. */
export function Way({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <div className="cm-way">
      {children}
      {end}
    </div>
  );
}

/** Back to the university whose page was open last, or to all of them. */
export function BackToUniversity() {
  const [slug, setSlug] = useState<string | null>(null);
  useEffect(() => {
    try {
      setSlug(localStorage.getItem("ysmu:lastUniversitySlug"));
    } catch {
      /* no storage: the list of universities */
    }
  }, []);
  const inner = (
    <>
      <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
      {slug ? "Back to the university" : "All universities"}
    </>
  );
  return slug ? (
    <Link to="/u/$uniSlug" params={{ uniSlug: slug }} className="cm-back">
      {inner}
    </Link>
  ) : (
    <Link to="/universities" className="cm-back">
      {inner}
    </Link>
  );
}

/** The photograph a year has on the home page too; a year without one stays plain. */
export function YearPhoto({ number, first }: { number: number; first?: boolean }) {
  const photo = YEAR_PHOTOS[number === 0 ? "zero" : number];
  return (
    <span className="cm-photo cm-named" style={named(`year-${number}`)}>
      {photo && (
        <img
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt=""
          loading={first ? undefined : "lazy"}
        />
      )}
    </span>
  );
}

export const yearLine = (n: number) => (n === 0 ? "Preparation year" : `Year ${n}`);
export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const listed = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(", ");

/** The top of a year, a semester or a module: its year's photograph, its name, what is in it. */
export function YearTop({
  number,
  title,
  text,
  end,
}: {
  number: number;
  title: string;
  text: string;
  end?: ReactNode;
}) {
  return (
    <header className="cm-top">
      <YearPhoto number={number} first />
      <div className="cm-top-words">
        <h1>
          <bdi>{title}</bdi>
        </h1>
        <p>{text}</p>
      </div>
      {end}
    </header>
  );
}

/** What only the people who look after the library see, kept in one line apart from the page. */
export function Tools({ children }: { children: ReactNode }) {
  const { isAdmin, isCommitteeHead } = useCommitteeRole();
  return (
    <div className="cm-tools">
      <b>{isAdmin ? "Admin" : isCommitteeHead ? "Committee head" : "Committee member"}</b>
      {children}
    </div>
  );
}

/** A subject, as a tile with the picture an admin gave it, its course's photograph, or its sign. `light` is for the AQUA side: open, coming soon, or not said. */
export function BookFace({
  name,
  icon,
  light,
  id,
  year,
  image,
  children,
}: {
  name: string;
  icon: string;
  light?: boolean;
  id: string;
  year: number;
  /** The picture an admin set on this subject (image_url). */
  image?: string | null;
  children?: ReactNode;
}) {
  const Icon = iconOf(icon);
  const own = publicCourseImageUrl(image ?? null);
  const [lost, setLost] = useState<string | null>(null);
  const photo = own && own !== lost ? { src: own, focus: "50% 50%" } : subjectPhoto(name, year);
  return (
    <span
      className="cm-book cm-named"
      data-photo={photo ? "" : undefined}
      data-light={light === undefined ? undefined : light ? "on" : "off"}
      style={named(`book-${id}`)}
    >
      {photo && (
        <img
          src={photo.src}
          alt=""
          loading="lazy"
          style={{ objectPosition: photo.focus }}
          onError={() => setLost(own)}
        />
      )}
      <b>
        <bdi>{name}</bdi>
      </b>
      {children}
      {!photo && <Icon className="cm-book-icon" aria-hidden="true" />}
    </span>
  );
}

/** A semester or a module, with one mark for each of its subjects. */
export function ShelfFace({
  title,
  text,
  lights,
}: {
  title: string;
  text: string;
  /** One for each subject; on the AQUA side, whether it is open. */
  lights: (boolean | null)[];
}) {
  return (
    <>
      <span className="cm-spines" aria-hidden="true">
        {lights.slice(0, 18).map((on, i) => (
          <i key={i} data-light={on === null ? undefined : on ? "on" : "off"} />
        ))}
      </span>
      <span className="cm-part-words">
        <b>
          <bdi>{title}</bdi>
        </b>
        <small>{text}</small>
      </span>
    </>
  );
}

export function IconButton({
  icon: Icon,
  label,
  danger,
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  danger?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="cm-icon"
      data-danger={danger || undefined}
      {...rest}
    >
      <Icon size={17} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/** Said in the page's own place when there is nothing to show, or not yet. */
export function Note({
  title,
  text,
  closed,
  children,
}: {
  title: string;
  text?: string;
  closed?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="cm-note">
      {closed && <Lock size={24} strokeWidth={1.8} aria-hidden="true" />}
      <p className="cm-note-title">{title}</p>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

/** The page while its rows are on their way: the same places, empty. */
export function Waiting({ as, n }: { as: "cm-years" | "cm-shelf" | "cm-files"; n: number }) {
  return (
    <div className={`${as} cm-waiting`} aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}
