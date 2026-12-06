"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoutButton } from "./LogoutButton";

export type Minutes = { plan: string; active: boolean; includedMin: number; leftMin: number; extraMin: number; pct: number; resetLabel: string | null } | null;

// Pastille du profil (en haut à droite) : au survol ou au clic, le solde de minutes et les accès rapides.
export function ProfileMenu({ initials, name, email, business, minutes }: { initials: string; name: string; email: string; business: string; minutes: Minutes }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = () => { if (timer.current) clearTimeout(timer.current); setOpen(true); };
  const hide = () => { timer.current = setTimeout(() => setOpen(false), 180); };

  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);

  const low = minutes && minutes.pct >= 80;
  const item = "block rounded-xl px-3 py-2 text-sm text-noir hover:bg-perle";

  return (
    <div ref={wrap} className="relative shrink-0" onMouseEnter={show} onMouseLeave={hide}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Mon compte et mes minutes"
        className={`relative flex h-9 w-9 items-center justify-center rounded-full bg-surface text-xs font-semibold transition ${open ? "ring-2 ring-noir/15" : ""}`}>
        {initials}
        {low && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-perle" aria-hidden />}
      </button>

      {open && (
        <div role="menu" className="rise absolute right-0 top-11 z-30 w-72 rounded-3xl bg-surface p-2 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)] ring-1 ring-black/5">
          <div className="px-3 pb-2 pt-2">
            <p className="truncate text-sm font-semibold">{name || email}</p>
            <p className="truncate text-xs text-gris">{name ? email : business}</p>
          </div>

          <div className="rounded-2xl bg-perle p-3">
            {minutes ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Minutes · {minutes.plan}</p>
                  <Link href="/app/abonnement" className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-sur-brand hover:opacity-90">
                    {low ? "Recharger" : "Améliorer"}
                  </Link>
                </div>
                {!minutes.active && <p className="mt-1 text-xs text-red-600">Offre expirée : renouvelez-la.</p>}
                <dl className="mt-3 space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-gris">Incluses</dt><dd>{minutes.includedMin} min</dd></div>
                  <div className="flex justify-between"><dt className="text-gris">Restantes</dt><dd className={`text-base font-semibold ${low ? "text-red-600" : ""}`}>{minutes.leftMin} min</dd></div>
                  {minutes.extraMin > 0 && <div className="flex justify-between"><dt className="text-gris">Recharges</dt><dd>+ {minutes.extraMin} min</dd></div>}
                </dl>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ligne">
                  <div className={`h-full rounded-full ${low ? "bg-red-500" : "bg-traite"}`} style={{ width: `${Math.min(100, minutes.pct)}%` }} />
                </div>
                {minutes.resetLabel && <p className="mt-2 text-[11px] text-gris">Remise à zéro le {minutes.resetLabel}</p>}
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-gris">Aucune offre active</p>
                <Link href="/app/abonnement" className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-sur-brand">Choisir une offre</Link>
              </div>
            )}
          </div>

          <nav className="mt-1 border-b border-ligne pb-1">
            <Link href="/app/parametres?onglet=compte" className={item} onClick={() => setOpen(false)}>Mon compte</Link>
            <Link href="/app/abonnement" className={item} onClick={() => setOpen(false)}>Abonnement et paiements</Link>
            <Link href="/app/parametres" className={item} onClick={() => setOpen(false)}>Paramètres</Link>
          </nav>
          <LogoutButton className={`${item} mt-1 w-full text-left text-red-600`} />
        </div>
      )}
    </div>
  );
}
