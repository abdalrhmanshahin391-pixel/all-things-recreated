import { Link } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, Link2, Plus, Trash2 } from "lucide-react";
import { SUMMARIES as c } from "@/components/summary/copy";
import { Cover } from "@/components/summary/Cover";
import { LivePlate } from "@/components/summary/Plate";
import { plateFor } from "@/components/summary/plates";
import { DAY } from "@/components/summary/SummaryView";
import "@/components/home/front/front.css";
import "@/components/summary/summary.css";

export type SummaryRow = {
  id: string;
  title: string;
  subtitle: string | null;
  source_type: string;
  is_public: boolean;
  share_slug: string | null;
  created_at: string;
  author_name: string | null;
};

const createButton = (
  <Link to="/summaries/new" className="fp-btn">
    <Plus size={19} strokeWidth={2.6} aria-hidden="true" />
    {c.create}
  </Link>
);

/** The author's summaries, standing by their covers. `rows` is undefined while they are on their way. */
export function SummariesView({
  rows,
  failed,
  onShow,
  onCopy,
  onDelete,
}: {
  rows?: SummaryRow[];
  failed?: boolean;
  onShow: (row: SummaryRow) => void;
  onCopy: (row: SummaryRow) => void;
  onDelete: (row: SummaryRow) => void;
}) {
  return (
    <main className="fp-wrap sm-main">
      <div className="sm-top">
        <div>
          <h1>{c.title}</h1>
          <p>{c.text}</p>
        </div>
        {rows?.length !== 0 && createButton}
      </div>

      {failed ? (
        <p className="sm-note" role="alert">
          {c.failed}
        </p>
      ) : rows?.length === 0 ? (
        <section className="sm-first" aria-labelledby="sm-first">
          <LivePlate file="/plates/microscope.svg" alt="" />
          <div>
            <h2 id="sm-first">{c.empty.title}</h2>
            <p>{c.empty.text}</p>
            {createButton}
          </div>
        </section>
      ) : (
        <section aria-labelledby="sm-yours" aria-busy={!rows}>
          <div className="sm-list-head">
            <h2 id="sm-yours">{c.yours}</h2>
            {rows && <span>{c.count(rows.length)}</span>}
          </div>
          <ul className="sm-list">
            {!rows && [0, 1, 2, 3].map((i) => <li key={i} className="sm-wait" />)}
            {rows?.map((r) => (
              <li key={r.id}>
                <Link to="/summaries/$summaryId" params={{ summaryId: r.id }}>
                  <Cover
                    title={r.title}
                    subtitle={r.subtitle}
                    plate={plateFor(r.title, r.subtitle)}
                    heading="h3"
                    foot={
                      <>
                        {r.author_name && <span>{r.author_name}, </span>}
                        {new Date(r.created_at).toLocaleDateString("en-GB", DAY)}
                      </>
                    }
                  />
                </Link>
                <div className="sm-tools">
                  <button
                    type="button"
                    className="sm-see"
                    onClick={() => onShow(r)}
                    title={r.is_public ? c.makePrivate : c.makePublic}
                  >
                    {r.is_public ? (
                      <Eye size={19} aria-hidden="true" />
                    ) : (
                      <EyeOff size={19} aria-hidden="true" />
                    )}
                    {r.is_public ? c.public : c.private}
                  </button>
                  {r.is_public && r.share_slug && (
                    <button
                      type="button"
                      onClick={() => onCopy(r)}
                      title={c.copyLink}
                      aria-label={`${c.copyLink}: ${r.title}`}
                    >
                      <Link2 size={20} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="sm-remove"
                    onClick={() => onDelete(r)}
                    title={c.remove}
                    aria-label={`${c.remove}: ${r.title}`}
                  >
                    <Trash2 size={19} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

export function SummariesGuest() {
  return (
    <main className="fp-wrap sm-main">
      <div className="sm-first">
        <LivePlate file="/plates/microscope.svg" alt="" />
        <div>
          <h1>{c.guest.title}</h1>
          <p>{c.guest.text}</p>
          <Link to="/login" className="fp-btn">
            {c.guest.button}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </main>
  );
}
