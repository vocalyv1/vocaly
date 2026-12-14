import "server-only";
import { createAdminClient, logError } from "@/lib/supabase/admin";
import { generateReport, reportConfigured } from "./report";
import { emailConfigured, sendCallEmail } from "./email";
import { readSettings } from "@/lib/settings";

type Turn = { role: string; message: string | null; time_in_call_secs?: number };

export function transcriptToText(turns: Turn[], agentName: string) {
  return turns
    .filter((t) => t.message && t.message.trim())
    .map((t) => `${t.role === "agent" ? agentName : "Appelant"} : ${t.message!.trim()}`)
    .join("\n");
}

function fmtDuration(sec: number | null) {
  if (sec == null) return "durée inconnue";
  return `${Math.floor(sec / 60)} min ${String(sec % 60).padStart(2, "0")}`;
}

// Rapport + e-mail pour un appel déjà enregistré. Idempotent : ne refait rien si le rapport est prêt.
export async function processCall(callId: string, siteUrl: string) {
  const db = createAdminClient();
  const { data: call } = await db
    .from("calls")
    .select("id, business_id, agent_id, channel, transcript, duration_seconds, started_at, caller_number, report_status, notified_at")
    .eq("id", callId)
    .single();
  if (!call || call.report_status === "ready") return;
  const { data: business } = await db.from("businesses").select("*").eq("id", call.business_id).single();
  const { data: agent } = await db.from("agents").select("name").eq("id", call.agent_id).single();
  if (!business || !agent) return;

  if (!call.transcript?.trim()) {
    await db.from("calls").update({ report_status: "error", report_error: "Aucune parole enregistrée", status: "unresolved" }).eq("id", call.id);
    return;
  }
  if (!reportConfigured()) {
    await db.from("calls").update({ report_status: "error", report_error: "Analyse indisponible (clé OpenAI manquante dans Vercel)", status: "unresolved" }).eq("id", call.id);
    return;
  }

  try {
    const { report, usage } = await generateReport({
      businessName: business.name, agentName: agent.name, transcript: call.transcript, durationSec: call.duration_seconds,
      callDate: localDateTime(call.started_at, business.timezone),
    });
    const apptAt = report.appointment_requested ? toUtc(report.appointment_datetime, business.timezone) : null;
    const fields = {
      report, report_status: "ready", report_error: null, status: report.outcome, summary: report.summary,
      request_type: report.request_type, urgency: report.urgency, is_lead: report.is_lead,
      has_appointment_request: report.appointment_requested,
      caller_name: report.caller_name === "Non communiqué" ? null : report.caller_name,
      caller_contact: report.caller_phone === "Non communiqué" ? null : report.caller_phone,
      need: report.request_details, next_action: report.next_action, appointment_at: apptAt,
    };
    const { error: upErr } = await db.from("calls").update({ ...fields, appointment_status: report.appointment_requested ? "to_confirm" : null }).eq("id", call.id);
    // Migration 0009 pas encore appliquée : on enregistre le rapport sans le statut d'agenda.
    if (upErr?.message.includes("appointment_status")) await db.from("calls").update(fields).eq("id", call.id);
    console.info("[report] tokens", usage.input_tokens, usage.output_tokens);

    // Questions restées sans réponse : proposées au gérant pour compléter les connaissances de l'agent.
    const questions = (report.unanswered_questions ?? []).map((q) => q.trim()).filter((q) => q.length >= 3).slice(0, 5);
    if (questions.length) {
      const { error } = await db.from("unanswered_questions").insert(questions.map((q) => ({ business_id: call.business_id, call_id: call.id, question: q.slice(0, 500) })));
      if (error) await logError("report", "Questions sans réponse non enregistrées", { callId: call.id, error: error.message }, business.id);
    }

    // E-mail : seulement pour les vrais appels, une seule fois.
    // Préférences (Paramètres > Notifications) : résumé désactivé, ou seulement les appels qui demandent une action.
    const notif = readSettings(business.settings).notifications;
    const needsAction = report.outcome !== "resolved" || (report.next_action && report.next_action !== "Aucune");
    const wanted = notif.callEmail && (!notif.onlyFollowUp || needsAction);
    if (wanted && (call.channel === "phone" || call.channel === "web") && !call.notified_at && business.email && emailConfigured()) {
      try {
        const when = call.started_at
          ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: business.timezone }).format(new Date(call.started_at))
          : "";
        await sendCallEmail(business.email, {
          businessName: business.name, agentName: agent.name, callUrl: `${siteUrl}/app/appels/${call.id}`, report, when,
          duration: fmtDuration(call.duration_seconds), caller: call.caller_number ?? "Non communiqué",
        });
        await db.from("calls").update({ notified_at: new Date().toISOString() }).eq("id", call.id);
      } catch (e) {
        await logError("email", "Envoi du résumé impossible", { callId: call.id, error: String(e) }, business.id);
      }
    }
  } catch (e) {
    await db.from("calls").update({ report_status: "error", report_error: "L'analyse de l'appel a échoué", status: "unresolved" }).eq("id", call.id);
    await logError("report", "Rapport impossible", { callId: call.id, error: String(e) }, business.id);
  }
}

// « lundi 7 décembre 2026, 14:05 » dans le fuseau de l'entreprise, pour que le rapport calcule « demain », « lundi prochain »…
function localDateTime(iso: string | null, tz = "Africa/Brazzaville") {
  if (!iso) return undefined;
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: tz }).format(new Date(iso));
}

// « 2026-12-07T10:00 » (heure locale de l'entreprise) vers ISO UTC. Null si la date n'est pas précise ou invalide.
function toUtc(local: string | undefined, tz = "Africa/Brazzaville") {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec((local ?? "").trim());
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(guess)).map((p) => [p.type, p.value]));
  const asLocal = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  const d = new Date(guess - (asLocal - guess));
  return isNaN(d.getTime()) ? null : d.toISOString();
}
