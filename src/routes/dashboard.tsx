import { useEffect, useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useLang } from "@/components/LanguageProvider";
import { DashboardView } from "@/components/study/room/DashboardView";
import {
  useAttempts,
  useMyCourses,
  useRecentSessions,
  useRemoveSession,
  useSendWaiting,
} from "@/components/study/room/data";
import { ROOM } from "@/components/study/room/copy";
import { RoomShell } from "@/components/study/room/RoomShell";
import { RoomBlank } from "@/components/study/room/RoomWait";
import { useAuth } from "@/hooks/useAuth";
import { figures } from "@/lib/study-room/progress";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — AquaQBank" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user, profile, loading } = useAuth();
  const { lang } = useLang();
  const navigate = useNavigate();
  const id = user?.id;
  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/login", search: { next: "/dashboard" }, replace: true });
    }
  }, [loading, user, navigate]);

  const attempts = useAttempts(id);
  const sessions = useRecentSessions(id);
  const { courses, answers, isError } = useMyCourses(id, attempts.data);
  useSendWaiting(id);
  const removeSession = useRemoveSession(id);
  const now = Date.now();
  const totals = useMemo(() => (answers ? figures(answers, Date.now()) : null), [answers]);

  return (
    <RoomShell place="dashboard">
      {isError ? (
        <Trouble lang={lang} />
      ) : !courses || !sessions.data ? (
        <RoomBlank />
      ) : (
        <DashboardView
          lang={lang}
          name={(profile?.full_name || profile?.username || "").trim().split(/\s+/)[0] ?? ""}
          now={now}
          sessions={sessions.data.list}
          courses={courses}
          figures={totals}
          onDeviceOnly={sessions.data.onDeviceOnly}
          onRemoveSession={removeSession}
        />
      )}
    </RoomShell>
  );
}

function Trouble({ lang }: { lang: "en" | "ar" }) {
  const c = ROOM[lang];
  return (
    <div className="sr-wait" role="alert">
      <p>{c.trouble}</p>
      <button type="button" className="sr-btn" onClick={() => window.location.reload()}>
        {c.play.retry}
      </button>
    </div>
  );
}
