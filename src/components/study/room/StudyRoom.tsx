import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { SaveNoteDialog, type SaveNotePayload } from "@/components/SaveNoteDialog";
import { ROOM } from "@/components/study/room/copy";
import { CourseFrame, useCourseRoom } from "@/components/study/room/CourseRoom";
import { useForgetStudy } from "@/components/study/room/data";
import { STUDY as c } from "@/components/study/room/menu-copy";
import { loadTopic } from "@/components/study/room/questions";
import { StudyView } from "@/components/study/room/StudyView";
import { RoomBlank, RoomWait } from "@/components/study/room/RoomWait";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { setFlag } from "@/lib/study-room/remote";

/** Study mode: the course's questions one by one, each with its answer already shown. */
export function StudyRoom({
  courseId,
  only,
  next,
}: {
  courseId: string;
  /** The topics that were asked for; empty for the whole course. */
  only: string[];
  /** Where to come back to after signing in. */
  next: string;
}) {
  const { user, loading } = useAuth();
  if (loading) return <RoomWait words={c.loading} />;
  if (!user) {
    return (
      <RoomWait words={c.signIn}>
        <Link to="/login" search={{ next }} className="sr-btn">
          {c.signInButton}
        </Link>
        <Link to="/courses/$courseId" params={{ courseId }} className="sr-btn sr-btn-quiet">
          {c.toCourse}
        </Link>
      </RoomWait>
    );
  }
  return <Studying key={courseId} courseId={courseId} userId={user.id} only={only} />;
}

type Place = { topic: string; at: number };
/** Where the student left off in this course, on this browser. */
const placeKey = (userId: string, courseId: string) => `aqua-study-mode:${userId}:${courseId}`;
function readPlace(key: string): Place | null {
  try {
    const p = JSON.parse(window.localStorage.getItem(key) ?? "null") as Place | null;
    return p && typeof p.topic === "string" && Number.isInteger(p.at) ? p : null;
  } catch {
    return null;
  }
}
function keepPlace(key: string, place: Place) {
  try {
    window.localStorage.setItem(key, JSON.stringify(place));
  } catch {
    // A browser that keeps nothing opens on the first question next time.
  }
}

function Studying({
  courseId,
  userId,
  only,
}: {
  courseId: string;
  userId: string;
  only: string[];
}) {
  const { isAdmin } = useAuth();
  const room = useCourseRoom(courseId);
  const key = placeKey(userId, courseId);
  const [place, setPlace] = useState<{ topic: string; at: number | "last" } | null>(() =>
    readPlace(key),
  );
  const [note, setNote] = useState<SaveNotePayload | null>(null);

  const topics = useMemo(
    () =>
      room.groups
        .flatMap((g) => g.topics)
        .filter(
          (t) =>
            t.questions > 0 &&
            !room.challengeTopics.has(t.id) &&
            (!only.length || only.includes(t.id)),
        ),
    [room.groups, room.challengeTopics, only],
  );
  const topic = topics.find((t) => t.id === place?.topic) ?? topics[0];
  const after = topic && topics[topics.indexOf(topic) + 1];
  const ready = room.challengeKnown;
  const of = (id?: string) => ({
    queryKey: ["study-mode", courseId, id],
    enabled: !!id && ready,
    staleTime: 5 * 60_000,
    queryFn: () => loadTopic(courseId, id!),
  });
  const questions = useQuery(of(topic?.id));
  const end = Math.max(0, (questions.data?.length ?? 1) - 1);
  const wanted = place && place.topic === topic?.id ? place.at : 0;
  const at = wanted === "last" ? end : Math.min(Math.max(0, wanted), end);
  // The next topic is fetched while the last questions of this one are read.
  useQuery({ ...of(after?.id), enabled: !!after && ready && !!questions.data && at >= end - 3 });

  const topicId = topic?.id;
  const loaded = !!questions.data?.length;
  useEffect(() => {
    if (topicId && loaded) keepPlace(key, { topic: topicId, at });
  }, [key, topicId, at, loaded]);

  // A QBank member an admin gave this course to may edit its questions, as an admin may.
  const editor = useQuery({
    queryKey: ["can-edit-course", userId, courseId],
    enabled: !isAdmin,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.rpc("can_edit_course", {
        _user_id: userId,
        _course_id: courseId,
      });
      return data === true;
    },
  });

  // Flags: shown at once, taken back if the account refused.
  const forget = useForgetStudy(userId);
  const [changed, setChanged] = useState<Map<string, boolean>>(new Map());
  const flags = useMemo(() => {
    const all = new Set((room.flags.data ?? []).map((f) => f.questionId));
    for (const [id, on] of changed) {
      if (on) all.add(id);
      else all.delete(id);
    }
    return all;
  }, [room.flags.data, changed]);
  const flag = (id: string) => {
    const on = !flags.has(id);
    setChanged((m) => new Map(m).set(id, on));
    setFlag(userId, id, on).catch(() => {
      setChanged((m) => new Map(m).set(id, !on));
      toast.error(ROOM.en.play.flagFailed);
    });
  };
  // The course page counts flags; it reads them again after this page.
  useEffect(() => forget, [forget]);

  if (!room.course || room.closed || !ready || !topic) {
    return (
      <CourseFrame room={room} place="overview">
        {ready ? <p className="sr-empty">{c.noTopics}</p> : <RoomBlank />}
      </CourseFrame>
    );
  }
  return (
    <>
      <StudyView
        course={{ id: courseId, title: room.course.title }}
        topics={topics}
        topic={topic}
        at={at}
        questions={questions.data}
        failed={questions.isError}
        flags={flags}
        canEdit={isAdmin || editor.data === true}
        onGo={(t, n) => setPlace({ topic: t, at: n })}
        onFlag={flag}
        onNote={(q, n) => setNote({ courseId, subjectId: q.subjectId, questionId: q.id, ...n })}
        onRetry={() => void questions.refetch()}
      />
      <SaveNoteDialog
        open={!!note}
        payload={note}
        userId={userId}
        onClose={() => setNote(null)}
        onSaved={() => toast.success("Saved to My notes.")}
      />
    </>
  );
}
