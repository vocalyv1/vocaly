import { getWorkspace } from "@/lib/workspace";
import { canEdit } from "@/lib/settings";
import { AgendaView, type Row } from "./AgendaView";

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  const sp = await searchParams;
  const { supabase, business, role } = await getWorkspace();
  const tz = business.timezone || "Africa/Brazzaville";

  const cols = "id, created_at, started_at, caller_name, caller_contact, caller_number, request_type, need, report, appointment_at";
  let migrated = true;
  let res = await supabase.from("calls").select(`${cols}, appointment_status`).eq("business_id", business.id).eq("has_appointment_request", true)
    .order("created_at", { ascending: false }).limit(500);
  if (res.error) {
    migrated = false;
    res = await supabase.from("calls").select(cols).eq("business_id", business.id).eq("has_appointment_request", true)
      .order("created_at", { ascending: false }).limit(500) as typeof res;
  }
  return <AgendaView rows={(res.data ?? []) as Row[]} tz={tz} hoursText={business.hours} closedText={business.closed_days}
    editable={canEdit(role) && migrated} migrated={migrated} semaine={sp.semaine} />;
}

