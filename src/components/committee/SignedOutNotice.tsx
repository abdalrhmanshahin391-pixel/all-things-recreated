import { MembersOnlyWords } from "@/components/committee/MembersOnly";
import { BackToUniversity, CommitteeShell, Way } from "@/components/committee/parts";
import { useCommitteeVersion } from "@/lib/committee-version";

/** Shown instead of empty lists when a visitor opens the committee signed out. */
export function SignedOutNotice() {
  const { version } = useCommitteeVersion();
  return (
    <CommitteeShell side={version}>
      <Way>
        <BackToUniversity />
      </Way>
      <MembersOnlyWords title="Log in to see the content." />
    </CommitteeShell>
  );
}
