"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/app/ui";
import { checkPayment } from "./actions";

// Au retour du lien de paiement : on vérifie le paiement toutes les 4 s jusqu'à confirmation (ou échec).
export function PaymentStatus({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ status: string; reason?: string | null }>({ status: "pending" });

  useEffect(() => {
    let stop = false;
    let tries = 0;
    const tick = async () => {
      if (stop) return;
      tries++;
      const r = await checkPayment(paymentId).catch(() => ({ status: "pending", reason: null }));
      if (stop) return;
      if (r.status === "pending" && tries < 45) { setTimeout(tick, 4000); return; }
      setState({ status: r.status, reason: "reason" in r ? r.reason : null });
      router.refresh();
    };
    const t = setTimeout(tick, 1500);
    return () => { stop = true; clearTimeout(t); };
  }, [paymentId, router]);

  if (state.status === "completed") return <Notice tone="ok">Paiement reçu, merci ! Votre offre est active.</Notice>;
  if (state.status === "failed") return <Notice tone="error">Le paiement n&apos;a pas abouti{state.reason ? ` (${state.reason})` : ""}. Aucun montant n&apos;a été débité, vous pouvez réessayer.</Notice>;
  if (state.status === "not_found") return null;
  return <Notice>Paiement en cours de confirmation… Si vous avez validé sur votre téléphone, cela prend en général moins d&apos;une minute.</Notice>;
}
