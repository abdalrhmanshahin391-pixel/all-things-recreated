import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  Eye,
  LayoutGrid,
  ListChecks,
  LogOut,
  Menu,
  NotebookPen,
  Pencil,
  Plus,
  UserRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useLang } from "@/components/LanguageProvider";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ROOM } from "@/components/study/room/copy";
import "@/components/study/room/room.css";

export type RoomPlace =
  "dashboard" | "courses" | "notes" | "profile" | "overview" | "new" | "read" | "session";

/** The frame around the dashboard, the pages of its menu and the course pages: a side bar, or a top bar on a phone. */
export function RoomShell({
  place,
  course,
  children,
}: {
  place: RoomPlace;
  course?: { id: string; title: string };
  children: ReactNode;
}) {
  const { lang } = useLang();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const c = ROOM[lang].nav;
  const close = () => setOpen(false);
  const here = (p: RoomPlace) => (p === place ? ("page" as const) : undefined);
  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  const links = (
    <>
      <nav className="sr-nav" aria-label={c.menu}>
        <Link to="/dashboard" aria-current={here("dashboard")} onClick={close}>
          <LayoutGrid size={19} aria-hidden="true" />
          {c.dashboard}
        </Link>
        <Link to="/courses" aria-current={here("courses")} onClick={close}>
          <BookOpen size={19} aria-hidden="true" />
          {c.courses}
        </Link>
        <Link to="/notes" aria-current={here("notes")} onClick={close}>
          <NotebookPen size={19} aria-hidden="true" />
          {c.notes}
        </Link>
      </nav>
      {course && (
        <nav className="sr-nav" aria-label={course.title}>
          <strong>
            <bdi>{course.title}</bdi>
          </strong>
          <Link
            to="/courses/$courseId"
            params={{ courseId: course.id }}
            aria-current={here("overview")}
            onClick={close}
          >
            <ListChecks size={19} aria-hidden="true" />
            {c.overview}
          </Link>
          <Link
            to="/courses/$courseId/new"
            params={{ courseId: course.id }}
            aria-current={here("new")}
            onClick={close}
          >
            <Plus size={19} aria-hidden="true" />
            {c.newSession}
          </Link>
          <Link
            to="/courses/$courseId/run"
            params={{ courseId: course.id }}
            search={{
              mode: "study",
              subjects: "all",
              timed: 0,
              duration: 0,
              pool: "all",
              t: undefined,
            }}
            aria-current={here("read")}
            onClick={close}
          >
            <Eye size={19} aria-hidden="true" />
            {c.read}
          </Link>
          {isAdmin && (
            <Link
              to="/courses/$courseId"
              params={{ courseId: course.id }}
              search={{ manage: 1 }}
              onClick={close}
            >
              <Pencil size={19} aria-hidden="true" />
              {c.manage}
            </Link>
          )}
        </nav>
      )}
      <nav className="sr-nav" aria-label={c.profile}>
        <Link to="/profile" aria-current={here("profile")} onClick={close}>
          <UserRound size={19} aria-hidden="true" />
          {c.profile}
        </Link>
        <button type="button" onClick={signOut}>
          <LogOut size={19} aria-hidden="true" />
          {c.signOut}
        </button>
      </nav>
    </>
  );

  return (
    <div className="sr">
      <div className="sr-room">
        <header className="sr-top">
          <Link to="/" aria-label="AquaQBank">
            <Logo className="sr-logo" />
          </Link>
          <button
            type="button"
            className="sr-menu"
            aria-expanded={open}
            aria-controls="sr-sheet"
            aria-label={open ? c.close : c.menu}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={26} /> : <Menu size={26} />}
          </button>
        </header>
        {open && (
          <div id="sr-sheet" className="sr-sheet">
            {links}
          </div>
        )}
        <aside className="sr-side">
          <Link to="/" aria-label="AquaQBank">
            <Logo className="sr-logo" />
          </Link>
          {links}
        </aside>
        <main className="sr-main">{children}</main>
      </div>
    </div>
  );
}
