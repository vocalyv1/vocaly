import { getWorkspace } from "@/lib/workspace";
import { Button, Card, Notice, PageHeader, formatDate } from "@/components/app/ui";
import { pawapayConfigured, OPERATORS } from "@/lib/billing/pawapay";
import { EARLY_BIRD, PLANS, TOPUP, PERIOD_LABEL, formatFcfa, isPlan, type Period } from "@/lib/billing/plans";
import { earlyBirdFor, isActive, type Subscription } from "@/lib/billing/subscription";
import { PricingTable } from "@/components/PricingTable";
import { COMPARE_ROWS, pricingPlans } from "@/lib/billing/pricing";
import { PaymentStatus } from "./PaymentStatus";
import { payPlan } from "./actions";
import "../../landing.css";
import { upgradeHints } from "@/lib/billing/insights";
import Link from "next/link";
import { stripeConfigured } from "@/lib/billing/stripe";

const STATUS: Record<string, string> = { pending: "En attente", completed: "Payé", failed: "Échoué" };
const ERRORS: Record<string, string> = {
  role: "Seul le propriétaire du compte peut payer l'abonnement.",
  recharge: "Une recharge demande un abonnement actif.",
  formulaire: "Choisissez un forfait.",
  paiement: "Le lien de paiement est indisponible pour le moment. Réessayez dans quelques minutes ou écrivez-nous sur WhatsApp.",
};

function addMonth(iso: string) {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}
function formatDay(d: Date, tz: string) {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: tz }).format(d);
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paiement?: string; annule?: string; periode?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const { supabase, business, role } = await getWorkspace();
  const { data: subRow } = await supabase.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
  const sub = (subRow ?? null) as Subscription | null;
  const { data: payments } = await supabase
    .from("payments").select("id, kind, plan, period, amount, addon_minutes, operator, provider, status, failure_reason, created_at")
    .eq("business_id", business.id).order("created_at", { ascending: false }).limit(10);
  const active = isActive(sub);
  const early = await earlyBirdFor(sub);
  const momoOn = pawapayConfigured();
  const cardOn = stripeConfigured();
  const configured = momoOn || cardOn;
  const canPay = role === "owner" || role === "admin";

  const current = active && isPlan(sub?.plan) ? sub!.plan as keyof typeof PLANS : null;
  const plans = pricingPlans({
    early: early.eligible,
    current,
    cta: (id) => (id === current ? "Renouveler" : `Choisir ${PLANS[id].name}`),
  });
  const seatsText = early.eligible && early.left != null ? `${early.left} place${early.left > 1 ? "s" : ""} sur ${EARLY_BIRD.slots} restante${early.left > 1 ? "s" : ""}` : null;
  const hints = await upgradeHints(supabase, business.id, sub);

  const includedSec = (sub?.minutes_included ?? 0) * 60;
  const usedSec = sub?.seconds_used ?? 0;
  const leftMin = Math.max(0, Math.floor((includedSec - usedSec) / 60));
  const extraMin = Math.floor((sub?.extra_seconds ?? 0) / 60);
  const pct = includedSec ? Math.min(100, Math.round((usedSec / includedSec) * 100)) : 0;
  const resetAt = sub?.usage_period_start ? formatDay(addMonth(sub.usage_period_start), business.timezone) : null;
  const returnId = sp.paiement && /^[0-9a-f-]{36}$/i.test(sp.paiement) ? sp.paiement : null;

  return (
    <div>
      <PageHeader title="Abonnement" subtitle="Votre offre, vos minutes, et le paiement par Mobile Money ou carte." />

      {sub && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gris">Offre actuelle</p>
              <p className="mt-1 text-2xl font-medium">
                {isPlan(sub.plan) ? PLANS[sub.plan].name : sub.plan} · {sub.period === "yearly" ? "annuel" : "mensuel"}
              </p>
              <p className={`mt-1 text-sm ${active ? "text-traite" : "text-red-600"}`}>
                {active ? `Active jusqu'au ${formatDate(sub.paid_until, business.timezone)}` : `Expirée depuis le ${formatDate(sub.paid_until, business.timezone)}`}
              </p>
              {sub.early_bird_until && new Date(sub.early_bird_until) > new Date() && (
                <p className="mt-1 text-sm text-gris">Tarif avant-première (−{EARLY_BIRD.discount * 100} %) jusqu&apos;au {formatDate(sub.early_bird_until, business.timezone)}.</p>
              )}
            </div>
            <div className="min-w-56">
              <p className="text-sm text-gris">Minutes ce mois-ci</p>
              <p className="mt-1 text-2xl font-medium">{Math.ceil(usedSec / 60)} / {sub.minutes_included} min</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-perle">
                <div className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-500" : "bg-traite"}`} style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 text-xs text-gris">
                {leftMin} min restantes{extraMin > 0 && ` + ${extraMin} min de recharge`}
                {resetAt && ` · remise à zéro le ${resetAt}`}
              </p>
            </div>
          </div>
          {active && pct >= 90 && extraMin === 0 && (
            <div className="mt-4"><Notice tone="error">Vous avez presque épuisé vos minutes. Ajoutez une recharge pour que les appels restent comptés dans votre offre.</Notice></div>
          )}
        </Card>
      )}

      {hints.map((h) => (
        <Card key={h.title} className="mb-6 border-2 border-traite/40">
          <p className="font-semibold">{h.title}</p>
          <p className="mt-1 text-sm text-gris">{h.text}</p>
          <Link href={h.href} className="mt-3 inline-block text-sm font-semibold underline">{h.cta}</Link>
        </Card>
      ))}

      {returnId && <div className="mb-6"><PaymentStatus paymentId={returnId} /></div>}
      {sp.annule === "1" && <div className="mb-6"><Notice>Paiement annulé. Aucun montant n&apos;a été débité.</Notice></div>}
      {sp.erreur && <div className="mb-6"><Notice tone="error">{ERRORS[sp.erreur] ?? ERRORS.paiement}</Notice></div>}
      {!configured && (
        <div className="mb-6">
          <Notice>
            Le paiement en ligne (Mobile Money et carte bancaire) est en cours d&apos;activation. En attendant, le bouton de chaque forfait ouvre WhatsApp avec votre choix déjà écrit : notre équipe active votre offre.
          </Notice>
        </div>
      )}
      {!canPay && <div className="mb-6"><Notice>Seul le propriétaire du compte peut payer l&apos;abonnement.</Notice></div>}

      <div className="lp lp-embed">
        <PricingTable plans={plans} rows={COMPARE_ROWS} seatsText={seatsText} payAction={canPay ? payPlan : undefined} initialYearly={sub?.period !== "monthly"} trialNote={false} />
      </div>

      {active && canPay && (
        <Card className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold">Recharge de {TOPUP.minutes} minutes : {formatFcfa(TOPUP.amount)}</p>
              <p className="mt-1 text-sm text-gris">Sans date d&apos;expiration, utilisées après les minutes de votre offre.</p>
            </div>
            <form action={payPlan}>
              <input type="hidden" name="kind" value="topup" />
              <Button type="submit">Acheter la recharge</Button>
            </form>
          </div>
        </Card>
      )}


      <p className="mt-4 text-center text-sm text-gris">
        Satisfait ou remboursé 14 jours : si Vocaly ne vous convient pas, écrivez-nous sur{" "}
        <a className="underline" href="https://wa.me/242057949393?text=Bonjour%2C%20je%20souhaite%20utiliser%20la%20garantie%2014%20jours" target="_blank" rel="noopener">WhatsApp</a>{" "}
        dans les 14 jours qui suivent votre premier paiement d&apos;abonnement, nous le remboursons en totalité (<a className="underline" href="/cgu">conditions</a>).
      </p>

      {payments && payments.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-3 text-lg font-medium">Historique des paiements</h2>
          <ul className="divide-y divide-ligne text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  {formatDate(p.created_at, business.timezone)} ·{" "}
                  {p.kind === "topup" ? `Recharge ${TOPUP.minutes} min` : `${isPlan(p.plan) ? PLANS[p.plan].name : p.plan} (${PERIOD_LABEL[(p.period as Period) ?? "monthly"]})${p.addon_minutes ? ` + ${p.addon_minutes} min` : ""}`}
                  {" · "}{p.provider === "stripe" ? "Carte bancaire" : OPERATORS[p.operator as keyof typeof OPERATORS] ?? p.operator}
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-medium">{formatFcfa(p.amount)}</span>
                  <span className={p.status === "completed" ? "text-traite" : p.status === "failed" ? "text-red-600" : "text-gris"} title={p.failure_reason ?? undefined}>
                    {STATUS[p.status] ?? p.status}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
