// A number that glides to its new value when the inputs change. Screen readers get the final value only.
import { useEffect, useRef, useState } from "react";
import { gsap, MOTION } from "@/components/landing/motion";

export default function Count({ value, format }: { value: number; format: (v: number) => string }) {
  const [shown, setShown] = useState(value);
  const at = useRef({ v: value });
  useEffect(() => {
    if (!matchMedia(MOTION).matches) { at.current.v = value; setShown(value); return; }
    const tween = gsap.to(at.current, { v: value, duration: 0.6, ease: "power2.out", onUpdate: () => setShown(at.current.v), onComplete: () => setShown(value) });
    return () => { tween.kill(); };
  }, [value]);
  return <><span className="sr-only">{format(value)}</span><span aria-hidden>{format(shown)}</span></>;
}
