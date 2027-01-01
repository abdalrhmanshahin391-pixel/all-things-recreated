import type { ReactNode } from "react";
import { BookFace } from "@/components/committee/parts";

/** The top of a subject: its photograph or its sign, and its name beside it. */
export function SubjectTop({
  id,
  name,
  year,
  image,
  icon,
  light,
  text,
  tag,
}: {
  id: string;
  name: string;
  year: number;
  image?: string | null;
  icon: string;
  light?: boolean;
  text: string;
  tag?: ReactNode;
}) {
  return (
    <header className="cm-subject">
      <div aria-hidden="true">
        <BookFace id={id} name={name} year={year} image={image} icon={icon} light={light} />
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
