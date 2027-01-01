import type { ReactNode } from "react";
import { useLang } from "@/components/LanguageProvider";
import "@/components/study/room/room.css";

/** A whole screen with one sentence: loading, or something to say and what to do about it. */
export function RoomWait({ words, children }: { words: string; children?: ReactNode }) {
  const { lang } = useLang();
  return (
    <div className="sr" lang={lang}>
      <div className="sr-wait" role="status">
        <p>{words}</p>
        {children}
      </div>
    </div>
  );
}

/** Grey places where the page will be. Nothing moves, nothing jumps when it arrives. */
export function RoomBlank() {
  return (
    <div aria-hidden="true" style={{ display: "grid", gap: 20 }}>
      {[44, 230, 90, 260].map((h) => (
        <div key={h} style={{ height: h, borderRadius: 16, background: "var(--sr-pale)" }} />
      ))}
    </div>
  );
}
