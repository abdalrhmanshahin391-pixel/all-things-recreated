/** The site's name across a sheet, very light, so that a page cut out of a summary still says where it is from. */
export function watermarkBackground(siteName: string, opacity = 0.05) {
  const text = (siteName || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;");
  const svg = `
<svg xmlns='http://www.w3.org/2000/svg' width='560' height='420' viewBox='0 0 560 420'>
  <g transform='rotate(-28 280 210)' fill='#121117' fill-opacity='${opacity}' font-family='Inter, system-ui, sans-serif' font-weight='700' font-size='23' letter-spacing='-0.8'>
    <text x='200' y='216'>${text}</text>
  </g>
</svg>`.trim();
  const enc = encodeURIComponent(svg).replace(/'/g, "%27").replace(/"/g, "%22");
  return `url("data:image/svg+xml;charset=utf-8,${enc}")`;
}
