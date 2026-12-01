import { notFound } from "next/navigation";
import { getWorkspace } from "@/lib/workspace";
import { PLANS, formatFcfa, isPlan } from "@/lib/billing/plans";
import { PrintButton } from "./PrintButton";

const PROVIDER: Record<string, string> = { pawapay: "Mobile Money", stripe: "Carte bancaire" };
const OPERATOR: Record<string, string> = { MTN_MOMO_COG: "MTN Mobile Money", AIRTEL_COG: "Airtel Money" };

// Reçu d'un paiement confirmé, imprimable ou enregistrable en PDF depuis le navigateur.
export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, business } = await getWorkspace();
  const { data: p } = await supabase.from("payments").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!p || p.status !== "completed") notFound();
  const what = p.kind === "topup"
    ? `Recharge de ${p.minutes} minutes`
    : `Forfait ${isPlan(p.plan) ? PLANS[p.plan as keyof typeof PLANS].name : p.plan}${p.period === "yearly" ? " annuel" : p.period === "monthly" ? " mensuel" : ""}`;
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: business.timezone || "Africa/Brazzaville" }).format(new Date(p.completed_at ?? p.created_at));
  const rows: [string, string][] = [
    ["Reçu n°", String(p.id).slice(0, 8).toUpperCase()],
    ["Date", date],
    ["Client", business.name],
    ["Désignation", what],
    ["Moyen de paiement", p.operator ? OPERATOR[p.operator] ?? PROVIDER[p.provider] ?? p.provider : PROVIDER[p.provider] ?? p.provider],
    ["Montant payé", p.currency === "XAF" ? formatFcfa(p.amount) : `${p.amount} ${p.currency}`],
  ];
  return (
    <div className="mx-auto max-w-xl">
      <div className="rounded-3xl bg-surface p-8 print:shadow-none">
        <p className="text-sm text-gris">Vocaly</p>
        <h1 className="mt-1 text-2xl font-semibold">Reçu de paiement</h1>
        <table className="mt-6 w-full text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-ligne"><td className="py-2 pr-4 text-gris">{k}</td><td className="py-2 text-right font-medium">{v}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-xs text-gris">Paiement confirmé par le prestataire de paiement. Ce reçu n&apos;est pas une facture fiscale.</p>
      </div>
      <div className="mt-4 flex justify-end print:hidden"><PrintButton /></div>
    </div>
  );
}
