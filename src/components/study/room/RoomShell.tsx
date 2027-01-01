import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  ClipboardPen,
  LayoutGrid,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  Sun,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { MenuRecall } from "@/components/ExamRecallModal";
import { InboxButton } from "@/components/inbox/Inbox";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";
import { supabase } from "@/integrations/supabase/client";
import { ROOM } from "@/components/study/room/copy";
import { CHALLENGE } from "@/components/study/room/menu-copy";
import "@/components/study/room/room.css";

export type RoomPlace =
  "dashboard" | "courses" | "notes" | "profile" | "overview" | "new" | "session" | "challenge";

/** The frame around the dashboard, the pages of its menu and the course pages: a side bar, or a top bar on a phone. */
export function RoomShell({
  place,
  course,
  challenge,
  paper,
  children,
}: {
  place: RoomPlace;
  course?: { id: string; title: string };
  /** The course's challenge in the menu: its page for a student, its dashboard (what this does) for an admin. */
  challenge?: "page" | (() => void);
  /** The home page's paper behind the page (front.css), and which stains it has. */
  paper?: "courses";
  children: ReactNode;
}) {
  const { lang } = useLang();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [recall, setRecall] = useState(false);
  const c = ROOM[lang].nav;
  const close = () => setOpen(false);
  const here = (p: RoomPlace) => (p === place ? ("page" as const) : undefined);
  const exit = (
    <Link to="/" className="sr-exit" aria-label={c.exit} title={c.exit}>
      <LogOut size={22} aria-hidden="true" className="sr-turn" />
    </Link>
  );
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
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            close();
            setRecall(true);
          }}
        >
          <ClipboardPen size={19} aria-hidden="true" />
          {c.recall}
        </button>
      </nav>
      {course && (
        <nav className="sr-nav" aria-label={course.title}>
          <strong>
            <bdi>{course.title}</bdi>
          </strong>
          <Link
            to="/courses/$courseId"
            params={{ courseId: course.id }}
            activeOptions={{ exact: true }}
            aria-current={here("overview")}
            onClick={close}
          >
            <ListChecks size={19} aria-hidden="true" />
            {c.overview}
          </Link>
          <Link
            to="/courses/$courseId"
            params={{ courseId: course.id }}
            search={{ choose: 1 }}
            aria-current={here("new")}
            onClick={close}
          >
            <Plus size={19} aria-hidden="true" />
            {c.newSession}
          </Link>
          {challenge === "page" && (
            <Link
              to="/courses/$courseId/challenge"
              params={{ courseId: course.id }}
              aria-current={here("challenge")}
              onClick={close}
            >
              <Trophy size={19} aria-hidden="true" />
              {CHALLENGE.menu}
            </Link>
          )}
          {typeof challenge === "function" && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                close();
                challenge();
              }}
            >
              <Trophy size={19} aria-hidden="true" />
              {CHALLENGE.menu}
            </button>
          )}
        </nav>
      )}
      <nav className="sr-nav" aria-label={c.profile}>
        <Link to="/profile" aria-current={here("profile")} onClick={close}>
          <UserRound size={19} aria-hidden="true" />
          {c.profile}
        </Link>
        <button type="button" onClick={toggle}>
          {dark ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
          {dark ? c.light : c.dark}
        </button>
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
          {place === "dashboard" && exit}
          <InboxButton />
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
          <div className="sr-side-top">
            <Link to="/" aria-label="AquaQBank">
              <Logo className="sr-logo" />
            </Link>
            <InboxButton />
          </div>
          {links}
        </aside>
        <div className={paper && "fp-paper"} data-side={paper}>
          {place === "dashboard" && (
            <div className="sr-line-top">
              <span>{c.dashboard}</span>
              {exit}
            </div>
          )}
          <main className="sr-main">{children}</main>
        </div>
      </div>
      <MenuRecall open={recall} onOpenChange={setRecall} />
    </div>
  );
}
