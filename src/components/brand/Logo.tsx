import { useId } from "react";

const BLUE = "#2b6df0";
const RING = "M30 5.5a24.5 24.5 0 1 0 .01 0z";
const LEG = "M38 32L52.5 60";
const LETTER_A = "M19.8 40L30 16.5L52.5 60";

/**
 * The AquaQBank mark: an A and a Q in one sign. The A stands inside the Q, and its long leg goes out
 * through the ring to be the tail of the Q. The A is blue. The ring takes the colour of the text around
 * it: ink on white, white on a photograph or the night.
 * The icons and the share picture in /public are drawn from the same shape.
 */
export function LogoMark({ size = "1.5em" }: { size?: number | string }) {
  const gap = useId();
  const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <mask id={gap} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
        <rect width="64" height="64" fill="#fff" />
        <path d={LEG} stroke="#000" strokeWidth="13" {...round} />
      </mask>
      <path d={RING} stroke="currentColor" strokeWidth="8" mask={`url(#${gap})`} />
      <path d="M23 34.2H38" stroke={BLUE} strokeWidth="5" />
      <path d={LETTER_A} stroke={BLUE} strokeWidth="7.2" {...round} />
    </svg>
  );
}

/** The mark and the name. Everything follows the size of its text, and the colour is the text's,
 * but the Q of the name is blue like the A of the mark. */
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
  const q = name.indexOf("Q");
  return (
    <span
      dir="ltr"
      className={`inline-flex select-none items-center ${className}`}
      style={{
        gap: "0.36em",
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
      {q < 0 ? (
        name
      ) : (
        <span>
          {name.slice(0, q)}
          <span style={{ color: BLUE }}>Q</span>
          {name.slice(q + 1)}
        </span>
      )}
    </span>
  );
}
