import type { ReactNode } from "react";
import { ICONS, type HubTile } from "@/lib/admin-hub-defaults";

/*
 * A small drawing for every admin tool, with the water girl's pen: ink lines, blue, and blue's light.
 * In a 64 by 64 frame; the line's width and colour come from .ah-pic (admin-home.css).
 */
const BLUE = "#2b6df0",
  LIGHT = "#a9c5ff",
  WHITE = "#ffffff",
  INK = "#121117";

const person = (x: number, y: number, fill: string, s = 1) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-12 20 C-12 6 12 6 12 20Z" fill={fill} />
    <circle cy={-3} r={7} fill={WHITE} />
  </g>
);
const cap = (
  <>
    <path d="M17 31 V43 C24 50 40 50 47 43 V31" fill={LIGHT} />
    <path d="M6 26 L32 14 L58 26 L32 38Z" fill={BLUE} />
    <path d="M52 29 V42" fill="none" />
    <circle cx={52} cy={45} r={2.6} fill={BLUE} />
  </>
);

const PICTURES: Record<string, ReactNode> = {
  /* ---- Appearance ---- */
  "/admin/theme": (
    <>
      <path
        d="M32 10 C17 10 8 20 8 32 C8 45 18 54 30 54 C36 54 36 49 34 46 C32 42 35 39 40 39 H46 C52 39 56 35 56 30 C56 18 46 10 32 10Z"
        fill={WHITE}
      />
      <circle cx={20} cy={29} r={4} fill={BLUE} />
      <circle cx={31} cy={20} r={4} fill={LIGHT} />
      <circle cx={43} cy={25} r={4} fill={INK} />
    </>
  ),
  "/admin/navigation": (
    <>
      <circle cx={32} cy={32} r={23} fill={WHITE} />
      <path d="M43 21 L36 36 L28 28Z" fill={BLUE} />
      <path d="M21 43 L36 36 L28 28Z" fill={LIGHT} />
    </>
  ),
  "/admin/about": (
    <>
      <path d="M8 14 H56 V44 H32 L21 54 V44 H8Z" fill={WHITE} />
      <path d="M32 27 V36" fill="none" />
      <circle cx={32} cy={21} r={2.4} fill={BLUE} />
    </>
  ),
  "/admin/inbox": (
    <>
      <rect x={7} y={15} width={48} height={36} rx={5} fill={WHITE} />
      <path d="M8 19 L31 36 L54 19" fill={LIGHT} />
      <circle cx={53} cy={17} r={7} fill={BLUE} />
    </>
  ),
  /* ---- Courses ---- */
  "/admin/courses": (
    <>
      <path d="M32 18 C25 12 15 11 7 13 V47 C15 45 25 46 32 52Z" fill={WHITE} />
      <path d="M32 18 C39 12 49 11 57 13 V47 C49 45 39 46 32 52Z" fill={LIGHT} />
      <path d="M42 11 V29 L46.500 25 L51 29 V12" fill={BLUE} />
    </>
  ),
  "/admin/questions": (
    <>
      <rect x={10} y={9} width={34} height={46} rx={5} fill={WHITE} />
      <path d="M18 21 H35 M18 31 H31 M18 41 H27" fill="none" />
      <circle cx={45} cy={43} r={11} fill={BLUE} />
      <path d="M45 37.500 V48.500 M39.500 43 H50.500" fill="none" stroke={WHITE} />
    </>
  ),
  "/admin/question-bank": (
    <>
      <rect x={9} y={14} width={12} height={38} rx={2} fill={BLUE} />
      <rect x={21} y={20} width={12} height={32} rx={2} fill={WHITE} />
      <path d="M35.500 19 L46 16 L55 49 L44.500 52Z" fill={LIGHT} />
      <path d="M6 53 H58" fill="none" />
    </>
  ),
  "/admin/packages": (
    <>
      <path d="M9 22 L32 11 L55 22 V44 L32 55 L9 44Z" fill={LIGHT} />
      <path d="M9 22 L32 33 L55 22 L32 11Z" fill={WHITE} />
      <path d="M32 33 V55" fill="none" />
      <path d="M20 16.500 L43 27.500 V36" fill="none" stroke={BLUE} />
    </>
  ),
  /* ---- Content ---- */
  "/admin/committee": (
    <>
      <path d="M7 17 H25 L30 23 H57 V51 H7Z" fill={BLUE} />
      <rect x={15} y={12} width={32} height={22} rx={2} fill={WHITE} />
      <path d="M7 29 H57 V51 H7Z" fill={LIGHT} />
    </>
  ),
  "/admin/committee-log": (
    <>
      <circle cx={33} cy={33} r={21} fill={WHITE} />
      <path d="M33 21 V34 L42 39" fill="none" stroke={BLUE} />
      <path d="M8 15 L13 26 L24 23" fill="none" />
    </>
  ),
  "/committee/manage-team": (
    <>
      {person(17, 30, LIGHT, 0.85)}
      {person(47, 30, LIGHT, 0.85)}
      {person(32, 31, BLUE, 1.1)}
    </>
  ),
  "/admin/universities": cap,
  "/admin/legal": (
    <>
      <path d="M13 8 H41 L51 18 V56 H13Z" fill={WHITE} />
      <path d="M41 8 V18 H51" fill={LIGHT} />
      <path d="M21 25 H42 M21 33 H42" fill="none" />
      <path d="M21 46 C25 38 28 49 32 43 C34 40 36 47 42 44" fill="none" stroke={BLUE} />
    </>
  ),
  /* ---- People ---- */
  "/admin/people": (
    <>
      <rect x={9} y={34} width={11} height={19} rx={2} fill={LIGHT} />
      <rect x={26} y={24} width={11} height={29} rx={2} fill={WHITE} />
      <rect x={43} y={12} width={11} height={41} rx={2} fill={BLUE} />
    </>
  ),
  "/admin/users": (
    <>
      {person(25, 30, BLUE, 1.25)}
      <circle cx={47} cy={22} r={7} fill={LIGHT} />
      <path d="M47 29 V47 M47 39 H53 M47 46 H52" fill="none" />
    </>
  ),
  "/admin/support": (
    <>
      <circle cx={32} cy={32} r={23} fill={WHITE} />
      <path
        d="M21 12 L28 25 H36 L43 12 C36 8 28 8 21 12Z M21 52 L28 39 H36 L43 52 C36 56 28 56 21 52Z"
        fill={BLUE}
      />
      <circle cx={32} cy={32} r={9} fill={LIGHT} />
    </>
  ),
  "/admin/recalls": (
    <>
      <rect x={10} y={13} width={36} height={43} rx={5} fill={WHITE} />
      <rect x={19} y={7} width={18} height={11} rx={3} fill={LIGHT} />
      <path d="M18 28 H35 M18 37 H28" fill="none" />
      <path d="M29 49 L32 39 L50 21 L57 28 L39 46Z" fill={BLUE} />
    </>
  ),
  "/admin/question-reports": (
    <>
      <path d="M15 9 V56" fill="none" />
      <path d="M15 12 C25 6 34 18 52 11 V35 C34 42 25 30 15 36Z" fill={BLUE} />
      <path d="M33 18 V25" fill="none" stroke={WHITE} />
      <circle cx={33} cy={30.5} r={1} fill={WHITE} stroke={WHITE} />
    </>
  ),
  "/admin/devices": (
    <>
      <rect x={17} y={6} width={30} height={52} rx={6} fill={WHITE} />
      <path d="M17 14 H47 V47 H17Z" fill={LIGHT} />
      <path d="M25 31 L30 36 L40 25" fill="none" stroke={BLUE} />
    </>
  ),
  "/admin/content-protection": (
    <>
      <path d="M32 7 L53 15 V31 C53 44 44 52 32 57 C20 52 11 44 11 31 V15Z" fill={BLUE} />
      <rect x={23} y={29} width={18} height={14} rx={3} fill={WHITE} />
      <path d="M26 29 V25 C26 17 38 17 38 25 V29" fill="none" stroke={WHITE} />
    </>
  ),
  "/admin/coupons": (
    <>
      <path d="M6 18 H58 V27 C52 27 52 37 58 37 V46 H6 V37 C12 37 12 27 6 27Z" fill={LIGHT} />
      <path d="M26 39 L40 25" fill="none" />
      <circle cx={27} cy={26} r={3} fill={BLUE} />
      <circle cx={39} cy={38} r={3} fill={BLUE} />
    </>
  ),
  "/admin/notifications": (
    <>
      <path d="M26 49 C27 57 37 57 38 49Z" fill={LIGHT} />
      <path d="M10 48 C17 41 15 33 17 25 C20 8 44 8 47 25 C49 33 47 41 54 48Z" fill={WHITE} />
      <circle cx={47} cy={16} r={8} fill={BLUE} />
    </>
  ),
  /* ---- Tools ---- */
  "/admin/backups": (
    <>
      <path d="M11 24 H53 V54 H11Z" fill={LIGHT} />
      <rect x={7} y={11} width={50} height={13} rx={3} fill={BLUE} />
      <path d="M25 34 H39" fill="none" />
    </>
  ),
  "/admin/transfer": (
    <>
      <path d="M22 41 L11 45 L14 32 L23 27 M37 42 L32 54 L45 50 L48 40" fill={LIGHT} />
      <path d="M21 39 C23 23 34 9 54 9 C54 29 41 40 25 43Z" fill={WHITE} />
      <circle cx={40} cy={23} r={5} fill={BLUE} />
      <path d="M17 48 L10 55" fill="none" stroke={BLUE} />
    </>
  ),
  "/admin/servers": (
    <>
      <rect x={9} y={10} width={46} height={19} rx={5} fill={WHITE} />
      <rect x={9} y={35} width={46} height={19} rx={5} fill={LIGHT} />
      <path d="M31 19.500 H45 M31 44.500 H45" fill="none" />
      <circle cx={19} cy={19.5} r={2.6} fill={BLUE} />
      <circle cx={19} cy={44.5} r={2.6} fill={BLUE} />
    </>
  ),
  "/admin/database": (
    <>
      <path d="M12 16 V48 C12 58 52 58 52 48 V16Z" fill={WHITE} />
      <path d="M12 27 C12 37 52 37 52 27 V38 C52 48 12 48 12 38Z" fill={BLUE} />
      <ellipse cx={32} cy={16} rx={20} ry={7.5} fill={LIGHT} />
    </>
  ),
};

/** The tool's own drawing; one added by hand in Edit layout has its chosen icon. */
export function ToolPicture({ tile }: { tile: HubTile }) {
  const own = PICTURES[tile.to];
  if (own)
    return (
      <svg className="ah-pic" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        {own}
      </svg>
    );
  const Icon = ICONS[tile.icon] ?? ICONS.Star!;
  return <Icon className="ah-icon" aria-hidden="true" />;
}
