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

// ---------- Votre propre voix (forfaits Essentiel et Pro) ----------
const MAX_VOICE_SAMPLE = 4 * 1024 * 1024;
const PREVIEW_TEXT = "Bonjour, merci de votre appel. Je suis l'assistant de l'entreprise : dites-moi ce dont vous avez besoin, je m'occupe de tout.";

export async function createCustomVoice(form: FormData): Promise<ActionResult> {
  const { supabase, business, role } = await getWorkspace();
  const { canEdit, readSettings, SettingsSchema } = await import("@/lib/settings");
  const { customVoiceEligible } = await import("@/lib/billing/features");
  const { cloneVoice, deleteVoice, speechSample } = await import("@/lib/voice/elevenlabs");
  if (!canEdit(role)) return { ok: false, message: "Votre rôle (lecture seule) ne permet pas de modifier la voix." };
  if (form.get("consent") !== "on") return { ok: false, message: "Cochez la case de consentement pour continuer." };
  const audio = form.get("audio");
  if (!(audio instanceof File) || audio.size < 20_000) return { ok: false, message: "Enregistrement trop court : lisez le texte en entier (au moins 1 minute)." };
  if (audio.size > MAX_VOICE_SAMPLE) return { ok: false, message: "Fichier trop lourd (4 Mo maximum)." };
  if (!/^(audio|video)\//.test(audio.type || "audio/")) return { ok: false, message: "Envoyez un fichier audio (MP3, M4A, WAV…)." };
  const { data: subRow } = await supabase.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
  if (!customVoiceEligible((subRow ?? null) as Subscription | null)) return { ok: false, message: "Votre propre voix est incluse à partir du forfait Essentiel." };
  if (!elevenLabsConfigured()) return { ok: false, message: "Le service vocal n'est pas encore branché." };

  const current = readSettings(business.settings);
  let voiceId = "";
  try {
    voiceId = await cloneVoice(`Vocaly · ${business.name}`.slice(0, 60), audio, audio.name || "voix.webm");
    // Extrait d'écoute, gardé dans le stockage pour le bouton « Écouter » du carrousel.
    let previewPath = "";
    try {
      const mp3 = await speechSample(voiceId, PREVIEW_TEXT);
      previewPath = `${business.id}/voix-${voiceId}.mp3`;
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const { error } = await createAdminClient().storage.from("knowledge").upload(previewPath, mp3, { contentType: "audio/mpeg", upsert: true });
      if (error) previewPath = "";
    } catch { previewPath = ""; }
    const next = SettingsSchema.parse({ ...current, customVoice: { voiceId, createdAt: new Date().toISOString(), previewPath } });
    const { error } = await supabase.from("businesses").update({ settings: next, updated_at: new Date().toISOString() }).eq("id", business.id);
    if (error) throw new Error(error.message);
  } catch (e) {
    if (voiceId) await deleteVoice(voiceId).catch(() => {});
    await logError("voice", "Clonage de la voix impossible", { error: String(e) }, business.id);
    return { ok: false, message: providerErrorMessage(e) };
  }
  // L'ancienne voix personnelle est remplacée : l'agent passe sur la nouvelle (brouillon, à publier).
  // On ne supprime l'ancienne chez ElevenLabs que si l'agent publié ne l'utilise plus (sinon les appels casseraient).
  const old = current.customVoice.voiceId;
  if (old && old !== voiceId) {
    const { agent } = await getWorkspace();
    if (agent?.voice_id === old) {
      await supabase.from("agents").update({ voice_id: voiceId, updated_at: new Date().toISOString() }).eq("id", agent.id);
      const { data: pub } = await supabase.from("agent_versions").select("config").eq("agent_id", agent.id).order("version", { ascending: false }).limit(1).maybeSingle();
      const publishedVoice = (pub?.config as { settings?: { voice_id?: string } } | null)?.settings?.voice_id;
      if (publishedVoice !== old) await deleteVoice(old).catch(() => {});
    } else await deleteVoice(old).catch(() => {});
  }
  revalidatePath("/app/agent");
  return { ok: true, message: "Votre voix est prête. Choisissez « Ma voix » dans le choix de la voix ci-dessous, enregistrez puis publiez." };
}

export async function deleteCustomVoice(): Promise<ActionResult> {
  const { supabase, business, role, agent } = await getWorkspace();
  const { canEdit, readSettings, SettingsSchema } = await import("@/lib/settings");
  const { deleteVoice } = await import("@/lib/voice/elevenlabs");
  if (!canEdit(role)) return { ok: false, message: "Votre rôle (lecture seule) ne permet pas de modifier la voix." };
  const current = readSettings(business.settings);
  const id = current.customVoice.voiceId;
  if (!id) return { ok: true, message: "Aucune voix personnelle." };
  if (agent?.voice_id === id) return { ok: false, message: "Votre agent utilise cette voix : choisissez d'abord une autre voix, enregistrez et publiez." };
  const next = SettingsSchema.parse({ ...current, customVoice: { voiceId: "", createdAt: "", previewPath: "" } });
  const { error } = await supabase.from("businesses").update({ settings: next, updated_at: new Date().toISOString() }).eq("id", business.id);
  if (error) return { ok: false, message: "Suppression impossible." };
  await deleteVoice(id).catch((e) => logError("voice", "Suppression de la voix ElevenLabs impossible", { error: String(e) }, business.id));
  if (current.customVoice.previewPath) {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    await createAdminClient().storage.from("knowledge").remove([current.customVoice.previewPath]);
  }
  revalidatePath("/app/agent");
  return { ok: true, message: "Votre voix a été supprimée." };
}
