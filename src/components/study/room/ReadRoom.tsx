import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { SaveNoteDialog, type SaveNotePayload } from "@/components/SaveNoteDialog";
import { ROOM } from "@/components/study/room/copy";
import { CourseFrame, useCourseRoom } from "@/components/study/room/CourseRoom";
import { useForgetStudy } from "@/components/study/room/data";
import { READ as c } from "@/components/study/room/menu-copy";
import { loadTopic } from "@/components/study/room/questions";
import { ReadView } from "@/components/study/room/ReadView";
import { RoomWait } from "@/components/study/room/RoomWait";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { setFlag } from "@/lib/study-room/remote";

/** Read with answers: the course's questions with the right answer marked, a topic at a time. */
export function ReadRoom({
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
  return <Reading key={courseId} courseId={courseId} userId={user.id} only={only} />;
}

const kept = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // A browser that keeps nothing opens on the first topic next time.
  }
};

function Reading({ courseId, userId, only }: { courseId: string; userId: string; only: string[] }) {
  const { isAdmin } = useAuth();
  const room = useCourseRoom(courseId);
  const placeKey = `aqua-read:${userId}:${courseId}`;
  const coverKey = `aqua-read-cover:${userId}`;
  const [chosen, setChosen] = useState<string | null>(() => kept(placeKey));
  const [covered, setCovered] = useState(() => kept(coverKey) === "1");
  const [note, setNote] = useState<SaveNotePayload | null>(null);

  const groups = useMemo(
    () =>
      only.length
        ? room.groups.map((g) => ({ ...g, topics: g.topics.filter((t) => only.includes(t.id)) }))
        : room.groups,
    [room.groups, only],
  );
  const open = groups
    .flatMap((g) => g.topics)
    .filter((t) => t.questions > 0 && !room.challengeTopics.has(t.id));
  // Where the student left off, or the first topic.
  const topic = open.find((t) => t.id === chosen) ?? open[0] ?? null;

  const questions = useQuery({
    queryKey: ["study-read", courseId, topic?.id],
    enabled: !!topic && room.challengeKnown,
    staleTime: 5 * 60_000,
    queryFn: () => loadTopic(courseId, topic!.id),
  });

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

  return (
    <CourseFrame room={room} place="read">
      {room.course && room.challengeKnown && (
        <ReadView
          course={{ id: courseId, title: room.course.title }}
          groups={groups}
          kept={room.challengeTopics}
          topic={topic}
          questions={questions.data}
          failed={questions.isError}
          flags={flags}
          covered={covered}
          canEdit={isAdmin || editor.data === true}
          onTopic={(id) => {
            setChosen(id);
            keep(placeKey, id);
            window.scrollTo(0, 0);
          }}
          onCover={(v) => {
            setCovered(v);
            keep(coverKey, v ? "1" : "0");
          }}
          onFlag={flag}
          onNote={(q, n) => setNote({ courseId, subjectId: q.subjectId, questionId: q.id, ...n })}
          onRetry={() => void questions.refetch()}
        />
      )}
      <SaveNoteDialog
        open={!!note}
        payload={note}
        userId={userId}
        onClose={() => setNote(null)}
        onSaved={() => toast.success("Saved to My notes.")}
      />
    </CourseFrame>
  );
}
