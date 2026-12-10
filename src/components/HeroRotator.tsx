"use client";

import { useEffect, useState } from "react";

// Fin du titre de l'accueil qui s'efface lettre par lettre puis se réécrit (demande de Thierry du 10/12/2026).
const PHRASES = ["Quelqu’un décroche, toujours.", "Même quand vous êtes occupé.", "Et vous recevez le résumé."];
const TYPE_MS = 55, ERASE_MS = 30, HOLD_MS = 2600, GAP_MS = 350;

export function HeroRotator() {
  const [i, setI] = useState(0);
  const [n, setN] = useState(PHRASES[0].length);
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const full = PHRASES[i];
    let t: ReturnType<typeof setTimeout>;
    if (!erasing && n === full.length) t = setTimeout(() => setErasing(true), HOLD_MS);
    else if (erasing && n === 0) t = setTimeout(() => { setErasing(false); setI((i + 1) % PHRASES.length); }, GAP_MS);
    else t = setTimeout(() => setN(n + (erasing ? -1 : 1)), erasing ? ERASE_MS : TYPE_MS);
    return () => clearTimeout(t);
  }, [i, n, erasing]);

  return (
    <span className="rotator">
      {PHRASES.map((p) => <span key={p} className="rot-ghost" aria-hidden="true">{p}</span>)}
      <span className="rot-live" aria-hidden="true"><span className="rot-text">{PHRASES[i].slice(0, n)}</span><span className="rot-caret" /></span>
      <span className="sr-only">{PHRASES[0]}</span>
    </span>
  );
}
