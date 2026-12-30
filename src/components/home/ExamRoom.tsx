import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useRise } from "@/components/home/use-rise";
import anatomyImg from "@/assets/academy-anatomy.jpg";
import labImg from "@/assets/academy-lab.jpg";
import studyImg from "@/assets/academy-study.jpg";

const CARDS = [
  {
    img: studyImg,
    title: "Question Bank",
    note: "Exam-style MCQs with explanations",
    to: "/courses" as const,
  },
  {
    img: labImg,
    title: "Lecture Notes",
    note: "Summaries you can actually revise from",
    to: "/committee" as const,
  },
  {
    img: anatomyImg,
    title: "Past Papers",
    note: "Real papers, organised by year",
    to: "/committee" as const,
  },
];

/** The black room: what one cohort needs before an exam, as three coloured pictures. */
export function ExamRoom() {
  const { ref, state } = useRise<HTMLDivElement>();
  return (
    <section className="aq-room" dir="ltr" lang="en">
      <div ref={ref} data-rise={state} className="aq-room-card">
        <div className="aq-head">
          <h2 className="aq-h2 aq-h2-room aq-rise">Prepare for your exams with confidence</h2>
          <p className="aq-lead aq-rise">
            Everything one cohort needs in a single place: practice questions written to match your
            curriculum, lecture material collected by your committee, and past papers you can revise
            from the night before.
          </p>
        </div>
        <ul className="aq-shelf">
          {CARDS.map((c) => (
            <li key={c.title} className="aq-rise">
              <Link to={c.to}>
                <img src={c.img} alt="" width={800} height={600} loading="lazy" />
                <span>
                  <b>{c.title}</b>
                  <small>{c.note}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="aq-action">
          <Link to="/courses" className="aq-btn aq-btn-white">
            Explore courses <ArrowRight size={18} strokeWidth={2.4} />
          </Link>
        </div>
      </div>
    </section>
  );
}
