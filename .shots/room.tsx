import { createFileRoute } from "@tanstack/react-router";
import { DashboardView } from "@/components/study/room/DashboardView";
import { RoomShell } from "@/components/study/room/RoomShell";
export const Route = createFileRoute("/room-shot")({
  component: () => (
    <RoomShell place="dashboard">
      <DashboardView lang="en" name="Student" now={0} sessions={[]} courses={[]} figures={null} onDeviceOnly={false} />
    </RoomShell>
  ),
});
