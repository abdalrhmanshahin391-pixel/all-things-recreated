import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ROOM } from "@/components/study/room/copy";
import { NOTES } from "@/components/study/room/menu-copy";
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
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const notes = useNotes(user?.id);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login", search: { next: "/notes" }, replace: true });
  }, [loading, user, navigate]);

  return (
    <RoomShell place="notes">
      {notes.data ? (
        <NotesView notes={notes.data} onWrite={notes.write} onDelete={notes.remove} />
      ) : notes.isError ? (
        <div className="sr-wait" role="alert">
          <p>{NOTES.failed}</p>
          <button type="button" className="sr-btn" onClick={() => void notes.refetch()}>
            {ROOM.en.play.retry}
          </button>
        </div>
      ) : (
        <RoomBlank />
      )}
    </RoomShell>
  );
}
