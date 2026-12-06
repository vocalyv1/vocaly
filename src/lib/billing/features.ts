import { isActive, type Subscription } from "./subscription";
import type { PlanId } from "./plans";

// Inviter des membres d'équipe (secrétaire, collaborateurs) : réservé au forfait Pro (décision Thierry 06/12/2026).
// Les membres déjà invités gardent leur accès.
export const TEAM_PLANS: PlanId[] = ["pro"];

export function teamEligible(sub: Pick<Subscription, "plan" | "status" | "paid_until"> | null) {
  return Boolean(sub && isActive(sub) && (TEAM_PLANS as string[]).includes(sub.plan));
}
