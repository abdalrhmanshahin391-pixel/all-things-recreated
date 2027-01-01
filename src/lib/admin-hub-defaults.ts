import {
  Compass, FileText, MoonStar, Sparkles, Languages, Zap, Settings, Type,
  FolderTree, Users, Smartphone, Ticket, Archive, BookOpen, Video, Package,
  ListPlus, BarChart3, GraduationCap, Palette, ShieldAlert, LifeBuoy, Info,
  UsersRound, Server, History, Star, Heart, Flag, Link2, Wrench, Rocket,
  ListChecks, CalendarDays, Timer, Library, Bell, Mail,
  type LucideIcon,
} from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  Compass, FileText, MoonStar, Sparkles, Languages, Zap, Settings, Type,
  FolderTree, Users, Smartphone, Ticket, Archive, BookOpen, Video, Package,
  ListPlus, BarChart3, GraduationCap, Palette, ShieldAlert, LifeBuoy, Info,
  UsersRound, Server, History, Star, Heart, Flag, Link2, Wrench, Rocket,
  ListChecks, CalendarDays, Timer, Library, Bell, Mail,
};


export const ICON_NAMES = Object.keys(ICONS);

export type HubTile = {
  id: string;
  to: string;
  label: string;
  labelAr?: string;
  icon: string;
  hidden?: boolean;
  custom?: boolean;
  external?: boolean;
};

export type HubGroup = {
  id: string;
  label: string;
  labelAr?: string;
  tiles: HubTile[];
};

export type HubLayout = { groups: HubGroup[]; favorites?: string[] };

function t(to: string, label: string, icon: string, labelAr?: string): HubTile {
  return { id: to, to, label, icon, labelAr };
}

export const DEFAULT_LAYOUT: HubLayout = {
  favorites: [],
  groups: [
    {
      id: "appearance",
      label: "Appearance",
      labelAr: "المظهر",
      tiles: [
        t("/admin/theme", "Theme", "Palette"),
        t("/admin/navigation", "Navigation & Buttons", "Compass"),
        t("/admin/about", "About Page", "Info"),
      ],
    },
    {
      id: "content",
      label: "Content",
      labelAr: "المحتوى",
      tiles: [
        t("/admin/courses", "Courses Control", "BookOpen"),
        t("/admin/questions", "Questions", "ListPlus"),
        t("/admin/question-bank", "Question Bank", "Library"),

        t("/admin/packages", "Packages Center", "Package", "مركز الباقات"),
        t("/admin/committee", "Committee Hub", "FolderTree"),
        t("/admin/committee-log", "Committee Log", "History"),
        t("/committee/manage-team", "Committee Team", "UsersRound"),
        t("/admin/universities", "Universities", "GraduationCap"),
        t("/admin/legal", "Terms & Privacy", "FileText"),
      ],
    },
    {
      id: "people",
      label: "People",
      labelAr: "المستخدمون",
      tiles: [
        t("/admin/people", "People Intelligence", "BarChart3"),
        t("/admin/users", "Users & Roles", "Users"),
        t("/admin/support", "Support Center", "LifeBuoy"),
        t("/admin/recalls", "Exam Recalls", "ListChecks", "أسئلة الامتحانات"),
        t("/admin/question-reports", "Question Reports", "Flag", "تقارير الأسئلة"),
        t("/admin/devices", "Device Security", "Smartphone"),
        t("/admin/content-protection", "Content Protection", "ShieldAlert"),
        t("/admin/coupons", "Coupons", "Ticket"),
        t("/admin/inbox", "Inbox Messages", "Mail"),
        t("/admin/notifications", "Notifications", "Bell"),
      ],
    },
    {
      id: "tools",
      label: "Tools",
      labelAr: "أدوات",
      tiles: [
        t("/admin/backups", "Backups", "Archive"),
        t("/admin/transfer", "Site Transfer", "Rocket"),
        t("/admin/servers", "Servers", "Server"),
        t("/admin/database", "Database Ultimate", "Wrench"),

      ],
    },
  ],
};

export const REMOVED_ADMIN_ROUTES = new Set([
  "/admin/mcq-generator-124-pro",
  "/admin/final-approval",
  // Removed pages: saved layouts and favourites may still list them.
  "/admin/aquavisionx",
  "/admin/aqua-mcq-gen",
  "/admin/aqua-mcq-gen/approval",
  "/admin/patch-ipad-prox",
  "/admin/jarvis-batch-german-ipad",
  "/admin/question-requests",
  // Lectures were taken off the site.
  "/admin/lecture-centre",
  "/admin/lectures",
  // Taken out by the owner on 1 Jan 2027. What they saved is still in the database.
  "/admin/ad-studio",
  "/mentor",
  "/admin/pdf-slicer",
  "/admin/jarvis-batch",
  "/admin/jarvis-batch-v2",
  "/admin/jarvis-batch-v2-ipad",
  "/admin/vision-pro-batch",
  "/admin/aqua-mcq-forge",
  "/admin/gemini-keys",
  "/admin/sonic",
  "/admin/german",
  "/admin/study-hub",
  "/admin/courses-hub",
  "/admin/course-control",
  "/admin/events",
  "/admin/question-generator",
  "/admin/site-settings",
  "/admin/content",
  "/admin/pages",
  "/admin/groups",
  "/admin/marketing",
]);

export function isAllowedHubTile(tile: HubTile | null | undefined): boolean {
  if (!tile || !tile.to) return false;
  const to = tile.to.toLowerCase();
  const id = (tile.id ?? "").toLowerCase();
  const label = (tile.label ?? "").toLowerCase();
  const labelAr = (tile.labelAr ?? "").toLowerCase();

  // A tile made by hand may hold the page's full address.
  if (REMOVED_ADMIN_ROUTES.has(to.replace(/^https?:\/\/[^/]+/, "").replace(/[/?#]*$/, ""))) return false;
  // "My Mentor" was also kept as a tile made by hand, under its Arabic name.
  if (/\/?mentor([/?#]|$)/.test(to) || label.includes("مرشدي") || labelAr.includes("مرشدي")) return false;
  if (REMOVED_ADMIN_ROUTES.has(tile.to)) return false;
  if (tile.id && REMOVED_ADMIN_ROUTES.has(tile.id)) return false;
  if (to.includes("124") || to.includes("final-approval") || to.includes("mcq-generator")) return false;
  if (id.includes("124") || id.includes("final-approval") || id.includes("mcq-generator")) return false;
  if (label.includes("1.24") || label.includes("24.1")) return false;
  if (labelAr.includes("1.24") || labelAr.includes("الموافقة النهائية")) return false;

  return true;
}

/**
 * Merge a stored layout over the defaults so newly shipped admin pages
 * still show up in their default group even if they aren't in the saved copy.
 */
export function mergeLayout(stored: unknown): HubLayout {
  const s = stored as HubLayout | null | undefined;
  if (!s || !Array.isArray(s.groups) || s.groups.length === 0) {
    return structuredClone(DEFAULT_LAYOUT);
  }

  const groups: HubGroup[] = s.groups.map((g) => ({
    id: g.id,
    label: g.label,
    labelAr: g.labelAr,
    tiles: (g.tiles ?? []).filter(isAllowedHubTile),
  }));

  const known = new Set(groups.flatMap((g) => g.tiles.map((x) => x.id ?? x.to)));

  for (const dg of DEFAULT_LAYOUT.groups) {
    const missing = dg.tiles.filter((x) => isAllowedHubTile(x) && !known.has(x.id));
    if (missing.length === 0) continue;
    const target = groups.find((g) => g.id === dg.id);
    if (target) target.tiles.push(...missing.map((m) => ({ ...m })));
    else groups.push({ ...dg, tiles: missing.map((m) => ({ ...m })) });
  }

  const rawFavs = Array.isArray(s.favorites) ? s.favorites.filter((x): x is string => typeof x === "string") : [];
  const favorites = rawFavs.filter((favId) => {
    const lower = favId.toLowerCase();
    return (
      !REMOVED_ADMIN_ROUTES.has(favId) &&
      !lower.includes("124") &&
      !lower.includes("24.1") &&
      !lower.includes("final-approval") &&
      !lower.includes("mcq-generator")
    );
  });

  return {
    groups,
    favorites,
  };
}