import { NextResponse } from "next/server";
import { createAdminClient, logError } from "@/lib/supabase/admin";
import { readSettings } from "@/lib/settings";
import { elevenLabsConfigured, el } from "@/lib/voice/elevenlabs";
import { voiceById } from "@/lib/agent/voices";
import { hasMinutesLeft, originAllowed, widgetEligible } from "@/lib/widget";
import type { Subscription } from "@/lib/billing/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Session vocale pour le widget installé sur le site d'un client.
// Le navigateur envoie l'en-tête Origin : seule une page d'un domaine autorisé reçoit une session.
// Aucune clé n'est exposée : on renvoie une adresse signée à usage unique (valable quelques minutes).
function reply(origin: string | null, allowed: boolean, body: Record<string, unknown>, status = 200) {
  const res = NextResponse.json(body, { status });
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Vary", "Origin");
  if (origin && allowed) res.headers.set("Access-Control-Allow-Origin", origin);
  return res;
}

export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const origin = req.headers.get("origin");
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) return reply(origin, false, { error: "Widget inconnu." }, 404);

  const db = createAdminClient();
  const { data: business } = await db.from("businesses").select("id, name, settings").eq("settings->webWidget->>key", key).maybeSingle();
  if (!business) return reply(origin, false, { error: "Widget inconnu." }, 404);
  const w = readSettings(business.settings).webWidget;
  const allowed = originAllowed(origin, w.domains);
  if (!allowed) return reply(origin, false, { error: "Ce site n'est pas autorisé. Ajoutez son domaine dans Vocaly > Mon agent > Sur votre site." }, 403);
  if (!w.enabled) return reply(origin, true, { error: "Le widget est désactivé dans Vocaly." }, 403);

  const [{ data: agent }, { data: subRow }] = await Promise.all([
    db.from("agents").select("id, name, voice_id, provider_agent_id").eq("business_id", business.id).maybeSingle(),
    db.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle(),
  ]);
  const sub = (subRow ?? null) as Subscription | null;
  if (!widgetEligible(sub)) return reply(origin, true, { error: "Le widget est inclus à partir du forfait Essentiel." }, 403);
  if (!hasMinutesLeft(sub!)) return reply(origin, true, { error: "Plus de minutes disponibles ce mois-ci." }, 403);
  if (!agent?.provider_agent_id) return reply(origin, true, { error: "L'agent n'est pas encore publié." }, 409);
  if (!elevenLabsConfigured()) return reply(origin, true, { error: "Service vocal indisponible." }, 503);

  try {
    const { signedUrl } = await el().conversationalAi.conversations.getSignedUrl({ agentId: agent.provider_agent_id });
    const photo = voiceById(agent.voice_id)?.photo;
    const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
    return reply(origin, true, { signedUrl, agentName: agent.name, businessName: business.name, avatar: photo ? `${site}${photo}` : null });
  } catch (e) {
    await logError("widget", "Session du widget impossible", { error: String(e) }, business.id);
    return reply(origin, true, { error: "Service vocal indisponible, réessayez." }, 502);
  }
}
