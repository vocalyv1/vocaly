import { isActive, type Subscription } from "./subscription";
import type { PlanId } from "./plans";

// Inviter des membres d'équipe (secrétaire, collaborateurs) : réservé au forfait Pro (décision Thierry 06/12/2026).
// Les membres déjà invités gardent leur accès.
export const TEAM_PLANS: PlanId[] = ["pro"];

export function teamEligible(sub: Pick<Subscription, "plan" | "status" | "paid_until"> | null) {
  return Boolean(sub && isActive(sub) && (TEAM_PLANS as string[]).includes(sub.plan));
}

// « Votre propre voix » (clonage vocal ElevenLabs) : à partir du forfait Essentiel (décision Thierry 06/12/2026).
export const CUSTOM_VOICE_PLANS: PlanId[] = ["essentiel", "pro"];
export function customVoiceEligible(sub: Pick<Subscription, "plan" | "status" | "paid_until"> | null) {
  return Boolean(sub && isActive(sub) && (CUSTOM_VOICE_PLANS as string[]).includes(sub.plan));
}
