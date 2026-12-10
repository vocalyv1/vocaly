"use client";

import { useEffect, useState } from "react";

type Pending = { answers?: { businessName?: string }; draft?: { name?: string; greeting?: string } };

// Inscription après les questions : on montre l'agent déjà préparé, pour que le visiteur crée son compte afin de le garder.
export function PendingAgentCard({ fallback }: { fallback: React.ReactNode }) {
  const [p, setP] = useState<Pending | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    try { setP(JSON.parse(localStorage.getItem("vocaly-onboarding") ?? "null")); } catch {}
    setChecked(true);
  }, []);
  if (!checked) return <div className="h-[88px]" aria-hidden="true" />;
  const name = p?.draft?.name, biz = p?.answers?.businessName;
  if (!name || !biz) return <>{fallback}</>;
  return (
    <div className="mb-6">
      <ol className="mb-5 flex gap-2 text-xs font-medium">
        <li className="rounded-full bg-traite/10 px-3 py-1 text-traite">1. Votre agent ✓</li>
        <li className="rounded-full bg-brand px-3 py-1 text-sur-brand">2. Votre compte</li>
        <li className="rounded-full bg-perle px-3 py-1 text-gris">3. Le test</li>
      </ol>
      <h1 className="text-2xl font-bold text-noir">{name} est prêt pour {biz}</h1>
      <p className="mt-1 text-gris">Créez votre compte pour l&apos;enregistrer, puis écoutez-le répondre à vos clients.</p>
      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-ligne bg-surface p-4">
        <span className="relative grid h-10 w-10 flex-none place-items-center rounded-full bg-brand font-semibold text-sur-brand">
          {name[0]}
          <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-surface bg-traite" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-noir">{name} · {biz}</p>
          {p?.draft?.greeting && <p className="mt-1 text-sm text-gris">« {p.draft.greeting} »</p>}
        </div>
      </div>
    </div>
  );
}
