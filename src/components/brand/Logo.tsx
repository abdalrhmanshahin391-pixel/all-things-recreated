/**
 * The AquaQBank mark: the head of the Aqua girl (components/aqua-girl), her hair falling like a
 * fountain. Drawn on its own, with fewer and fuller lines, so it still reads at the size of a bar.
 * Her outline is the colour of the text around it: ink on white, white on a photograph or the night.
 * The icons and the share picture in /public are drawn from the same shape.
 */
export function LogoMark({ size = "1.7em" }: { size?: number | string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-116 -117 176 176"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      style={{ flex: "none", overflow: "visible" }}
    >
      <path d={PLUME} stroke="currentColor" strokeWidth="16" />
      <path d={PLUME} fill="#2b6df0" />
      <path d={TIPS} fill="#9dbdff" />
      <path d="M-78 -46C-78 -70 -66 -90 -42 -92" stroke="#9dbdff" strokeWidth="6" />
      <path d={HEAD} stroke="currentColor" strokeWidth="16" />
      <path d={HEAD} fill="#fff" />
      <path d={HAIR} fill="#2b6df0" />
      <path d="M-38 -34C-30 -44 -18 -50 -6 -52" stroke="#9dbdff" strokeWidth="5" />
      <path d={BAND} stroke="#121117" strokeWidth="17" />
      <path d={BAND} stroke="#fff" strokeWidth="8" />
      <ellipse cx="-18" cy="9" rx="6.8" ry="9.8" fill="#121117" />
      <ellipse cx="20" cy="9" rx="6.8" ry="9.8" fill="#121117" />
      <path d="M-9 29C-4 35 6 35 11 29" stroke="#121117" strokeWidth="5.5" />
    </svg>
  );
}
const PLUME =
  "M6 -56C10 -88 -10 -109 -42 -107C-76 -104 -94 -74 -92 -42C-91 -22 -96 -6 -108 9C-92 11 -80 1 -75 -11C-74 3 -76 15 -84 28C-65 21 -55 0 -56 -20C-57 -46 -51 -65 -36 -69C-25 -72 -19 -66 -18 -56Z";
const TIPS =
  "M-92 -30C-84 -36 -78 -24 -70 -29C-64 -33 -60 -28 -56 -26C-54 0 -65 21 -84 28C-76 15 -74 3 -75 -11C-80 1 -92 11 -108 9C-96 -6 -92 -18 -92 -30Z";
const HEAD =
  "M0 -62C36 -62 55 -38 54 -7C53 29 32 50 0 50C-32 50 -53 29 -54 -7C-55 -38 -36 -62 0 -62Z";
const HAIR =
  "M-54 -7C-55 -38 -36 -62 0 -62C36 -62 55 -38 54 -7C54 6 51 18 46 27C44 10 46 -4 40 -10C30 -16 21 -24 17 -38C4 -22 -14 -14 -36 -11C-46 -6 -44 10 -46 27C-51 18 -54 6 -54 -7Z";
const BAND = "M-20 -62C-12 -66 2 -66 10 -61";

/** The mark and the name. Everything follows the size of its text, and the colour is the text's. */
export function Logo({
  size,
  color,
  name = "AquaQBank",
  mark = true,
  className = "",
}: {
  size?: number;
  color?: string;
  name?: string;
  mark?: boolean;
  className?: string;
}) {
  return (
    <span
      dir="ltr"
      className={`inline-flex select-none items-center ${className}`}
      style={{
        gap: "0.34em",
        paddingInlineEnd: "0.06em", // room for the last letter, which the tight spacing pulls in
        color,
        fontFamily: '"Inter", system-ui, sans-serif',
        fontSize: size,
        fontWeight: 700,
        lineHeight: 1,
        letterSpacing: "-0.045em",
        whiteSpace: "nowrap",
      }}
    >
      {mark && <LogoMark />}
      {name}
    </span>
  );
}
