/**
 * The AquaQBank mark: a drop of water laid on its side, whose point is the tail of a Q.
 * One colour, taken from the text around it. The icons in /public are drawn from the same shape.
 */
export function LogoMark({ size = "1.28em" }: { size?: number | string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <path
        fillRule="evenodd"
        d="M16 1a15 15 0 0 1 15 15v12.5a2.5 2.5 0 0 1-2.5 2.5H16a15 15 0 0 1 0-30Zm0 8a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z"
      />
    </svg>
  );
}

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
        gap: "0.38em",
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
