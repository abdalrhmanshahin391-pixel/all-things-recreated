import { ChevronRight, Trophy } from "lucide-react";

/** Admin-only entry on the course page: shows whether the challenge is on and opens its dashboard. */
export function ChallengeAdminCard({ on, onOpen }: { on: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left hover:bg-muted/50"
    >
      <Trophy size={18} className="shrink-0 text-amber-500" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">Challenge dashboard</span>
        <span className="block text-xs text-muted-foreground">{on ? "On. Students can see it." : "Off. Open to set it up."}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
    </button>
  );
}
