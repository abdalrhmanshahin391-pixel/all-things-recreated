import { useEffect, useId, useRef } from "react";

/**
 * The end of every page: the site's name in large pale letters, and the stethoscope somebody left
 * on them. Its tube runs through the letters, over some and behind others, and its head rests on
 * the Q, for the question. While it is on the screen a heartbeat goes from the Q to the ear pieces
 * (site-footer.css); with reduced motion it only lies there.
 * The letters are Inter Bold's own outlines, so the tube always meets them in the same place.
 */
export function FooterStethoscope() {
  const art = useRef<SVGSVGElement>(null);
  const over = useId();

  useEffect(() => {
    const svg = art.current;
    if (!svg) return;
    const watch = new IntersectionObserver(([entry]) => {
      svg.toggleAttribute("data-live", entry.isIntersecting);
    });
    watch.observe(svg);
    return () => watch.disconnect();
  }, []);

  const tube = (
    <>
      <path className="sf-tube" d={TUBE} />
      <path className="sf-beat" d={TUBE} pathLength={100} />
    </>
  );

  return (
    <svg
      ref={art}
      className="sf-art"
      viewBox="0 26 1240 298"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={over}>
        {OVER.map(([x, y, width, height]) => (
          <rect key={x} x={x} y={y} width={width} height={height} />
        ))}
      </clipPath>
      {tube}
      {LETTERS.map((d) => (
        <path key={d} className="sf-letter" d={d} />
      ))}
      <g clipPath={`url(#${over})`}>{tube}</g>

      <g transform="translate(630 217)">
        <g transform="rotate(-29)">
          <path className="sf-ink" d="M-10 -52V-76A10 10 0 0 1 10 -76V-52" />
        </g>
        <circle className="sf-ink" r="53" />
        <circle className="sf-ring" r="40" />
        <path className="sf-line" d="M-22 -9A24 24 0 0 1 -8 -22" />
      </g>

      <g transform="translate(894 130) rotate(83)">
        {[1, -1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path className="sf-tube" d="M0 8C0 -14 21 -22 25 -46" />
            <path className="sf-line" d="M25 -46C32 -72 57 -84 59 -128C60 -156 50 -172 30 -180" />
            <path className="sf-grip" d="M22 -36L27 -56" />
            <ellipse
              className="sf-ink"
              cx="21"
              cy="-183"
              rx="12"
              ry="8.5"
              transform="rotate(24 21 -183)"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** From the ear pieces, through the letters, to the head on the Q. */
const TUBE =
  "M888 131C858 135 834 146 814 164C792 184 796 212 782 240C768 266 740 281 712 284C680 287 650 289 616 284C576 278 548 268 516 261C486 255 472 276 440 266C406 254 394 230 358 230C320 230 306 260 270 260C236 260 226 228 192 228C152 228 128 282 92 282C60 282 58 252 70 230C78 214 80 190 80 160C80 116 74 88 104 84C146 78 160 164 226 166C286 168 342 124 330 82C322 52 278 50 272 86C266 128 330 168 408 168C480 168 510 98 560 104C584 107 592 134 599 162";

/** Where the tube passes in front of the letters; everywhere else it is behind them. */
const OVER = [
  [92, 240, 60, 60],
  [358, 205, 62, 60],
  [790, 110, 76, 78],
  [556, 96, 60, 84],
];

const LETTERS = [
  // A
  "M0 300L37.9 300L50.3 261.1L109.7 261.1L122.7 300L160.7 300L102.1 132.6L57.2 132.6M58.9 234.3L63.7 219.2C68.7 202.4 73.7 182.5 79.3 159.5C85.1 182.3 90.4 202.1 95.8 219.2L100.9 234.3",
  // q
  "M281.2 347L281.2 174.4L248.1 174.4L248.1 195.5L246.4 195.5C241.9 185.5 232 172.9 210.7 172.9C182.8 172.9 159.7 194.5 159.7 237.4C159.7 279.2 181.9 302.1 210.9 302.1C231.4 302.1 241.8 290 246.4 279.9L247.5 279.9L247.5 347M221.3 275.1C203.7 275.1 194.3 259.5 194.3 237.3C194.3 215.3 203.5 199.8 221.3 199.8C238.6 199.8 248.2 214.5 248.2 237.3C248.2 260 238.4 275.1 221.3 275.1",
  // u
  "M342.9 301.6C362 301.6 374.8 291.7 381.9 273.9L382.3 300L414.2 300L414.2 174.4L380.4 174.4L380.4 247.1C380.4 263.7 370.3 273.4 356 273.4C341.9 273.4 333.3 264.1 333.3 248.4L333.3 174.4L299.6 174.4L299.6 254.3C299.6 283.7 316.8 301.6 342.9 301.6",
  // a
  "M467.5 302.5C486.1 302.5 498.2 294.3 504.3 282.6L505.4 282.6L505.4 300L537.3 300L537.3 215.4C537.3 185 511 172.9 484.1 172.9C456 172.9 435.8 185.3 429.4 207.1L460.2 212.3C462.9 204.2 470.9 197.8 483.9 197.8C496.5 197.8 503.6 203.9 503.6 214.5L503.6 215.1C503.6 223.3 494.7 224.2 473.2 226.3C448.4 228.7 425.8 236.8 425.8 264.8C425.8 289.7 443.6 302.5 467.5 302.5M477.1 278.8C466 278.8 458.1 273.7 458.1 263.9C458.1 253.8 466.4 249 478.9 247.2C486.3 246.2 499.7 244.4 503.8 241.5L503.8 255.1C503.8 268.3 492.8 278.8 477.1 278.8",
  // Q
  "M629.9 302.2C640.8 302.2 650.9 300.3 660.2 296.7L674 313.9L706 313.9L681.8 283.5C698 268.9 708 246.1 708 216.4C708 161.7 674.3 130.4 629.9 130.4C585.6 130.4 551.9 161.7 551.9 216.4C551.9 270.8 585.6 302.2 629.9 302.2M619.4 242.5L640.7 270.6C637.4 271.4 633.8 271.8 629.9 271.8C604 271.8 586.7 252.3 586.7 216.4C586.7 180.5 604 160.8 629.9 160.8C655.9 160.8 673.2 180.4 673.2 216.4C673.2 234.7 668.7 248.8 660.8 258.1L648.7 242.5",
  // B
  "M724.8 300L795.5 300C833.2 300 853 280.3 853 253.8C853 229 835.2 214.2 816.4 213.3L816.4 211.6C833.6 207.8 846.5 195.5 846.5 175.7C846.5 150.6 827.9 132.6 791.2 132.6L724.8 132.6M759.1 271.8L759.1 226.4L789.6 226.4C806.8 226.4 817.7 236.5 817.7 250.6C817.7 263.3 808.9 271.8 788.7 271.8M759.1 203L759.1 160.6L786.8 160.6C802.9 160.6 811.8 168.9 811.8 181.2C811.8 194.6 800.9 203 786.2 203",
  // a
  "M900.9 302.5C919.5 302.5 931.6 294.3 937.7 282.6L938.8 282.6L938.8 300L970.7 300L970.7 215.4C970.7 185 944.4 172.9 917.4 172.9C889.4 172.9 869.1 185.3 862.7 207.1L893.6 212.3C896.3 204.2 904.3 197.8 917.3 197.8C929.9 197.8 937 203.9 937 214.5L937 215.1C937 223.3 928.1 224.2 906.6 226.3C881.8 228.7 859.2 236.8 859.2 264.8C859.2 289.7 877 302.5 900.9 302.5M910.5 278.8C899.4 278.8 891.5 273.7 891.5 263.9C891.5 253.8 899.8 249 912.3 247.2C919.7 246.2 933.1 244.4 937.2 241.5L937.2 255.1C937.2 268.3 926.2 278.8 910.5 278.8",
  // n
  "M1022.8 227.3C1022.8 210.7 1032.8 201 1047.2 201C1061.3 201 1069.9 210.4 1069.9 226L1069.9 300L1103.5 300L1103.5 220.1C1103.5 190.7 1086.5 172.9 1060.4 172.9C1041.1 172.9 1028.4 182.8 1021.3 200.4L1020.9 174.4L989.1 174.4L989.1 300L1022.8 300",
  // k
  "M1121.9 300L1155.6 300L1155.6 259.7L1165.3 248.8L1200.4 300L1240 300L1190.7 228.9L1237.6 174.4L1198.7 174.4L1157.6 222.7L1155.6 222.7L1155.6 132.6L1121.9 132.6",
];
