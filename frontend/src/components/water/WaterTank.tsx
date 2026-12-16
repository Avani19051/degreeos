// A tank of money. Full to the line means the degree's cost is covered. It drains while the student pays,
// and a tap refills it once they earn. The surface is a row of springs, so it sloshes and settles like water.
import { useEffect, useRef } from "react";
import { MOTION } from "@/components/landing/motion";

const COLUMNS = 72;
interface Drop { x: number; y: number; vx: number; vy: number; r: number }

export default function WaterTank({ level, line, flow, draining, label, className }: { level: number; line: number; flow: number; draining: boolean; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef({ level, line, flow, draining });
  want.current = { level, line, flow, draining };
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext("2d");
    if (!g) return;
    const height = new Float32Array(COLUMNS), speed = new Float32Array(COLUMNS), drops: Drop[] = [], bubbles: Drop[] = [];
    const moving = matchMedia(MOTION);
    let W = 0, H = 0, shown = want.current.level, tap = 0, frame = 0, visible = false, t = 0, last = 0;

    const step = (dt: number) => {
      const w = want.current;
      t += dt;
      const before = shown;
      shown += (w.level - shown) * Math.min(1, dt * 9);
      tap += (w.flow - tap) * Math.min(1, dt * 6);
      const surface = H * (1 - shown), at = Math.round(COLUMNS * 0.68);
      if (tap > 0.02 && surface > 12) for (let i = -2; i <= 2; i++) speed[(at + i)] += (2 - Math.abs(i)) * tap * (26 + 40 * Math.random()) * dt * 10; // the stream pushes the surface down
      if (w.draining) for (let i = -5; i <= 5; i++) speed[Math.round(COLUMNS * 0.3) + i] += (6 - Math.abs(i)) * 5 * dt * 8;
      if (Math.abs(shown - before) > 0.0004) speed[(Math.random() * COLUMNS) | 0] += (Math.random() - 0.5) * 60;
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < COLUMNS; i++) {
          const left = height[Math.max(0, i - 1)], right = height[Math.min(COLUMNS - 1, i + 1)];
          speed[i] += ((left + right - 2 * height[i]) * 620 - height[i] * 22) * (dt / 3);
          speed[i] *= 1 - 1.6 * (dt / 3);
        }
        for (let i = 0; i < COLUMNS; i++) height[i] = Math.max(-14, Math.min(14, height[i] + speed[i] * (dt / 3)));
      }
      if (tap > 0.05 && drops.length < 40 && Math.random() < tap * dt * 60) drops.push({ x: W * 0.68 + (Math.random() - 0.5) * 12, y: surface, vx: (Math.random() - 0.5) * 90, vy: -50 - Math.random() * 90 * tap, r: 0.8 + Math.random() * 1.6 });
      if (tap > 0.05 && bubbles.length < 26 && Math.random() < tap * dt * 26) bubbles.push({ x: W * 0.68 + (Math.random() - 0.5) * 26, y: Math.min(H - 4, surface + 18 + Math.random() * 46 * tap), vx: (Math.random() - 0.5) * 10, vy: -22 - Math.random() * 20, r: 0.8 + Math.random() * 2 });
      for (const d of drops) { d.vy += 420 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
      for (const b of bubbles) { b.x += (b.vx + Math.sin(t * 5 + b.r * 9) * 8) * dt; b.y += b.vy * dt; }
      for (let i = drops.length - 1; i >= 0; i--) if (drops[i].y > surface + 3 && drops[i].vy > 0) drops.splice(i, 1);
      for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].y < surface + 3) bubbles.splice(i, 1);
    };

    const surfaceAt = (i: number, phase: number, size: number) => H * (1 - shown) + height[i] + Math.sin(i * 0.17 + t * 1.7 + phase) * size + Math.sin(i * 0.31 - t * 1.1 + phase * 2) * size * 0.5;
    const body = (phase: number, size: number, dy: number) => {
      g.beginPath(); g.moveTo(0, H);
      for (let i = 0; i < COLUMNS; i++) g.lineTo((i / (COLUMNS - 1)) * W, surfaceAt(i, phase, size) + dy);
      g.lineTo(W, H); g.closePath();
    };
    const draw = () => {
      g.clearRect(0, 0, W, H);
      const surface = H * (1 - shown), wet = shown > 0.004;
      if (tap > 0.02) { // the stream: width follows the extra pay that year
        const x = W * 0.68, half = 1.2 + tap * 7, fall = g.createLinearGradient(x - half, 0, x + half, 0);
        fall.addColorStop(0, "rgba(94,234,212,.55)"); fall.addColorStop(0.45, "rgba(224,255,247,.95)"); fall.addColorStop(1, "rgba(20,160,140,.7)");
        g.fillStyle = fall; g.beginPath(); g.moveTo(x - half * 1.25, 0);
        for (let y = 0; y <= surface + 8; y += 6) g.lineTo(x - half * (1.25 - 0.35 * Math.min(1, y / 60)) + Math.sin(y * 0.09 - t * 16) * 0.7, y);
        for (let y = surface + 8; y >= 0; y -= 6) g.lineTo(x + half * (1.25 - 0.35 * Math.min(1, y / 60)) + Math.sin(y * 0.11 - t * 14 + 2) * 0.7, y);
        g.closePath(); g.fill();
      }
      if (wet) {
        body(2.1, 2.4, -3); g.fillStyle = "rgba(45,212,191,.28)"; g.fill();
        const deep = g.createLinearGradient(0, surface, 0, H);
        deep.addColorStop(0, "rgba(45,212,191,.86)"); deep.addColorStop(0.3, "rgba(15,138,125,.9)"); deep.addColorStop(1, "rgba(6,58,66,.96)");
        body(0, 1.6, 0); g.fillStyle = deep; g.fill();
        g.save(); body(0, 1.6, 0); g.clip(); // light moving through the water
        g.globalCompositeOperation = "lighter";
        g.lineWidth = 1.2;
        for (let k = 0; k < 5; k++) { // faint bands drifting with the current
          const y = surface + 12 + k * 17, a = 0.16 * (1 - k / 5);
          g.strokeStyle = `rgba(190,255,240,${a})`; g.beginPath();
          for (let x = 0; x <= W; x += 6) g.lineTo(x, y + Math.sin(x * 0.045 + t * (1.1 - k * 0.12) + k * 1.9) * (3.5 + k) + Math.sin(x * 0.11 - t * 0.8 + k) * 1.4);
          g.stroke();
        }
        g.fillStyle = "rgba(214,255,246,.5)";
        for (const b of bubbles) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
        g.restore();
        g.beginPath(); for (let i = 0; i < COLUMNS; i++) g.lineTo((i / (COLUMNS - 1)) * W, surfaceAt(i, 0, 1.6)); g.strokeStyle = "rgba(214,255,246,.85)"; g.lineWidth = 1.5; g.stroke();
      }
      g.fillStyle = "rgba(190,255,240,.9)";
      for (const d of drops) { g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); }
      const y = H * (1 - want.current.line);
      g.setLineDash([5, 4]); g.strokeStyle = "rgba(248,250,252,.75)"; g.lineWidth = 1.25; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
    };

    const loop = (now: number) => { frame = requestAnimationFrame(loop); const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016; last = now; step(dt); draw(); };
    const run = () => { cancelAnimationFrame(frame); last = 0; if (moving.matches && visible && !document.hidden) frame = requestAnimationFrame(loop); else { shown = want.current.level; tap = want.current.flow; draw(); } };
    redraw.current = () => { if (!moving.matches) run(); };
    const fit = new ResizeObserver(() => {
      const box = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio);
      W = box.width; H = box.height; canvas.width = W * k; canvas.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); draw();
    });
    const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    fit.observe(canvas); watch.observe(canvas);
    document.addEventListener("visibilitychange", run); moving.addEventListener("change", run);
    return () => { cancelAnimationFrame(frame); fit.disconnect(); watch.disconnect(); document.removeEventListener("visibilitychange", run); moving.removeEventListener("change", run); };
  }, []);
  useEffect(() => redraw.current(), [level, line, flow]);
  return <canvas ref={ref} role="img" aria-label={label} className={className} data-testid="water-tank" />;
}
