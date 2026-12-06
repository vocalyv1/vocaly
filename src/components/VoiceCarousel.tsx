"use client";

import { useEffect, useRef, useState } from "react";
import { VOICES, type Voice } from "@/lib/agent/voices";
import { play as sfx } from "@/components/app/sound";

// Choix de la voix : un agent à la fois, avec son visage, et des flèches pour passer au suivant.
// Le nom géant en fond, la carte centrale nette et les voisines floutées donnent une identité à chaque voix.
export function VoiceCarousel({ value, onChange, showcase = false, extra = [] }: { value: string; onChange: (id: string) => void; showcase?: boolean; extra?: Voice[] }) {
  // Voix personnelle du client (si elle existe) en tête de liste, puis les voix Vocaly.
  const LIST = [...extra, ...VOICES];
  const start = Math.max(0, LIST.findIndex((v) => v.id === value));
  const [i, setI] = useState(start);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const n = LIST.length;
  const at = (k: number) => LIST[((k % n) + n) % n];
  const v = at(i);

  useEffect(() => () => audio.current?.pause(), []);

  function go(step: number) {
    audio.current?.pause();
    setPlaying(false);
    const next = (((i + step) % n) + n) % n;
    setI(next);
    onChange(LIST[next].id);
    try { sfx("tick"); } catch {}
  }

  function listen() {
    if (playing) { audio.current?.pause(); setPlaying(false); return; }
    audio.current?.pause();
    const a = new Audio(v.previewUrl);
    audio.current = a;
    a.onended = () => setPlaying(false);
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }

  return (
    <div
      className="voice-carousel relative select-none overflow-hidden rounded-3xl bg-perle/60 px-2 pb-6 pt-4"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } if (e.key === "ArrowRight") { e.preventDefault(); go(1); } }}
      aria-roledescription="carrousel" aria-label="Choix de la voix de l'agent"
    >
      <p key={`n${v.id}`} aria-hidden className="vc-name pointer-events-none absolute inset-x-0 top-2 text-center text-[clamp(3rem,12vw,6.5rem)] font-extrabold uppercase leading-none tracking-tight text-noir/[0.06]">
        {v.label}
      </p>

      <div className="relative mx-auto mt-8 flex h-56 items-center justify-center sm:h-64">
        {[-1, 1].map((d) => (
          <button key={d} type="button" onClick={() => go(d)} aria-label={`Voix ${d < 0 ? "précédente" : "suivante"} : ${at(i + d).label}`}
            className={`vc-side absolute top-1/2 hidden h-40 w-40 overflow-hidden rounded-2xl sm:block ${d < 0 ? "left-[8%]" : "right-[8%]"}`}>
            <Portrait voice={at(i + d)} />
          </button>
        ))}
        <div key={v.id} className="vc-main relative z-10 h-56 w-56 overflow-hidden rounded-3xl shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)] ring-1 ring-black/5 sm:h-64 sm:w-64">
          <Portrait voice={v} />
          {!showcase && <span className="absolute left-3 top-3 rounded-full bg-traite px-2.5 py-0.5 text-[11px] font-semibold text-white">Sélectionnée</span>}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-4">
        <Arrow dir={-1} onClick={() => go(-1)} />
        <div className="min-w-44 text-center">
          <p className="text-base"><span className="font-semibold text-noir">{v.label}</span> <span className="text-gris">· {v.gender === "f" ? "Voix féminine" : v.gender === "m" ? "Voix masculine" : "Votre voix"}</span></p>
          <p className="text-xs text-gris">{v.style}</p>
        </div>
        <Arrow dir={1} onClick={() => go(1)} />
      </div>
      <div className="mt-3 flex items-center justify-center gap-3">
        {v.previewUrl && <button type="button" onClick={listen} className="rounded-full border border-ligne bg-surface px-4 py-1.5 text-sm hover:bg-perle" aria-label={`${playing ? "Arrêter" : "Écouter"} la voix de ${v.label}`}>
          {playing ? "■ Arrêter" : "▶ Écouter la voix"}
        </button>}
      </div>
      <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
        {LIST.map((x, k) => <span key={x.id} className={`h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-5 bg-brand" : "w-1.5 bg-ligne"}`} />)}
      </div>
    </div>
  );
}

function Portrait({ voice }: { voice: Voice }) {
  return voice.photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={voice.photo} alt={`Portrait de ${voice.label}`} className="h-full w-full object-cover" draggable={false} />
  ) : (
    <span className="grid h-full w-full place-items-center bg-gradient-to-br from-noir to-gris text-5xl font-semibold text-white">{voice.label[0]}</span>
  );
}

function Arrow({ dir, onClick }: { dir: 1 | -1; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={dir < 0 ? "Voix précédente" : "Voix suivante"}
      className="grid h-10 w-10 place-items-center rounded-full bg-surface text-noir shadow-sm transition hover:scale-105 active:scale-95">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={dir < 0 ? "M19 12H5M11 6l-6 6 6 6" : "M5 12h14M13 6l6 6-6 6"} />
      </svg>
    </button>
  );
}
