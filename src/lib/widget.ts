import { isActive, type Subscription } from "@/lib/billing/subscription";
import type { PlanId } from "@/lib/billing/plans";

// Agent vocal sur le site web : inclus à partir du forfait Essentiel (décision Thierry 06/12/2026).
export const WEB_WIDGET_PLANS: PlanId[] = ["essentiel", "pro"];

export function widgetEligible(sub: Pick<Subscription, "plan" | "status" | "paid_until"> | null) {
  return Boolean(sub && isActive(sub) && (WEB_WIDGET_PLANS as string[]).includes(sub.plan));
}

// « https://www.Exemple.cg/contact » → « exemple.cg ». Renvoie null si ce n'est pas un nom de domaine.
export function normalizeDomain(input: string) {
  let v = input.trim().toLowerCase();
  if (!v) return null;
  if (!/^[a-z]+:\/\//.test(v)) v = `https://${v}`;
  try {
    const host = new URL(v).hostname.replace(/^www\./, "");
    return /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

// Le site qui appelle (en-tête Origin du navigateur) fait-il partie des domaines autorisés ? Sous-domaines compris.
export function originAllowed(origin: string | null, domains: string[]) {
  if (!origin) return false;
  let host: string;
  try { host = new URL(origin).hostname.toLowerCase().replace(/^www\./, ""); } catch { return false; }
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

// Reste-t-il des minutes (forfait du mois ou recharges) ?
export function hasMinutesLeft(sub: Pick<Subscription, "minutes_included" | "seconds_used" | "extra_seconds" | "usage_period_start">) {
  const monthOver = sub.usage_period_start && Date.now() >= new Date(sub.usage_period_start).getTime() + 31 * 864e5;
  if (monthOver) return true; // le compteur sera remis à zéro au prochain appel
  return (sub.seconds_used ?? 0) < sub.minutes_included * 60 || (sub.extra_seconds ?? 0) > 0;
}
