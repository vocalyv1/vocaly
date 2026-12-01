import { NextResponse } from "next/server";
import { getWorkspace } from "@/lib/workspace";

// Export de toutes les données de l'entreprise (fichier JSON), lu avec la RLS de l'utilisateur.
export async function GET() {
  const { supabase, business, agent, user } = await getWorkspace();
  const [calls, knowledge, payments, subscription] = await Promise.all([
    supabase.from("calls").select("created_at, channel, caller_number, caller_name, caller_contact, duration_seconds, status, request_type, urgency, summary, need, next_action, transcript, report").eq("business_id", business.id).order("created_at", { ascending: false }).limit(10000),
    agent ? supabase.from("knowledge_sources").select("kind, title, content, source_ref, category, created_at").eq("agent_id", agent.id) : Promise.resolve({ data: [] }),
    supabase.from("payments").select("created_at, kind, plan, period, amount, currency, provider, status").eq("business_id", business.id),
    supabase.from("subscriptions").select("plan, period, minutes_included, status, paid_until").eq("business_id", business.id).maybeSingle(),
  ]);
  const data = {
    exported_at: new Date().toISOString(),
    exported_by: user.email,
    business,
    agent: agent && {
      name: agent.name, greeting: agent.greeting, instructions: agent.instructions, tone: agent.tone, voice_id: agent.voice_id,
      transfer_rules: agent.transfer_rules, tags: agent.tags, missions: agent.missions, forbidden: agent.forbidden,
    },
    knowledge: knowledge.data ?? [],
    calls: calls.data ?? [],
    subscription: subscription.data ?? null,
    payments: payments.data ?? [],
  };
  const name = `vocaly-${business.name.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` },
  });
}
