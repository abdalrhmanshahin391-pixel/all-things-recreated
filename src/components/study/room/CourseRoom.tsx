import { useEffect, useMemo, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChallengeBanner } from "@/components/challenge/ChallengeBanner";
import {
  challengeIsVisible,
  useChallengeStatusState,
} from "@/components/challenge/useChallengeStatus";
import { useLang } from "@/components/LanguageProvider";
import { ROOM } from "@/components/study/room/copy";
import { CourseView } from "@/components/study/room/CourseView";
import { useRecentSessions, useRoomCourse, useSendWaiting } from "@/components/study/room/data";
import { RoomShell, type RoomPlace } from "@/components/study/room/RoomShell";
import { RoomBlank } from "@/components/study/room/RoomWait";
import { useAuth } from "@/hooks/useAuth";
import { ensureFreeEnrollment } from "@/lib/course-access";
import { restrictedSubjectIds } from "@/lib/challenge";
import { capitalizeFirst } from "@/lib/text";

type Course = {
  id: string;
  title: string;
  year: number | null;
  price: number | null;
  kind?: string | null;
  coming_soon?: boolean | null;
};

/** What the course page and the new-session page both need, and the frame they stand in. */
export function useCourseRoom(courseId: string) {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const room = useRoomCourse(user?.id, courseId);
  const { status, loaded: challengeKnown } = useChallengeStatusState(courseId);
  const challengeTopics = useMemo(() => new Set(restrictedSubjectIds(status)), [status]);
  const course = (room.page.data?.course ?? null) as Course | null;
  useSendWaiting(user?.id);

  useEffect(() => {
    if (course?.kind === "lectures") {
      navigate({ to: "/lectures/$courseId", params: { courseId: course.id }, replace: true });
    }
  }, [course, navigate]);

  // Opening a free course puts it among the student's courses.
  const free = !!course && course.kind !== "lectures" && (Number(course.price) || 0) <= 0;
  const userId = user?.id;
  const closed = !!course?.coming_soon && !isAdmin;
  useEffect(() => {
    if (userId && free && !closed) void ensureFreeEnrollment(userId, courseId, "questions");
  }, [userId, free, closed, courseId]);

  return {
    ...room,
    user,
    status,
    challengeTopics,
    challengeKnown,
    course: course && { ...course, title: capitalizeFirst(course.title) },
    closed,
  };
}

/** The frame, and the cases where there is no course to show yet. */
export function CourseFrame({
  room,
  place,
  children,
}: {
  room: ReturnType<typeof useCourseRoom>;
  place: RoomPlace;
  children: ReactNode;
}) {
  const { lang } = useLang();
  const c = ROOM[lang].course;
  const { course, page } = room;
  if (page.isPending || course?.kind === "lectures") {
    return (
      <RoomShell place={place}>
        <RoomBlank />
      </RoomShell>
    );
  }
  if (page.isError) {
    return (
      <RoomShell place={place}>
        <div className="sr-wait" role="alert">
          <p>{ROOM[lang].trouble}</p>
          <button type="button" className="sr-btn" onClick={() => void page.refetch()}>
            {ROOM[lang].play.retry}
          </button>
        </div>
      </RoomShell>
    );
  }
  if (!course || room.closed) {
    return (
      <RoomShell place={place}>
        <h1>{course ? course.title : c.missing}</h1>
        {course && (
          <p className="sr-muted" style={{ marginTop: 10, fontSize: 18 }}>
            {c.soonTitle} {c.soonText}
          </p>
        )}
        <Link to="/courses" className="sr-btn" style={{ marginTop: 24 }}>
          {c.toCourses}
        </Link>
      </RoomShell>
    );
  }
  return (
    <RoomShell place={place} course={{ id: course.id, title: course.title }}>
      {children}
    </RoomShell>
  );
}

export function CourseRoom({ courseId }: { courseId: string }) {
  const { lang } = useLang();
  const room = useCourseRoom(courseId);
  const sessions = useRecentSessions(room.user?.id, courseId);
  const { course, status } = room;
  return (
    <CourseFrame room={room} place="overview">
      {course && (
        <CourseView
          lang={lang}
          now={Date.now()}
          course={{ id: course.id, title: course.title, year: course.year }}
          groups={room.groups}
          progress={room.progress}
          sessions={sessions.data?.list ?? []}
          challengeTopics={room.challengeTopics}
          challenge={
            challengeIsVisible(status) ? (
              <ChallengeBanner courseId={courseId} status={status} />
            ) : null
          }
          onDeviceOnly={sessions.data?.onDeviceOnly ?? false}
        />
      )}
      <p className="sr-legal">{ROOM[lang].legal}</p>
    </CourseFrame>
  );
}
