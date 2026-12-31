/** The site's name across a sheet, very light, so that a page cut out of a summary still says where it is from. */
export function watermarkBackground(siteName: string, opacity = 0.045) {
  const text = (siteName || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;");
  const svg = `
<svg xmlns='http://www.w3.org/2000/svg' width='420' height='260' viewBox='0 0 420 260'>
  <g transform='rotate(-28 210 130)' fill='#121117' fill-opacity='${opacity}' font-family='Inter, system-ui, sans-serif' font-weight='700' font-size='23' letter-spacing='-0.8'>
    <text x='10' y='80'>${text}</text>
    <text x='210' y='200'>${text}</text>
  </g>
</svg>`.trim();
  const enc = encodeURIComponent(svg).replace(/'/g, "%27").replace(/"/g, "%22");
  return `url("data:image/svg+xml;charset=utf-8,${enc}")`;
}
