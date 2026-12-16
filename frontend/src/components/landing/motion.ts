// Landing-page motion: Lenis drives the scroll, GSAP reads it, Vanta paints the closing section.
// Visitors who ask for reduced motion get the finished page with none of this running.
import { useEffect, useLayoutEffect, useRef, type DependencyList, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);
export const MOTION = "(prefers-reduced-motion: no-preference)";
export { gsap, ScrollTrigger };

/** Smooth scroll for the whole page while it is mounted. One clock: GSAP's ticker runs Lenis. */
export function useSmoothScroll() {
  useEffect(() => {
    if (!matchMedia(MOTION).matches) return;
    const lenis = new Lenis({ duration: 1.1, anchors: true });
    const tick = (seconds: number) => lenis.raf(seconds * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); gsap.ticker.lagSmoothing(500, 33); lenis.destroy(); };
  }, []);
}

/** Run GSAP code inside `scope`. Everything it made is undone on unmount or when motion is turned off. */
export function useGsap(scope: RefObject<HTMLElement | null>, build: (root: HTMLElement) => void, deps: DependencyList) {
  useLayoutEffect(() => {
    const root = scope.current;
    if (!root) return;
    const media = gsap.matchMedia(root);
    media.add(MOTION, () => build(root));
    return () => media.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** The Vanta globe. three.js is only downloaded when the visitor gets close to it. */
export function useGlobe() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia(MOTION).matches) return;
    let effect: { destroy(): void } | undefined, gone = false;
    const start = () => Promise.all([import("three"), import("vanta/dist/vanta.globe.min")]).then(([THREE, vanta]) => {
      if (gone || !ref.current) return;
      const small = innerWidth < 768;
      const module = vanta as unknown as { default: ((o: object) => typeof effect) | { default: (o: object) => typeof effect } };
      const globe = typeof module.default === "function" ? module.default : module.default.default;
      effect = globe({
        el: ref.current, THREE, mouseControls: !small, touchControls: false, gyroControls: false, minHeight: 200, minWidth: 200,
        color: 0x10b981, color2: 0x5eead4, backgroundColor: 0x090d16, size: small ? 0.8 : 1.1, points: small ? 7 : 10, maxDistance: small ? 18 : 21, spacing: 16,
      });
      gsap.fromTo(ref.current, { opacity: 0 }, { opacity: 1, duration: 1.4, ease: "power1.out" });
    }).catch(() => { /* no WebGL: the section keeps its plain background */ });
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); start(); } }, { rootMargin: "600px" });
    if (ref.current) near.observe(ref.current);
    return () => { gone = true; near.disconnect(); effect?.destroy(); };
  }, []);
  return ref;
}
