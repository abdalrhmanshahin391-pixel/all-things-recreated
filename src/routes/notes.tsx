import { useEffect, useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ROOM } from "@/components/study/room/copy";
import { NOTES } from "@/components/study/room/menu-copy";
import { useOwned } from "@/components/study/room/data";
import { useNotes } from "@/components/study/room/notes";
import { NotesView } from "@/components/study/room/NotesView";
import { RoomShell } from "@/components/study/room/RoomShell";
import { RoomBlank } from "@/components/study/room/RoomWait";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/notes")({
  head: () => ({
    meta: [{ title: "My Notes — AquaQBank" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: NotesPage,
});

function NotesPage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const notes = useNotes(user?.id);
  const owned = useOwned(user?.id);
  // Notes of a course that was taken from the student wait, unseen, until they have it again.
  const list = useMemo(() => {
    if (isAdmin) return notes.data;
    const has = owned.data && new Set(owned.data.ids);
    return has && notes.data?.filter((n) => has.has(n.courseId));
  }, [isAdmin, notes.data, owned.data]);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login", search: { next: "/notes" }, replace: true });
  }, [loading, user, navigate]);

  return (
    <RoomShell place="notes">
      {list ? (
        <NotesView notes={list} onWrite={notes.write} onDelete={notes.remove} />
      ) : notes.isError || owned.isError ? (
        <div className="sr-wait" role="alert">
          <p>{NOTES.failed}</p>
          <button
            type="button"
            className="sr-btn"
            onClick={() => {
              void notes.refetch();
              void owned.refetch();
            }}
          >
            {ROOM.en.play.retry}
          </button>
        </div>
      ) : (
        <RoomBlank />
      )}
    </RoomShell>
  );
}
