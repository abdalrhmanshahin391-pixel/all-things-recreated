import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { MyCourses } from "@/components/my-courses/MyCourses";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/my/courses")({
  head: () => ({
    meta: [
      { title: "My Courses — AquaQBank" },
      { name: "description", content: "Courses you've unlocked across your universities." },
    ],
  }),
  component: MyCoursesPage,
});

function MyCoursesPage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login" });
  }, [loading, user, navigate]);

  if (loading || !user) return <div className="min-h-screen" aria-busy="true" />;
  return <MyCourses userId={user.id} isAdmin={isAdmin} />;
}
