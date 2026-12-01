"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { play } from "@/components/app/sound";

// Onglets des Paramètres : même pastille glissante et même son que le menu du haut.
export function SettingsTabs({ tabs, current }: { tabs: readonly (readonly [string, string])[]; current: string }) {
  const [pending, setPending] = useState<{ tab: string; from: string } | null>(null);
  const active = pending && pending.from === current ? pending.tab : current;
  const wrap = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (el) {
      setPill({ left: el.offsetLeft, width: el.offsetWidth });
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [active]);

  return (
    <nav ref={wrap} aria-label="Sections des paramètres"
      className="relative mb-6 flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-surface p-1 [scrollbar-width:none]">
      {pill && (
        <span aria-hidden className="absolute top-1 bottom-1 rounded-full bg-brand transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
          style={{ left: pill.left, width: pill.width }} />
      )}
      {tabs.map(([k, l]) => (
        <Link key={k} href={`/app/parametres?onglet=${k}`} data-tab={k} scroll={false} aria-current={k === active ? "page" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || k === active) return;
            setPending({ tab: k, from: current });
            play("tick");
          }}
          className={`relative z-10 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition-colors duration-300 ${k === active ? "text-sur-brand" : "text-gris hover:text-noir"}`}>
          {l}
        </Link>
      ))}
    </nav>
  );
}
