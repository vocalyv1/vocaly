"use client";

import { useEffect } from "react";

// Apparition douce des blocs [data-reveal] au défilement. Sans JavaScript, tout reste visible.
export function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -10% 0px" },
    );
    els.forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return; // déjà à l'écran : pas d'animation
      el.classList.add("pre");
      io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  return null;
}
