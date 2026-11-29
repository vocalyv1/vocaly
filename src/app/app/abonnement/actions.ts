"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient, logError } from "@/lib/supabase/admin";
import { getWorkspace } from "@/lib/workspace";
import { createPaymentPage, pawapayConfigured } from "@/lib/billing/pawapay";
import { PLANS, TOPUP, exitOfferPrice, formatFcfa, planPrice } from "@/lib/billing/plans";
import { trackServer } from "@/lib/funnel/server";
import { createCheckout, stripeConfigured } from "@/lib/billing/stripe";
import { siteUrl } from "@/lib/site";
import { earlyBirdFor, isActive, syncPayment, validExitOffer, type Subscription } from "@/lib/billing/subscription";

const Pay = z.object({
  kind: z.enum(["subscription", "topup"]).default("subscription"),
  plan: z.enum(["starter", "essentiel", "pro"]).optional(),
  period: z.enum(["monthly", "yearly"]).optional(),
  method: z.enum(["momo", "card"]).optional(),
});

const back = (code: string) => redirect(`/app/abonnement?erreur=${code}`);

// Bouton d'un forfait (ou de la recharge) : prépare le paiement puis redirige vers le lien de paiement.
// Mobile Money (page PawaPay) en priorité, sinon carte (Stripe Checkout). Sans service de paiement branché,
// le client est envoyé sur WhatsApp avec son choix prérempli pour que l'équipe active l'offre à la main.
export async function payPlan(form: FormData): Promise<void> {
  const { supabase, business, user, role } = await getWorkspace();
  if (role !== "owner" && role !== "admin") back("role");
  const p = Pay.safeParse(Object.fromEntries(form.entries()));
  if (!p.success) back("formulaire");
  const d = p.data!;

  const { data: subRow } = await supabase.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
  const sub = (subRow ?? null) as Subscription | null;

  let amount: number;
  let minutes: number;
  let early = false;
  let offerId: string | null = null;
  let label: string;
  if (d.kind === "topup") {
    if (!isActive(sub)) back("recharge");
    amount = TOPUP.amount;
    minutes = TOPUP.minutes;
    label = `Vocaly, recharge ${TOPUP.minutes} minutes`;
  } else {
    if (!d.plan || !d.period) back("formulaire");
    const plan = d.plan!, period = d.period!;
    // Starter n'a pas l'Offre Fondateur et ne prend pas de place fondateur.
    early = PLANS[plan].earlyBird && (await earlyBirdFor(sub)).eligible;
    amount = planPrice(plan, period, early);
    // L'offre de sortie (−10 % sur l'annuel) ne se cumule pas avec l'Offre Fondateur.
    if (!early && period === "yearly") {
      const offer = await validExitOffer(supabase, business.id);
      if (offer) { amount = exitOfferPrice(plan); offerId = offer.id; }
    }
    minutes = PLANS[plan].minutes;
    label = `Vocaly ${PLANS[plan].name}, ${period === "yearly" ? "1 an" : "1 mois"}`;
  }

  const momo = pawapayConfigured() && d.method !== "card";
  const card = !momo && stripeConfigured();
  if (!momo && !card) {
    const text = `Bonjour, je souhaite activer ${label} (${formatFcfa(amount)}) pour ${business.name}.`;
    redirect(`https://wa.me/242057949393?text=${encodeURIComponent(text)}`);
  }

  const db = createAdminClient();
  const id = randomUUID();
  const { error } = await db.from("payments").insert({
    id, business_id: business.id, kind: d.kind, plan: d.kind === "subscription" ? d.plan : null,
    period: d.kind === "subscription" ? d.period : null, amount, minutes, currency: "XAF", early_bird: early,
    addon_minutes: 0, offer_id: offerId, provider: card ? "stripe" : "pawapay", operator: null, phone: null, created_by: user.id,
  });
  if (error) {
    await logError(card ? "stripe" : "pawapay", "Création du paiement impossible", { error: error.message }, business.id);
    back("paiement");
  }
  await trackServer("payment_started", { userId: user.id, businessId: business.id, meta: { kind: d.kind, plan: d.plan ?? null, period: d.period ?? null, method: card ? "card" : "momo", offer: Boolean(offerId), amount } });

  const site = await siteUrl();
  let url: string | null = null;
  try {
    if (card) {
      const session = await createCheckout({ paymentId: id, items: [{ label, amount }], email: user.email ?? null, siteUrl: site });
      await db.from("payments").update({ provider_ref: session.id }).eq("id", id);
      url = session.url;
    } else {
      const r = await createPaymentPage({ depositId: id, amount, returnUrl: `${site}/app/abonnement?paiement=${id}`, reason: label });
      url = (r.ok && typeof r.body?.redirectUrl === "string") ? r.body.redirectUrl : null;
      if (!url) await logError("pawapay", "Lien de paiement refusé", { id, status: r.status, body: r.body }, business.id);
    }
  } catch (e) {
    await logError(card ? "stripe" : "pawapay", "Lien de paiement impossible", { id, error: String(e) }, business.id);
  }
  if (!url) {
    await db.from("payments").update({ status: "failed", failure_reason: "Lien de paiement indisponible" }).eq("id", id);
    back("paiement");
  }
  redirect(url!);
}

// Appelée par la page pendant l'attente : vérifie le paiement chez PawaPay.
export async function checkPayment(paymentId: string) {
  const { supabase, business } = await getWorkspace();
  if (!z.string().uuid().safeParse(paymentId).success) return { status: "not_found" };
  // La RLS garantit que le paiement appartient bien à l'entreprise de l'utilisateur.
  const { data } = await supabase.from("payments").select("id, status, failure_reason").eq("id", paymentId).eq("business_id", business.id).maybeSingle();
  if (!data) return { status: "not_found" };
  const status = data.status === "pending" ? await syncPayment(paymentId) : data.status;
  if (status !== "pending") revalidatePath("/app", "layout");
  let reason: string | null = data.failure_reason;
  if (status === "failed" && !reason) {
    const { data: again } = await supabase.from("payments").select("failure_reason").eq("id", paymentId).maybeSingle();
    reason = again?.failure_reason ?? null;
  }
  return { status, reason };
}
