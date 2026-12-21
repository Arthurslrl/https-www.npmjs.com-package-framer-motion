/* Taille réelle d'un élément, suivie par ResizeObserver : les graphiques se
   dessinent à la place dont ils disposent, pas à la largeur de l'écran. */
import { useLayoutEffect, useRef, useState } from "react";

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = (w: number, h: number) => setSize((s) => (s.w === Math.round(w) && s.h === Math.round(h) ? s : { w: Math.round(w), h: Math.round(h) }));
    const ro = new ResizeObserver(([e]) => set(e.contentRect.width, e.contentRect.height));
    ro.observe(el);
    const r = el.getBoundingClientRect();
    set(r.width, r.height);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}
