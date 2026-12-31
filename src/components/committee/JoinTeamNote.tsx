import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

/** The invitation under the team: anyone may ask to join, wherever they study. */
export function JoinTeamNote() {
  return (
    <section className="cm-join" dir="ltr" aria-labelledby="cm-join-title">
      <h2 id="cm-join-title">Open to students everywhere.</h2>
      <p>
        Our staff team is not only for Jordanian students. If you have resources to share and you
        carry honesty and a real wish to help other students, you are welcome to join, wherever you
        study.
      </p>
      <Link to="/support" className="fp-btn">
        Contact us
        <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
      </Link>
    </section>
  );
}
