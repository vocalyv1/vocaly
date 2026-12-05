import Link from "next/link";
import { Empty, PageHeader, formatDate } from "@/components/app/ui";
import { QualifBadge } from "@/components/app/QualifBadge";
import type { CallReport } from "@/lib/calls/report";

const NC = "Non communiqué";
export const FILTERS = { tous: "Tous", chauds: "Prospects chauds", a_rappeler: "À rappeler", entreprises: "Entreprises" } as const;
export type Filter = keyof typeof FILTERS;

export type Row = {
  id: string; created_at: string; started_at: string | null; caller_number: string | null; caller_name: string | null; caller_contact: string | null;
  request_type: string | null; next_action: string | null; status: string; follow_up_done_at: string | null; is_lead: boolean; report: CallReport | null;
};
type Contact = {
  key: string; name: string; phone: string; email: string; kind: string; company: string; location: string;
  qualification: string | null; need: string; needFacts: { label: string; value: string }[]; nextAction: string; todo: boolean;
  calls: number; lastAt: string; lastId: string; isLead: boolean;
};

const clean = (v?: string | null) => (v && v.trim() && v !== NC ? v.trim() : "");
const digits = (v: string) => v.replace(/[^\d]/g, "").replace(/^242/, "");
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const HUES = [12, 28, 160, 200, 262, 320, 45, 100];

// Un contact = un numéro qui a appelé. Ses informations viennent des rapports d'appel (le plus récent d'abord).
function buildContacts(rows: Row[]): Contact[] {
  const map = new Map<string, Contact>();
  for (const c of rows) {
    const r = c.report;
    const phone = clean(c.caller_contact) || clean(r?.caller_phone) || clean(c.caller_number);
    const key = phone ? digits(phone) : `appel-${c.id}`;
    const when = c.started_at ?? c.created_at;
    const todo = c.status !== "resolved" && !c.follow_up_done_at && !!c.next_action && c.next_action !== "Aucune";
    const ex = map.get(key);
    if (ex) {
      ex.calls++;
      ex.todo ||= todo;
      ex.isLead ||= c.is_lead;
      // Compléter avec les informations des appels plus anciens quand le dernier ne les donne pas.
      ex.name ||= clean(c.caller_name) || clean(r?.caller_name);
      ex.email ||= clean(r?.caller_email);
      ex.company ||= clean(r?.caller_company);
      ex.location ||= clean(r?.location);
      if (ex.kind === "") ex.kind = clean(r?.caller_kind);
      continue;
    }
    map.set(key, {
      key, phone, name: clean(c.caller_name) || clean(r?.caller_name), email: clean(r?.caller_email),
      kind: clean(r?.caller_kind), company: clean(r?.caller_company), location: clean(r?.location),
      qualification: r?.qualification ?? null, need: clean(r?.request_details) || clean(c.request_type), needFacts: r?.need ?? [],
      nextAction: clean(c.next_action), todo, calls: 1, lastAt: when, lastId: c.id, isLead: c.is_lead,
    });
  }
  return [...map.values()];
}

export function ContactsView({ rows, filter, q, tz }: { rows: Row[]; filter: Filter; q: string; tz: string }) {
  const all = buildContacts(rows);
  const count = (f: Filter) => all.filter((c) => match(c, f)).length;
  const list = all.filter((c) => match(c, filter) && (!q || [c.name, c.phone, c.company, c.need, c.location].join(" ").toLowerCase().includes(q)));

  return (
    <div>
      <PageHeader title="Contacts" subtitle="Chaque personne qui a appelé votre agent, qualifiée, avec son besoin." />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-full bg-surface p-1 text-sm">
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <Link key={f} href={`/app/contacts?filtre=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2 transition-colors ${filter === f ? "bg-brand text-sur-brand" : "text-gris hover:text-noir"}`}>
              {FILTERS[f]} <span className={`rounded-full px-1.5 text-[11px] ${filter === f ? "bg-sur-brand/20" : "bg-perle text-noir"}`}>{count(f)}</span>
            </Link>
          ))}
        </div>
        <form className="w-full sm:w-72">
          <input type="hidden" name="filtre" value={filter} />
          <input name="q" defaultValue={q} placeholder="Rechercher un nom, un numéro, un besoin" className="input w-full rounded-full" />
        </form>
      </div>

      {all.length === 0 ? (
        <Empty title="Aucun contact pour l'instant" text="Dès que votre agent recevra des appels réels, chaque appelant apparaîtra ici avec son besoin et sa qualification." />
      ) : list.length === 0 ? (
        <p className="text-sm text-gris">Aucun contact ne correspond.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const label = c.name || c.company || "Nom non communiqué";
            const hue = HUES[Number(digits(c.phone || c.key).slice(-2) || 0) % HUES.length];
            return (
              <li key={c.key} className="lift flex flex-col rounded-3xl bg-surface p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: `linear-gradient(135deg, hsl(${hue} 75% 58%), hsl(${hue + 25} 70% 45%))` }}>
                    {initials(label)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{label}</p>
                    <p className="truncate text-xs text-gris">{c.phone || "Numéro masqué"}{c.email && ` · ${c.email}`}</p>
                  </div>
                  {c.todo && <span className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-semibold text-white">À rappeler</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <QualifBadge q={c.qualification} />
                  {c.kind && <span className="rounded-full bg-perle px-2.5 py-0.5 font-medium">{c.kind === "entreprise" ? `Entreprise${c.company && c.company !== label ? ` · ${c.company}` : ""}` : "Particulier"}</span>}
                  {c.location && <span className="rounded-full bg-perle px-2.5 py-0.5">{c.location}</span>}
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-gris">Besoin</p>
                <p className="mt-1 line-clamp-3 text-sm">{c.need || NC}</p>
                {c.needFacts.length > 0 && (
                  <dl className="mt-2 grid gap-0.5 text-xs">
                    {c.needFacts.slice(0, 4).map((f, i) => <div key={i} className="flex gap-2"><dt className="shrink-0 text-gris">{f.label} :</dt><dd className="truncate">{f.value}</dd></div>)}
                  </dl>
                )}
                {c.nextAction && c.todo && <p className="mt-3 rounded-xl bg-perle px-3 py-2 text-xs"><b>À faire :</b> {c.nextAction}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-xs text-gris">
                  <span>{c.calls} appel{c.calls > 1 ? "s" : ""} · {formatDate(c.lastAt, tz)}</span>
                  <span className="flex shrink-0 gap-2">
                    {c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="whitespace-nowrap rounded-full border border-ligne px-3 py-1 font-medium text-noir hover:bg-perle">Appeler</a>}
                    <Link href={`/app/appels/${c.lastId}`} className="whitespace-nowrap rounded-full border border-ligne px-3 py-1 font-medium text-noir hover:bg-perle">Dernier appel</Link>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function match(c: Contact, f: Filter) {
  if (f === "chauds") return c.qualification === "chaud";
  if (f === "a_rappeler") return c.todo;
  if (f === "entreprises") return c.kind === "entreprise";
  return true;
}
