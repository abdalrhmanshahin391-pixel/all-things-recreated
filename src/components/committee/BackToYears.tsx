import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

/**
 * Back to the list of years, one level up from the year page. `keep` tells the committee home not to reset the version,
 * so a student who is in the AQUA version stays in it and one in the University version stays there.
 */
export function BackToYears() {
  return (
    <Link to="/committee" search={{ keep: true }} viewTransition className="cm-back">
      <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
      All years
    </Link>
  );
}
