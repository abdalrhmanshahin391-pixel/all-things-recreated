import { SiteHeader } from "@/components/SiteHeader";
import { EventEntryButtons } from "@/components/events/EventButtons";
import { InstallAppBanner } from "@/components/InstallAppButton";
import { NotificationsPrompt } from "@/components/NotificationsPrompt";
import { Opening } from "@/components/home/front/Opening";
import { QuestionBank } from "@/components/home/front/QuestionBank";
import { Universities } from "@/components/home/front/Universities";
import { useAuth } from "@/hooks/useAuth";
import "@/components/home/front/front.css";

/**
 * The home page, started again from nothing. First step: the opening screen and the two sections
 * under it. The rest (lectures and files, packages, questions people ask) comes after them.
 */
export function FrontPage() {
  const { user } = useAuth();
  return (
    <div className="fp min-h-screen">
      <SiteHeader home />
      <EventEntryButtons />
      <Opening signedIn={!!user} />
      <Universities />
      <QuestionBank />
      <InstallAppBanner />
      <NotificationsPrompt />
    </div>
  );
}
