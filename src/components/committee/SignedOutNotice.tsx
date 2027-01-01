import { MembersOnlyWords } from "@/components/committee/MembersOnly";
import { BackToUniversity, CommitteeShell, Way } from "@/components/committee/parts";

/** Shown instead of empty lists when a visitor opens the committee signed out. */
export function SignedOutNotice() {
  return (
    <CommitteeShell>
      <Way>
        <BackToUniversity />
      </Way>
      <MembersOnlyWords title="Log in to see the content." />
    </CommitteeShell>
  );
}
