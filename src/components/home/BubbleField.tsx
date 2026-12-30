import { useEffect, useRef } from "react";
import { buildField, drift, stepField, type Field } from "./answer-field";

const FRAME_MS = 1000 / 30;

/**
 * The answer-sheet field (see answer-field.ts) on a canvas that fills its section. It draws only
 * while it is on screen and holds still for people who ask for less motion. Decoration: hidden
 * from screen readers, and it never catches a press.
 */
export function BubbleField({ line, fill }: { line: string; fill: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The empty sheet is drawn once and copied on every frame.
    const sheet = document.createElement("canvas");
    let field: Field = { bubbles: new Float32Array(), groups: [], radius: 6 };
    let width = 0;
    let height = 0;

    const draw = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (sheet.width && sheet.height) ctx.drawImage(sheet, 0, 0);
      const scale = canvas.width / Math.max(1, width);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = fill;
      for (const g of field.groups) {
        if (g.fill <= 0) continue;
        ctx.globalAlpha = g.fill;
        ctx.beginPath();
        ctx.arc(g.ax, g.y, field.radius * (0.55 + 0.45 * g.fill), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      if (host.clientWidth === width && host.clientHeight === height) return;
      width = host.clientWidth;
      height = host.clientHeight;
      const scale = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = sheet.width = Math.round(width * scale);
      canvas.height = sheet.height = Math.round(height * scale);
      field = buildField(width, height);
      // Standing still, a few answers are already filled in.
      if (still) for (const [i, g] of field.groups.entries()) g.fill = i % 9 === 4 ? 1 : 0;
      const s = sheet.getContext("2d");
      if (s) {
        s.setTransform(scale, 0, 0, scale, 0, 0);
        s.strokeStyle = line;
        s.lineWidth = 1.25;
        s.beginPath();
        for (let i = 0; i < field.bubbles.length; i += 2) {
          const x = field.bubbles[i]!;
          const y = field.bubbles[i + 1]!;
          s.moveTo(x + field.radius, y);
          s.arc(x, y, field.radius, 0, Math.PI * 2);
        }
        s.stroke();
      }
      draw();
    };

    let pointer: { x: number; y: number; at: number } | null = null;
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top, at: performance.now() };
    };

    let frame = 0;
    let onScreen = false;
    let last = 0;
    const started = performance.now();
    const loop = (now: number) => {
      frame = 0;
      if (!onScreen || document.hidden) return;
      if (now - last >= FRAME_MS - 2) {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        const at = drift((now - started) / 1000);
        const active = pointer && now - pointer.at < 2500 ? pointer : null;
        const reach = Math.min(170, Math.max(90, width * 0.13));
        stepField(field.groups, active?.x ?? at.x * width, active?.y ?? at.y * height, reach, dt);
        draw();
      }
      frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (still || frame || !onScreen || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(loop);
    };

    resize();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    ro?.observe(host);
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            onScreen = !!entry?.isIntersecting;
            wake();
          });
    io?.observe(host);
    host.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      io?.disconnect();
      host.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [line, fill]);

  return <canvas ref={ref} className="aq-field" aria-hidden="true" />;
}
