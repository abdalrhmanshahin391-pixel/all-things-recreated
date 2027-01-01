import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useLang } from "@/components/LanguageProvider";
import { ROOM } from "@/components/study/room/copy";
import { RoomWait } from "@/components/study/room/RoomWait";
import { SessionRoom } from "@/components/study/room/SessionRoom";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/courses/$courseId/session/$sessionId")({
  head: () => ({
    meta: [{ title: "Session — AquaQBank" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: SessionPage,
});

function SessionPage() {
  const { courseId, sessionId } = Route.useParams();
  const { user, loading } = useAuth();
  const { lang } = useLang();
  const navigate = useNavigate();
  // Someone whose sign-in ends in the middle keeps solving: the answers wait on the device.
  const [student, setStudent] = useState<string | null>(user?.id ?? null);
  const id = user?.id;
  useEffect(() => {
    if (id) setStudent(id);
  }, [id]);
  useEffect(() => {
    if (loading || id || student) return;
    const next = `/courses/${courseId}/session/${sessionId}`;
    navigate({ to: "/login", search: { next }, replace: true });
  }, [loading, id, student, courseId, sessionId, navigate]);

  if (!student) return <RoomWait words={ROOM[lang].play.loading} />;
  return (
    <SessionRoom
      key={`${student}:${sessionId}`}
      courseId={courseId}
      sessionId={sessionId}
      userId={student}
    />
  );
}
