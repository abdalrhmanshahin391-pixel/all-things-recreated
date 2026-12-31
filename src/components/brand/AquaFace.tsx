/**
 * Everyone's picture in the bar is Aqua: her face and shoulders in a circle, drawn once and still.
 * The same hand as the mark (Logo.tsx) and the moving girl (components/aqua-girl), with her
 * ponytail held closer, so the face fills the circle at the size of a button.
 */
export function AquaFace({ size = 38, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-98 -106 172 172"
      fill="none"
      stroke="#121117"
      strokeWidth="7"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
      style={{ flex: "none", display: "block", borderRadius: "50%", background: "#cfe0ff" }}
    >
      <path d={SCRUBS} fill="#fff" />
      <path d="M-16 50L0 70L16 50" />
      <path d={PLUME} fill="#2b6df0" />
      <path d={TIPS} fill="#9dbdff" />
      <path d="M-61 -44C-62 -64 -52 -80 -34 -84" stroke="#9dbdff" strokeWidth="6" />
      <path d={HEAD} fill="#fff" />
      <path d={HAIR} fill="#2b6df0" />
      <path d="M-38 -33C-30 -44 -18 -50 -5 -52" stroke="#9dbdff" strokeWidth="5" />
      <path d="M28 -46C35 -41 40 -34 43 -26" stroke="#9dbdff" strokeWidth="5" />
      <path d={BAND} strokeWidth="17" />
      <path d={BAND} stroke="#fff" strokeWidth="8" />
      <ellipse cx="-31" cy="25" rx="8" ry="5" fill="#bcd3ff" stroke="none" />
      <ellipse cx="33" cy="25" rx="8" ry="5" fill="#bcd3ff" stroke="none" />
      <path d="M-25 -7C-21 -10 -16 -10 -12 -8M14 -8C18 -10 23 -10 27 -7" strokeWidth="4" />
      <ellipse cx="-18" cy="10" rx="6" ry="8.6" fill="#121117" stroke="none" />
      <ellipse cx="20" cy="10" rx="6" ry="8.6" fill="#121117" stroke="none" />
      <circle cx="-16" cy="7" r="2.2" fill="#fff" stroke="none" />
      <circle cx="22" cy="7" r="2.2" fill="#fff" stroke="none" />
      <path d="M-9 28C-4 35 6 35 11 28" strokeWidth="5" />
    </svg>
  );
}

const SCRUBS = "M-58 90C-58 62 -40 50 -16 50L16 50C40 50 58 62 58 90Z";
const PLUME =
  "M4 -58C6 -84 -10 -99 -34 -98C-63 -96 -79 -72 -78 -44C-77 -26 -80 -12 -90 2C-78 3 -69 -3 -64 -11C-63 1 -65 11 -71 21C-55 15 -47 -1 -48 -19C-49 -42 -46 -60 -34 -65C-25 -69 -19 -65 -16 -57Z";
const TIPS =
  "M-78 -34C-72 -39 -67 -29 -61 -33C-56 -36 -52 -31 -48 -28C-46 -4 -53 14 -71 21C-65 11 -63 1 -64 -11C-69 -3 -78 3 -90 2C-80 -12 -77 -24 -78 -34Z";
const HEAD =
  "M0 -62C36 -62 55 -38 54 -7C53 29 32 50 0 50C-32 50 -53 29 -54 -7C-55 -38 -36 -62 0 -62Z";
const HAIR =
  "M-54 -7C-55 -38 -36 -62 0 -62C36 -62 55 -38 54 -7C54 6 51 18 46 27C44 10 46 -4 40 -10C30 -16 21 -24 17 -38C4 -22 -14 -14 -36 -11C-46 -6 -44 10 -46 27C-51 18 -54 6 -54 -7Z";
const BAND = "M-20 -62C-12 -66 2 -66 10 -61";
