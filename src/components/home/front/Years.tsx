import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY, yearName } from "@/components/home/front/copy";
import { YEAR_PHOTOS } from "@/components/home/front/photos";
import { useCourseYears, type CourseYear } from "@/hooks/useCourseYears";

/**
 * The question courses, a card for each year, read from the site itself: a course added in the admin
 * shows here without a change. A row to swipe on a phone, four to a line on a computer. The home page
 * leaves out the totals under them, because it gives them further down.
 */
export function Years({ totals = true }: { totals?: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang].years;
  const years = useCourseYears();
  const total = years.reduce((sum, y) => sum + (y.open ? y.courses.length : 0), 0);
  return (
    <section className="fp-sec" aria-labelledby="fp-years-title">
      <div className="fp-wrap">
        <div className="fp-years-head">
          <h2 id="fp-years-title">
            {c.title[0]}
            <br />
            {c.title[1]}
          </h2>
          <Link to="/courses" className="fp-years-all">
            {c.all}
            <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
        {years.length > 0 && (
          <ul className="fp-years">
            {years.map((y) => (
              <li key={y.year}>
                <Card item={y} />
              </li>
            ))}
            {/* Closes the last line of cards. */}
            <li className="fp-years-last">
              <Link to="/courses">
                <strong dir="ltr">{total}</strong>
                <span>{c.last}</span>
                <span className="fp-uni-go">
                  {c.all}
                  <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
                </span>
              </Link>
            </li>
          </ul>
        )}
        {totals && (
          <ul className="fp-totals">
            {c.totals.map(([value, label]) => (
              <li key={label}>
                <strong dir="ltr">
                  {value.replace("+", "")}
                  {value.endsWith("+") && <i>+</i>}
                </strong>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Card({ item }: { item: CourseYear }) {
  const { lang } = useLang();
  const c = COPY[lang].years;
  const photo = YEAR_PHOTOS[item.kind === "year" ? item.year : item.kind];
  const name = yearName(item, lang);
  const inner = (
    <>
      <span className="fp-uni-photo">
        {photo && (
          <img src={photo.src} width={photo.width} height={photo.height} alt="" loading="lazy" />
        )}
        <span className="fp-year-tags">
          {item.semester && <span>{c.semester[item.semester]}</span>}
          {!item.open && <span data-soon="">{c.soon}</span>}
        </span>
        <b dir="auto">{name}</b>
      </span>
      <span className="fp-uni-body">
        <span className="fp-uni-facts">
          <span>
            <strong dir="ltr">{item.courses.length}</strong>
            <small>{c.courses}</small>
          </span>
          {item.open && item.questions !== null && (
            <span>
              <strong dir="ltr">{item.questions.toLocaleString("en-US")}</strong>
              <small>{c.questions}</small>
            </span>
          )}
        </span>
        <span className="fp-year-list">
          {item.courses.map((course, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span>
                <bdi>{course}</bdi>
                {i < item.courses.length - 1 && (lang === "ar" ? " ·" : ",")}
              </span>
            </Fragment>
          ))}
        </span>
        {item.open && (
          <span className="fp-uni-go">
            {c.open}
            <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
          </span>
        )}
      </span>
    </>
  );
  if (!item.open) return <div className="fp-uni">{inner}</div>;
  return (
    <Link to="/courses" hash={`year-${item.year}`} className="fp-uni">
      {inner}
    </Link>
  );
}
