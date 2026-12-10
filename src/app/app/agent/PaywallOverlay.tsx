"use client";

import Link from "next/link";
import { useEffect } from "react";
import { track, trackOnce } from "@/lib/funnel/track";

export type PaywallInfo = { agentName: string; fromPrice: string; early: { left: number | null; discount: number; until: string } | null };

// Paywall plein écran, juste après un appel de test (parcours du 10/12/2026 : Onboarding 1 → inscription → Onboarding 2 → paywall).
export function PaywallOverlay({ info, testsLeft, onClose }: { info: PaywallInfo; testsLeft: number | null; onClose: () => void }) {
  useEffect(() => {
    trackOnce("paywall_view", { source: "after_test" });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [onClose]);
  const n = info.agentName;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="paywall-title" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-noir/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-brand p-7 text-sur-brand shadow-2xl md:p-9">
        <p className="text-sm opacity-70">Vous venez d&apos;entendre {n}</p>
        <h2 id="paywall-title" className="mt-1 text-3xl font-semibold leading-tight">Mettez {n} au travail sur votre numéro</h2>
        <ul className="mt-5 space-y-2 text-sm opacity-90">
          <li>✓ Il répond à vos clients 24 h/24, même quand vous êtes occupé</li>
          <li>✓ Vous gardez votre numéro actuel</li>
          <li>✓ Vous recevez le résumé de chaque appel</li>
        </ul>
        <p className="mt-5 text-sm">
          Dès <b className="text-base">{info.fromPrice}</b> par mois en annuel.
          {info.early && <> Offre Fondateur : <b>−{info.early.discount * 100} %</b> la première année, jusqu&apos;au {info.early.until}{info.early.left != null ? ` (${info.early.left} place${info.early.left > 1 ? "s" : ""} restante${info.early.left > 1 ? "s" : ""})` : ""}.</>}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          Paiement :
          <img src="/paiement/mtn-momo.svg" alt="MTN Mobile Money" className="h-7 w-auto rounded-md" />
          <img src="/paiement/airtel-money.svg" alt="Airtel Money" className="h-7 w-auto rounded-md" />
          ou carte · Satisfait ou remboursé 14 jours
        </div>
        <Link href="/app/abonnement" onClick={() => track("paywall_click", { source: "after_test" })}
          className="mt-7 block rounded-full bg-sur-brand px-6 py-3.5 text-center font-semibold text-brand transition-transform hover:scale-[1.02]">
          Activer {n}
        </Link>
        <button type="button" onClick={onClose} className="mt-3 block w-full text-center text-sm underline opacity-70 hover:opacity-100">
          Continuer à tester{testsLeft != null ? ` (${testsLeft} essai${testsLeft > 1 ? "s" : ""} restant${testsLeft > 1 ? "s" : ""})` : ""}
        </button>
      </div>
    </div>
  );
}
