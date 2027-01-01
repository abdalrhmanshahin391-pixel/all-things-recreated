import { useEffect, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ExamRecall } from "@/components/ExamRecallModal";
import { FrontBar } from "@/components/home/front/FrontBar";
import { useCatalogue } from "@/components/study/room/catalogue";
import { ROOM } from "@/components/study/room/copy";
import { CoursesBlank, CoursesView } from "@/components/study/room/CoursesView";
import { useAttempts, useMyCourses } from "@/components/study/room/data";
import { RoomShell } from "@/components/study/room/RoomShell";
import { useAuth } from "@/hooks/useAuth";
import "@/components/home/front/front.css";

export const Route = createFileRoute("/courses/")({
  // The address search engines are given for a search on this site is /courses?q=...
  validateSearch: (s: Record<string, unknown>): { q?: string } =>
    typeof s.q === "string" && s.q ? { q: s.q } : {},
  head: () => ({
    meta: [
      { title: "Courses — AquaQBank" },
      {
        name: "description",
        content:
          "All AquaQBank Academy question bank courses for medical students, organized year by year with midterm and final question sets.",
      },
      { property: "og:title", content: "Courses — AquaQBank" },
      {
        property: "og:description",
        content:
          "All AquaQBank Academy question bank courses for medical students, organized year by year with midterm and final question sets.",
      },
      { property: "og:url", content: "https://aquaqbank.com/courses" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://aquaqbank.com/courses" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Courses — AquaQBank",
          description: "AquaQBank medical question bank courses by year.",
          url: "https://aquaqbank.com/courses",
        }),
      },
    ],
  }),
  component: CoursesPage,
});

/** Every course. A signed-in student stays in the study room; a visitor has the site's own bar. */
function CoursesPage() {
  const { user, loading } = useAuth();
  if (loading) return <div className="sr" aria-busy="true" />;
  if (user) {
    return (
      <RoomShell place="courses">
        <Courses userId={user.id} />
      </RoomShell>
    );
  }
  return (
    <>
      <div className="fp">
        <FrontBar />
      </div>
      <div className="sr cs-visitor">
        <main className="sr-main">
          <Courses />
        </main>
      </div>
    </>
  );
}

function Courses({ userId }: { userId?: string }) {
  const { t } = useTranslation();
  const { q } = Route.useSearch();
  const { isAdmin } = useAuth();
  const { years, isError, refetch } = useCatalogue(isAdmin);
  const attempts = useAttempts(userId);
  const own = useMyCourses(userId, attempts.data).courses;
  const mine = useMemo(() => new Map((own ?? []).map((x) => [x.id, { done: x.done }])), [own]);

  // A year's card on the home page links here as #year-3; its place exists only once the list is in.
  const ready = !!years;
  useEffect(() => {
    if (!ready || !/^#year-\d+$/.test(window.location.hash)) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  if (isError) {
    return (
      <div className="sr-wait" role="alert">
        <p>{t("cms.coursesPage.error")}</p>
        <button type="button" className="sr-btn" onClick={() => void refetch()}>
          {ROOM.en.play.retry}
        </button>
      </div>
    );
  }
  if (!years) return <CoursesBlank />;
  const recall = (
    <ExamRecall
      groups={years.map((y) => ({
        year: y.year,
        label: y.name,
        courses: y.courses.map((x) => ({ id: x.id, title: x.title })),
      }))}
    />
  );
  if (!years.length) {
    return (
      <>
        <h1>{t("cms.coursesPage.emptyTitle")}</h1>
        <p className="sr-muted" style={{ marginTop: 10, fontSize: 18 }}>
          {t("cms.coursesPage.emptyBody")}
        </p>
        {recall}
      </>
    );
  }
  return (
    <CoursesView
      title={t("cms.coursesPage.title")}
      text={t("cms.coursesPage.subtitle")}
      years={years}
      mine={mine}
      isAdmin={isAdmin}
      firstSearch={q}
      recall={recall}
    />
  );
}
