"use server";

import { revalidatePath } from "next/cache";
import { AgentSettingsSchema } from "@/lib/agent/schema";
import { publish, syncDraft } from "@/lib/agent/sync";
import { countTestConversations, elevenLabsConfigured, providerErrorMessage, testSessionUrl, TEST_LIMITS } from "@/lib/voice/elevenlabs";
import { isActive, type Subscription } from "@/lib/billing/subscription";
import { logError } from "@/lib/supabase/admin";
import { getWorkspace, type Agent } from "@/lib/workspace";

// Date de mise en place de la limite d'essais (agents de test synchronisés avant : à resynchroniser).
// Date du dernier changement de limite : les agents de test synchronisés avant sont resynchronisés une fois.
const TEST_LIMIT_SINCE = new Date("2026-11-29T18:15:00Z");

export type ActionResult = { ok: boolean; message: string };

// Enregistre le brouillon puis met à jour l'agent de test. L'agent en ligne ne change qu'à la publication.
export async function saveAgentSettings(input: unknown): Promise<ActionResult> {
  const { supabase, agent, business } = await getWorkspace();
  if (!agent) return { ok: false, message: "Aucun agent trouvé pour cette entreprise." };
  const parsed = AgentSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Réglages invalides." };
  const s = parsed.data;
  const { data: updated, error } = await supabase
    .from("agents")
    .update({ ...s, transfer_rules: s.transfer_rules.filter((r) => r.phone), updated_at: new Date().toISOString() })
    .eq("id", agent.id)
    .select("*")
    .single();
  if (error || !updated) return { ok: false, message: "Enregistrement impossible. Réessayez." };
  revalidatePath("/app/agent");
  if (!elevenLabsConfigured()) return { ok: true, message: "Brouillon enregistré. Le test vocal sera disponible dès que le service vocal sera branché." };
  const sync = await syncDraft(supabase, business, updated as Agent);
  return sync.ok
    ? { ok: true, message: "Brouillon enregistré. Vous pouvez le tester ci-dessous, puis le publier." }
    : { ok: false, message: `Brouillon enregistré, mais l'agent de test n'a pas pu être mis à jour : ${sync.error}` };
}

export async function prepareTestAgent(): Promise<ActionResult> {
  const { supabase, agent, business } = await getWorkspace();
  if (!agent) return { ok: false, message: "Aucun agent trouvé." };
  if (!elevenLabsConfigured()) return { ok: false, message: "Le service vocal n'est pas encore branché (clé ElevenLabs manquante)." };
  const r = await syncDraft(supabase, business, agent);
  revalidatePath("/app/agent");
  return r.ok ? { ok: true, message: "Agent de test prêt." } : { ok: false, message: r.error };
}

export async function publishAgent(): Promise<ActionResult> {
  const { supabase, agent, business, user } = await getWorkspace();
  if (!agent) return { ok: false, message: "Aucun agent trouvé." };
  if (!elevenLabsConfigured()) return { ok: false, message: "Publication impossible : le service vocal n'est pas encore branché (clé ElevenLabs manquante)." };
  const r = await publish(supabase, business, agent, user.id);
  revalidatePath("/app/agent");
  revalidatePath("/app");
  return r.ok
    ? { ok: true, message: `Version ${agent.published_version + 1} publiée. Elle répondra aux appels dès que votre numéro sera connecté.` }
    : { ok: false, message: r.error };
}

// Démarre un essai dans le navigateur. Avant paiement : 5 essais de 2 minutes au plus, comptés chez ElevenLabs.
export async function startTestSession(): Promise<{ ok: boolean; message?: string; signedUrl?: string; left?: number | null }> {
  const { supabase, agent, business } = await getWorkspace();
  if (!agent?.provider_test_agent_id) return { ok: false, message: "L'agent de test n'est pas encore prêt." };
  if (!elevenLabsConfigured()) return { ok: false, message: "Le service vocal n'est pas encore branché." };
  try {
    const { data: sub } = await supabase.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
    let left: number | null = null;
    if (!isActive(sub as Subscription | null)) {
      const used = await countTestConversations(agent.provider_test_agent_id);
      left = Math.max(0, TEST_LIMITS.calls - used);
      if (left === 0) return { ok: false, left: 0, message: `Vous avez utilisé vos ${TEST_LIMITS.calls} essais gratuits. Activez votre agent pour continuer à le tester et le relier à votre numéro.` };
    }
    // Agents de test créés avant la limite : on les resynchronise une fois (privés, durée max des essais).
    if (!agent.draft_synced_at || new Date(agent.draft_synced_at) < TEST_LIMIT_SINCE) {
      const r = await syncDraft(supabase, business, agent);
      if (!r.ok) return { ok: false, message: r.error };
    }
    const signedUrl = await testSessionUrl(agent.provider_test_agent_id);
    return { ok: true, signedUrl, left: left == null ? null : left - 1 };
  } catch (e) {
    await logError("test", "Démarrage de l'essai impossible", { agentId: agent.id, error: String(e) }, business.id);
    return { ok: false, message: providerErrorMessage(e) };
  }
}

// ---------- Agent sur le site web (forfaits Essentiel et Pro) ----------
export async function saveWebWidget(input: { enabled: boolean; domains: string }): Promise<ActionResult & { key?: string; domains?: string[] }> {
  const { supabase, business, role } = await getWorkspace();
  const { canEdit, readSettings, SettingsSchema } = await import("@/lib/settings");
  const { normalizeDomain, widgetEligible } = await import("@/lib/widget");
  if (!canEdit(role)) return { ok: false, message: "Votre rôle (lecture seule) ne permet pas de modifier ce réglage." };
  const { data: subRow } = await supabase.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
  if (input.enabled && !widgetEligible((subRow ?? null) as Subscription | null)) {
    return { ok: false, message: "L'agent sur votre site est inclus à partir du forfait Essentiel." };
  }
  const raw = String(input.domains ?? "").split(/[\s,;]+/).filter(Boolean);
  const bad = raw.filter((d) => !normalizeDomain(d));
  if (bad.length) return { ok: false, message: `Adresse non reconnue : ${bad[0]}. Exemple : monentreprise.cg` };
  const domains = [...new Set(raw.map((d) => normalizeDomain(d)!))].slice(0, 10);
  if (input.enabled && !domains.length) return { ok: false, message: "Indiquez au moins l'adresse de votre site (ex. monentreprise.cg)." };

  const current = readSettings(business.settings);
  const { randomBytes } = await import("node:crypto");
  const key = current.webWidget.key || randomBytes(18).toString("base64url");
  const next = SettingsSchema.parse({ ...current, webWidget: { enabled: input.enabled, domains, key } });
  const { error } = await supabase.from("businesses").update({ settings: next, updated_at: new Date().toISOString() }).eq("id", business.id);
  if (error) return { ok: false, message: error.message.includes("settings") ? "La mise à jour de la base (0008) n'est pas appliquée." : "Enregistrement impossible." };
  revalidatePath("/app/agent");
  return { ok: true, message: input.enabled ? "Enregistré. Collez le code sur votre site." : "Widget désactivé sur votre site.", key, domains };
}
