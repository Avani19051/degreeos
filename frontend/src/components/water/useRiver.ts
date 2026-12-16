// Runs the river shader on a canvas. It draws only while it is on screen, and one still frame if motion is reduced.
import { useEffect, useRef } from "react";
import { MOTION } from "@/components/landing/motion";
import { FRAGMENT, RIPPLES, VERTEX } from "./riverShader";

export function useRiver() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, gl = canvas?.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!canvas || !gl) return; // the plain background stays
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) { console.warn("River shader:", gl.getShaderInfoLog(shader)); return; }
    }
    gl.linkProgram(program); gl.useProgram(program);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    const uSize = gl.getUniformLocation(program, "size"), uTime = gl.getUniformLocation(program, "time"), uMoon = gl.getUniformLocation(program, "moon"), uRipple = gl.getUniformLocation(program, "ripple");
    const ripples = new Float32Array(RIPPLES * 3).fill(-100);
    const moving = matchMedia(MOTION), born = performance.now() - 20_000;
    let next = 0, frame = 0, visible = true, scale = innerWidth < 768 ? 0.8 : 1, slow = 0, last = 0, lastDrop = 0, lastX = 0, lastY = 0;
    const clock = () => (performance.now() - born) / 1000;

    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uSize, canvas.width, canvas.height); gl.uniform1f(uTime, clock()); gl.uniform1f(uMoon, canvas.width > canvas.height ? 0.42 : 0.08); gl.uniform3fv(uRipple, ripples);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.ready = "true";
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // Slow machines get a smaller picture instead of a stutter.
      if (last && now - last > 30 && now - last < 400) { if (++slow > 25 && scale > 0.4) { scale *= 0.75; slow = 0; resize(); } } else slow = Math.max(0, slow - 1);
      last = now;
      draw();
    };
    const run = () => { cancelAnimationFrame(frame); last = 0; if (moving.matches && visible && !document.hidden) frame = requestAnimationFrame(loop); else draw(); };
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio, 1.5) * scale;
      canvas.width = Math.max(1, Math.round(width * k)); canvas.height = Math.max(1, Math.round(height * k));
      if (!moving.matches) draw();
    };
    const drop = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      if (e.clientY < box.top || e.clientY > box.bottom || !visible) return;
      const now = clock(), far = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      if (e.type === "pointermove" && (far < 26 || now - lastDrop < 0.09)) return;
      // Same camera as the shader: from the screen to a point on the water.
      const x = (e.clientX - box.left - box.width / 2) / box.height, y = (box.height / 2 - (e.clientY - box.top)) / box.height - 0.2;
      if (y > -0.03) return;
      ripples.set([x / -y, 1.05 / -y, now], next * 3);
      next = (next + 1) % RIPPLES; lastDrop = now; lastX = e.clientX; lastY = e.clientY;
    };
    const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
    const fit = new ResizeObserver(resize);
    resize(); run(); watch.observe(canvas); fit.observe(canvas);
    addEventListener("pointermove", drop, { passive: true }); addEventListener("pointerdown", drop, { passive: true });
    document.addEventListener("visibilitychange", run); moving.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame); watch.disconnect(); fit.disconnect();
      removeEventListener("pointermove", drop); removeEventListener("pointerdown", drop);
      document.removeEventListener("visibilitychange", run); moving.removeEventListener("change", run);
      gl.deleteProgram(program); gl.deleteBuffer(quad);
    };
  }, []);
  return ref;
}
