import { getWorkspace } from "@/lib/workspace";
import { ContactsView, FILTERS, type Filter, type Row } from "./ContactsView";

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ filtre?: string; q?: string }> }) {
  const sp = await searchParams;
  const filter: Filter = sp.filtre && sp.filtre in FILTERS ? (sp.filtre as Filter) : "tous";
  const q = (sp.q ?? "").trim().toLowerCase();
  const { supabase, business } = await getWorkspace();
  const { data } = await supabase.from("calls")
    .select("id, created_at, started_at, caller_number, caller_name, caller_contact, request_type, next_action, status, follow_up_done_at, is_lead, report")
    .eq("business_id", business.id).eq("channel", "phone").order("created_at", { ascending: false }).limit(2000);
  return <ContactsView rows={(data ?? []) as Row[]} filter={filter} q={q} tz={business.timezone} />;
}

