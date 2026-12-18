"use client";

import { useEffect } from "react";

// One listener for the whole page: main buttons lean toward the pointer (magnetic button),
// cards and stat tiles tilt with how fast the pointer crosses them (velocity tilt). Off for reduced motion and touch.
export default function Motion() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let magnet: HTMLElement | null = null, tilt: HTMLElement | null = null, settle: ReturnType<typeof setTimeout> | undefined;
    const reset = (el: HTMLElement | null) => { if (el) el.style.transform = ""; };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const t = e.target as Element;
      const m = t.closest<HTMLElement>(".btn.primary:not(:disabled)");
      if (m !== magnet) { reset(magnet); magnet = m; }
      if (m) {
        const r = m.getBoundingClientRect();
        m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      }
      const c = t.closest<HTMLElement>(".card, button.stat");
      if (c !== tilt) { reset(tilt); tilt = c; }
      if (c) {
        const deg = Math.max(-3, Math.min(3, e.movementX * 0.35));
        c.style.transform = `rotate(${deg}deg)`;
        clearTimeout(settle); settle = setTimeout(() => reset(c), 120);
      }
    };
    const leave = () => { reset(magnet); reset(tilt); magnet = tilt = null; };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); clearTimeout(settle); };
  }, []);
  return null;
}
