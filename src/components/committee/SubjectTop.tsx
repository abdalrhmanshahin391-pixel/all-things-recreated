import type { ReactNode } from "react";
import { BookFace } from "@/components/committee/parts";

/** The top of a subject: the book that was taken off the shelf, and its name beside it. */
export function SubjectTop({
  id,
  name,
  icon,
  cloth,
  light,
  text,
  tag,
}: {
  id: string;
  name: string;
  icon: string;
  cloth?: number | null;
  light?: boolean;
  text: string;
  tag?: ReactNode;
}) {
  return (
    <header className="cm-subject">
      <div aria-hidden="true">
        <BookFace id={id} name={name} icon={icon} cloth={cloth ?? 0} light={light} />
      </div>
      <div>
        <h1>
          <bdi>{name}</bdi>
        </h1>
        <p>{text}</p>
        {tag}
      </div>
    </header>
  );
}
