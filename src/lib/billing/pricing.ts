import { BUSINESS_PLUS_FOR_WHO, EARLY_BIRD, PLANS, planPrice, type PlanId } from "./plans";
import type { CompareRow, PricingPlan } from "@/components/PricingTable";

// Cartes de tarifs partagées par la page d'accueil et la page Abonnement de l'espace client (même affichage partout).
export const BUSINESS_PLUS_HREF = "https://wa.me/242057949393?text=Bonjour%2C%20je%20souhaite%20un%20devis%20Vocaly%20Business%2B";

export function pricingPlans(opts: { early: boolean; cta: (id: PlanId) => string; href?: string; current?: PlanId | null }): PricingPlan[] {
  return [
    ...(Object.keys(PLANS) as PlanId[]).map((id) => {
      const early = PLANS[id].earlyBird && opts.early;
      return {
        id,
        name: PLANS[id].name,
        forWho: PLANS[id].forWho,
        minutes: PLANS[id].minutes,
        monthly: PLANS[id].monthly,
        yearly: PLANS[id].yearly,
        earlyMonthly: early ? planPrice(id, "monthly", true) : null,
        earlyYearly: early ? planPrice(id, "yearly", true) : null,
        cta: opts.cta(id),
        href: opts.href ?? "/onboarding",
        featured: id === "essentiel",
        current: opts.current === id,
      };
    }),
    { id: "business" as const, name: "Business+", forWho: BUSINESS_PLUS_FOR_WHO, minutes: null, monthly: null, yearly: null, earlyMonthly: null, earlyYearly: null, cta: "Parler à l’équipe", href: BUSINESS_PLUS_HREF, external: true },
  ];
}

export const COMPARE_ROWS: CompareRow[] = [
  { label: "Minutes d’appels par mois", values: [`${PLANS.starter.minutes}`, `${PLANS.essentiel.minutes}`, `${PLANS.pro.minutes}`, "Sur mesure"] },
  { label: "Agent sur votre numéro actuel", values: [true, true, true, true] },
  { label: "Répond 24 h/24, en français", values: [true, true, true, true] },
  { label: "Résumé de chaque appel (e-mail et Rapports)", values: [true, true, true, true] },
  { label: "Prise de demandes de rendez-vous", values: [true, true, true, true] },
  { label: "Transfert vers un humain", values: [false, true, true, true] },
  { label: "Agent vocal sur votre site web", values: [false, true, true, true] },
  { label: "Votre propre voix pour l’agent", values: [false, true, true, true] },
  { label: "Invitez votre équipe dans votre espace (secrétaire, collaborateurs)", values: [false, false, true, true] },
  { label: "Plusieurs numéros et plusieurs agents", values: [false, false, false, true] },
  { label: `Offre Fondateur : −${EARLY_BIRD.discount * 100} % la 1re année`, values: [false, true, true, false] },
];
