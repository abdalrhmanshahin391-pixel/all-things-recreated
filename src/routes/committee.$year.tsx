import { Outlet, createFileRoute } from "@tanstack/react-router";
import { SignedOutNotice } from "@/components/committee/SignedOutNotice";
import { CommitteeShell } from "@/components/committee/parts";
import { useAuth } from "@/hooks/useAuth";
import { useCommitteeVersion } from "@/lib/committee-version";

function YearGate() {
  const { user, loading } = useAuth();
  const { version } = useCommitteeVersion();
  if (loading) return <CommitteeShell side={version}>{null}</CommitteeShell>;
  if (!user) return <SignedOutNotice />;
  return <Outlet />;
}

export const Route = createFileRoute("/committee/$year")({
  component: YearGate,
});
