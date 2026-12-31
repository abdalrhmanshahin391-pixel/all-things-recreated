import type { ReactNode } from "react";
import type { Plate } from "@/components/summary/plates";
import "@/components/home/front/front.css";
import "@/components/summary/summary.css";

/**
 * The front of a summary: its title and its drawing on a sheet of paper. The same sheet is a card in the
 * list, the first page of the summary itself, and the cover that changes while a new one is being made,
 * so every size in it is a share of its own width (cqi).
 */
export function Cover({
  title,
  subtitle,
  plate,
  foot,
  heading: Heading = "span",
  ghost,
  art,
}: {
  title: string;
  subtitle?: string | null;
  plate: Plate;
  foot?: ReactNode;
  heading?: "h1" | "h3" | "span";
  /** No title yet: the words stand in for one. */
  ghost?: boolean;
  /** In place of the still drawing. */
  art?: ReactNode;
}) {
  const long = title.length > 44 ? "long" : title.length > 22 ? "medium" : undefined;
  return (
    <span className="sm-cover">
      <span className="sm-cover-in">
        <Heading className="sm-cover-title" data-long={long} data-ghost={ghost || undefined}>
          {title}
        </Heading>
        {subtitle && <span className="sm-cover-sub">{subtitle}</span>}
        <span className="sm-cover-art">
          {art ?? <img src={plate.file} alt="" width={640} height={560} loading="lazy" />}
        </span>
        <span className="sm-cover-foot">{foot}</span>
      </span>
    </span>
  );
}
