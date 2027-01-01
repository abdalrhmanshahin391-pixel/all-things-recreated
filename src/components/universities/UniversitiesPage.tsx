import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AquaGirl } from "@/components/aqua-girl/AquaGirl";
import { Bar, Place } from "@/components/universities/parts";
import { universitiesQuery, type NextHub } from "@/lib/university-page";

const NEXT: Record<NextHub, string> = {
  courses: "courses",
  lectures: "lectures",
  committee: "resources",
};

/**
 * The universities, side by side as places to walk into. The Aqua girl waits on the edge of the last
 * one. The words at the top are set in the admin.
 */
export function UniversitiesPage({ next }: { next?: NextHub }) {
  const { t } = useTranslation();
  const { data: list = [], isLoading } = useQuery(universitiesQuery);
  return (
    <div className="fp un min-h-screen">
      <Bar />
      <main className="fp-wrap un-list">
        <header className="un-head">
          <h1>
            {next
              ? t("cms.universitiesPage.titleNext", { target: NEXT[next] })
              : t("cms.universitiesPage.title")}
          </h1>
          <p>{list.length || isLoading ? t("cms.universitiesPage.subtitle") : null}</p>
          <AquaGirl className="un-girl" />
        </header>
        {isLoading ? (
          <div className="un-places" aria-busy="true">
            <div className="un-place" />
          </div>
        ) : list.length === 0 ? (
          <p className="un-empty">{t("cms.universitiesPage.empty")}</p>
        ) : (
          <ul className="un-places" data-count={Math.min(list.length, 3)}>
            {list.map((uni) => (
              <li key={uni.id} data-closed={uni.is_closed || undefined}>
                <Place uni={uni} next={next} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
