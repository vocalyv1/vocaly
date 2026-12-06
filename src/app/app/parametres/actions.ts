"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { syncDraft } from "@/lib/agent/sync";
import { elevenLabsConfigured } from "@/lib/voice/elevenlabs";
import { createAdminClient, logError } from "@/lib/supabase/admin";
import { getWorkspace, type Agent, type Business } from "@/lib/workspace";
import { canEdit, readSettings, SettingsSchema, type Settings } from "@/lib/settings";
import { emailConfigured } from "@/lib/calls/email";
import { sendMail } from "@/lib/notify/mail";
import { siteUrl } from "@/lib/site";
import { teamEligible } from "@/lib/billing/features";
import type { Subscription } from "@/lib/billing/subscription";

export type SState = { ok?: boolean; message?: string; link?: string };
const READ_ONLY = { ok: false, message: "Votre rôle (lecture seule) ne permet pas de modifier les paramètres." };
const NO_MIGRATION = "Enregistrement impossible : la mise à jour de la base de données (0008) n'est pas encore appliquée.";

// Fusionne une partie des réglages et resynchronise l'agent de test si le prompt change.
async function patchSettings(part: Partial<Settings>, resync = false): Promise<SState> {
  const { supabase, business, agent, role } = await getWorkspace();
  if (!canEdit(role)) return READ_ONLY;
  const next = SettingsSchema.parse({ ...readSettings(business.settings), ...part });
  const { data: updated, error } = await supabase.from("businesses").update({ settings: next, updated_at: new Date().toISOString() })
    .eq("id", business.id).select("*").single();
  if (error || !updated) return { ok: false, message: error?.message.includes("settings") ? NO_MIGRATION : "Enregistrement impossible." };
  revalidatePath("/app/parametres");
  if (resync && agent && elevenLabsConfigured()) {
    const r = await syncDraft(supabase, updated as Business, agent);
    if (!r.ok) return { ok: true, message: `Enregistré, mais l'agent de test n'a pas pu être mis à jour : ${r.error}` };
    return { ok: true, message: "Enregistré. Publiez votre agent pour l'appliquer aux appels réels." };
  }
  return { ok: true, message: "Enregistré." };
}

const on = (f: FormData, k: string) => f.get(k) === "on";

export async function saveNotifications(_: SState, f: FormData): Promise<SState> {
  return patchSettings({
    notifications: { callEmail: on(f, "callEmail"), onlyFollowUp: on(f, "onlyFollowUp"), weekly: on(f, "weekly"), usage: on(f, "usage"), renewal: on(f, "renewal") },
  });
}

export async function saveAgentHours(_: SState, f: FormData): Promise<SState> {
  const p = z.object({ mode: z.enum(["always", "unanswered", "closed"]), closedMessage: z.string().trim().max(500) }).safeParse(Object.fromEntries(f));
  if (!p.success) return { ok: false, message: "Choix invalide." };
  return patchSettings({ agentHours: p.data }, true);
}

export async function savePrivacy(_: SState, f: FormData): Promise<SState> {
  const days = Number(f.get("retentionDays"));
  if (![0, 30, 90, 365].includes(days)) return { ok: false, message: "Durée invalide." };
  return patchSettings({ privacy: { retentionDays: days } });
}

// ---------- Transferts ----------
const Rule = z.object({
  label: z.string().trim().max(60),
  phone: z.string().trim().regex(/^\+?[0-9 ]{6,20}$/, "Numéro de transfert invalide (format +242…)."),
  when: z.string().trim().max(300),
  hours: z.string().trim().max(120),
});

export async function saveTransfers(rules: unknown): Promise<SState> {
  const { supabase, business, agent, role } = await getWorkspace();
  if (!canEdit(role)) return READ_ONLY;
  if (!agent) return { ok: false, message: "Aucun agent." };
  const p = z.array(Rule).max(5).safeParse(rules);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? "Règles invalides." };
  const { data: updated, error } = await supabase.from("agents")
    .update({ transfer_rules: p.data, updated_at: new Date().toISOString() }).eq("id", agent.id).select("*").single();
  if (error || !updated) return { ok: false, message: "Enregistrement impossible." };
  revalidatePath("/app/parametres");
  revalidatePath("/app/agent");
  if (elevenLabsConfigured()) {
    const r = await syncDraft(supabase, business, updated as Agent);
    if (!r.ok) return { ok: true, message: `Enregistré, mais l'agent de test n'a pas pu être mis à jour : ${r.error}` };
  }
  return { ok: true, message: "Enregistré. Publiez votre agent pour l'appliquer aux appels réels." };
}

// ---------- Compte ----------
export async function saveProfile(_: SState, f: FormData): Promise<SState> {
  const { supabase, user } = await getWorkspace();
  const name = String(f.get("full_name") ?? "").trim().slice(0, 120);
  const { error } = await supabase.from("profiles").upsert({ id: user.id, full_name: name || null });
  revalidatePath("/app", "layout");
  return error ? { ok: false, message: "Enregistrement impossible." } : { ok: true, message: "Enregistré." };
}

export async function changeEmail(_: SState, f: FormData): Promise<SState> {
  const { supabase, user } = await getWorkspace();
  const p = z.email("E-mail invalide.").safeParse(String(f.get("email") ?? "").trim().toLowerCase());
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  if (p.data === user.email) return { ok: false, message: "C'est déjà votre e-mail." };
  const { error } = await supabase.auth.updateUser({ email: p.data });
  if (error) return { ok: false, message: `Changement impossible : ${error.message}` };
  return { ok: true, message: `Un lien de confirmation a été envoyé à ${p.data}. Le changement s'applique une fois le lien ouvert.` };
}

export async function changePassword(_: SState, f: FormData): Promise<SState> {
  const { supabase } = await getWorkspace();
  const pw = String(f.get("password") ?? "");
  if (pw.length < 8) return { ok: false, message: "8 caractères minimum." };
  if (pw !== String(f.get("confirm") ?? "")) return { ok: false, message: "Les deux mots de passe ne correspondent pas." };
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) return { ok: false, message: `Changement impossible : ${error.message}` };
  return { ok: true, message: "Mot de passe modifié." };
}

// ---------- Équipe ----------
export async function inviteMember(_: SState, f: FormData): Promise<SState> {
  const { business, user, role } = await getWorkspace();
  if (role !== "owner") return { ok: false, message: "Seul le propriétaire peut inviter." };
  const { data: subRow } = await createAdminClient().from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
  if (!teamEligible((subRow ?? null) as Subscription | null)) return { ok: false, message: "Inviter votre équipe est inclus dans le forfait Pro." };
  const email = z.email("E-mail invalide.").safeParse(String(f.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { ok: false, message: email.error.issues[0].message };
  const r = f.get("role") === "viewer" ? "viewer" : "admin";
  const token = randomBytes(24).toString("base64url");
  const db = createAdminClient();
  const { error } = await db.from("team_invites").insert({ business_id: business.id, email: email.data, role: r, token, invited_by: user.id });
  if (error) return { ok: false, message: error.message.includes("team_invites") ? NO_MIGRATION : "Invitation impossible." };
  const link = `${await siteUrl()}/invitation/${token}`;
  revalidatePath("/app/parametres");
  if (emailConfigured()) {
    try {
      await sendMail(email.data, `${business.name} vous invite sur Vocaly`, {
        title: `Rejoignez ${business.name} sur Vocaly`,
        lines: [`Vous êtes invité(e) à suivre les appels de ${business.name} (${r === "viewer" ? "lecture seule" : "gestion"}).`, "Le lien est valable 14 jours."],
        cta: { label: "Accepter l'invitation", url: link },
      });
      return { ok: true, message: `Invitation envoyée à ${email.data}. Vous pouvez aussi lui partager ce lien :`, link };
    } catch (e) {
      await logError("email", "Invitation non envoyée", { error: String(e) }, business.id);
    }
  }
  return { ok: true, message: `Invitation créée. Envoyez ce lien à ${email.data} (WhatsApp, SMS) :`, link };
}

export async function cancelInvite(id: string): Promise<SState> {
  const { business, role } = await getWorkspace();
  if (role !== "owner") return { ok: false, message: "Seul le propriétaire peut annuler une invitation." };
  await createAdminClient().from("team_invites").delete().eq("id", id).eq("business_id", business.id).is("accepted_at", null);
  revalidatePath("/app/parametres");
  return { ok: true };
}

export async function removeMember(userId: string): Promise<SState> {
  const { business, role, user } = await getWorkspace();
  if (role !== "owner" || userId === user.id) return { ok: false, message: "Action impossible." };
  await createAdminClient().from("business_members").delete().eq("business_id", business.id).eq("user_id", userId).neq("role", "owner");
  revalidatePath("/app/parametres");
  return { ok: true };
}

export async function changeMemberRole(userId: string, next: string): Promise<SState> {
  const { business, role } = await getWorkspace();
  if (role !== "owner" || !["admin", "viewer"].includes(next)) return { ok: false, message: "Action impossible." };
  await createAdminClient().from("business_members").update({ role: next }).eq("business_id", business.id).eq("user_id", userId).neq("role", "owner");
  revalidatePath("/app/parametres");
  return { ok: true };
}

// ---------- Suppression ----------
// Le propriétaire supprime l'entreprise (agent, appels, connaissances, fichiers) puis son compte.
// Un membre invité quitte simplement l'entreprise.
export async function deleteAccount(_: SState, f: FormData): Promise<SState> {
  const { supabase, business, role, user, agent } = await getWorkspace();
  const db = createAdminClient();
  if (role !== "owner") {
    await db.from("business_members").delete().eq("business_id", business.id).eq("user_id", user.id);
    redirect("/app");
  }
  if (String(f.get("confirm") ?? "").trim() !== business.name) return { ok: false, message: `Écrivez exactement « ${business.name} » pour confirmer.` };
  try {
    if (agent) {
      const { deleteProviderAgent, deleteDoc } = await import("@/lib/voice/elevenlabs");
      for (const id of [agent.provider_agent_id, agent.provider_test_agent_id]) if (id) await deleteProviderAgent(id).catch(() => {});
      const { data: docs } = await db.from("knowledge_sources").select("provider_doc_id").eq("agent_id", agent.id).not("provider_doc_id", "is", null);
      for (const d of docs ?? []) await deleteDoc(d.provider_doc_id).catch(() => {});
    }
    const ownVoice = readSettings(business.settings).customVoice.voiceId;
    if (ownVoice) {
      const { deleteVoice } = await import("@/lib/voice/elevenlabs");
      await deleteVoice(ownVoice).catch(() => {});
    }
    const { data: files } = await db.storage.from("knowledge").list(business.id, { limit: 1000 });
    if (files?.length) await db.storage.from("knowledge").remove(files.map((x) => `${business.id}/${x.name}`));
    const { error } = await db.from("businesses").delete().eq("id", business.id);
    if (error) throw new Error(error.message);
    await db.auth.admin.deleteUser(user.id);
  } catch (e) {
    await logError("account", "Suppression du compte impossible", { error: String(e) }, business.id);
    return { ok: false, message: "La suppression a échoué. Écrivez-nous sur WhatsApp, nous la ferons pour vous." };
  }
  await supabase.auth.signOut().catch(() => {});
  redirect("/connexion");
}
