import Link from "next/link";
import { Notice, PageHeader } from "@/components/app/ui";
import { QualifBadge } from "@/components/app/QualifBadge";
import { fmtMin, parseHours } from "@/lib/hours";
import type { CallReport } from "@/lib/calls/report";
import { ApptButtons } from "./ApptButtons";
import type { ApptStatus } from "./actions";

const NC = "Non communiqué";
const DAY_NAMES = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const SLOT = 45;          // durée affichée d'un rendez-vous (minutes), l'appelant ne la précise presque jamais
const PX = 1.1;           // pixels par minute dans la grille

export type Row = {
  id: string; created_at: string; started_at: string | null; caller_name: string | null; caller_contact: string | null; caller_number: string | null;
  request_type: string | null; need: string | null; report: CallReport | null; appointment_at: string | null; appointment_status?: ApptStatus | null;
};
type Appt = Row & { status: ApptStatus; day?: string; min?: number; who: string; what: string };

const clean = (v?: string | null) => (v && v.trim() && v !== NC ? v.trim() : "");

// Date et minutes locales (fuseau de l'entreprise) d'un instant UTC.
function local(iso: string, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
const short = (day: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const long = (day: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

const TONE: Record<ApptStatus, string> = {
  to_confirm: "border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100 border-dashed",
  confirmed: "border-traite bg-traite/10 text-noir",
  declined: "border-ligne bg-perle text-gris line-through opacity-70",
};
const LABEL: Record<ApptStatus, string> = { to_confirm: "À valider", confirmed: "Validé", declined: "Refusé" };

export function AgendaView({ rows, tz, hoursText, closedText, editable, migrated, semaine, now = new Date() }: {
  rows: Row[]; tz: string; hoursText: string | null; closedText: string | null; editable: boolean; migrated: boolean; semaine?: string; now?: Date;
}) {
  const appts: Appt[] = rows.map((r) => ({
    ...r,
    status: r.appointment_status ?? "to_confirm",
    ...(r.appointment_at ? local(r.appointment_at, tz) : {}),
    who: clean(r.caller_name) || clean(r.report?.caller_name) || clean(r.caller_contact) || clean(r.caller_number) || "Appelant",
    what: clean(r.report?.request_type) || clean(r.request_type) || "Rendez-vous",
  }));

  const today = local(now.toISOString(), tz).day;
  const week = /^\d{4}-\d{2}-\d{2}$/.test(semaine ?? "") ? mondayOf(semaine!) : mondayOf(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const hours = parseHours(hoursText, closedText);

  const inWeek = appts.filter((a) => a.day && a.day >= days[0] && a.day <= days[6]);
  // Les jours affichés : jours d'ouverture, plus tout jour fermé qui a quand même une demande.
  const shown = days.map((d, i) => ({ d, i, h: hours.days[i] })).filter(({ d, h }) => h || inWeek.some((a) => a.day === d));
  const open = hours.days.filter(Boolean) as { open: number; close: number }[];
  let start = Math.min(...open.map((h) => h.open), 8 * 60), end = Math.max(...open.map((h) => h.close), 18 * 60);
  for (const a of inWeek) { start = Math.min(start, a.min!); end = Math.max(end, a.min! + SLOT); }
  start = Math.floor(start / 60) * 60; end = Math.ceil(end / 60) * 60;
  const gridH = (end - start) * PX;

  const pending = appts.filter((a) => a.status === "to_confirm");
  const undated = appts.filter((a) => !a.appointment_at && a.status !== "declined");
  const weekCount = (s: ApptStatus) => inWeek.filter((a) => a.status === s).length;

  return (
    <div>
      <PageHeader title="Rendez-vous" subtitle="Les demandes reçues par votre agent, placées sur vos horaires d'ouverture. À vous de les valider." />

      {!migrated && <div className="mb-4"><Notice tone="error">La mise à jour de la base de données (0009) n&apos;est pas encore appliquée : les demandes s&apos;affichent mais ne peuvent pas encore être validées.</Notice></div>}
      {hours.guessed && (
        <div className="mb-4"><Notice>Vos horaires d&apos;ouverture ne sont pas renseignés : l&apos;agenda affiche lundi–samedi, 8 h–18 h. <Link href="/app/agent" className="underline">Les renseigner dans Mon agent</Link>.</Notice></div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-full bg-surface p-1 text-sm">
          <Link href={`/app/rendez-vous?semaine=${addDays(week, -7)}`} className="rounded-full px-3 py-2 text-gris hover:text-noir" aria-label="Semaine précédente">←</Link>
          <span className="px-2 font-medium">{short(days[0])} – {short(days[6])}</span>
          <Link href={`/app/rendez-vous?semaine=${addDays(week, 7)}`} className="rounded-full px-3 py-2 text-gris hover:text-noir" aria-label="Semaine suivante">→</Link>
          {week !== mondayOf(today) && <Link href="/app/rendez-vous" className="rounded-full bg-perle px-3 py-1.5 text-xs">Cette semaine</Link>}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-dashed border-amber-400 bg-amber-50 px-2.5 py-1 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100">À valider · {weekCount("to_confirm")}</span>
          <span className="rounded-full border border-traite bg-traite/10 px-2.5 py-1">Validés · {weekCount("confirmed")}</span>
          <span className="rounded-full border border-ligne bg-perle px-2.5 py-1 text-gris">Refusés · {weekCount("declined")}</span>
        </div>
      </div>

      <div className="rise mb-8 overflow-x-auto rounded-3xl bg-surface p-3 sm:p-4">
        <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `3rem repeat(${shown.length}, minmax(0, 1fr))` }}>
          <div />
          {shown.map(({ d, i, h }) => (
            <div key={d} className={`px-1 pb-2 text-center ${d === today ? "text-noir" : "text-gris"}`}>
              <p className="text-xs font-semibold uppercase tracking-wide">{DAY_NAMES[i].slice(0, 3)} <span className={d === today ? "rounded-full bg-brand px-1.5 text-sur-brand" : ""}>{short(d)}</span></p>
              <p className="text-[11px]">{h ? `${fmtMin(h.open)} – ${fmtMin(h.close)}` : "Fermé"}</p>
            </div>
          ))}

          <div className="relative" style={{ height: gridH }}>
            {Array.from({ length: (end - start) / 60 + 1 }, (_, k) => (
              <span key={k} className="absolute right-2 -translate-y-1/2 text-[10px] text-gris" style={{ top: k * 60 * PX }}>{fmtMin(start + k * 60)}</span>
            ))}
          </div>
          {shown.map(({ d, h }) => (
            <div key={d} className="relative border-l border-ligne" style={{ height: gridH }}>
              {/* Heures fermées hachurées, heures d'ouverture en clair */}
              <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(0_0_0/0.035)_6px_7px)]" />
              {h && <div className="absolute inset-x-0 bg-surface" style={{ top: (h.open - start) * PX, height: (h.close - h.open) * PX }} />}
              {Array.from({ length: (end - start) / 60 + 1 }, (_, k) => (
                <div key={k} className="absolute inset-x-0 border-t border-ligne/60" style={{ top: k * 60 * PX }} />
              ))}
              {inWeek.filter((a) => a.day === d).sort((a, b) => a.min! - b.min!).map((a, k, list) => {
                const overlap = list.filter((b) => Math.abs(b.min! - a.min!) < SLOT);
                const idx = overlap.indexOf(a);
                const outside = !h || a.min! < h.open || a.min! >= h.close;
                return (
                  <div key={a.id} className={`rise absolute overflow-hidden rounded-xl border-2 p-1.5 text-[11px] leading-tight shadow-sm ${TONE[a.status]}`}
                    style={{ top: (a.min! - start) * PX, height: SLOT * PX - 2, left: `calc(${(idx / overlap.length) * 100}% + 3px)`, width: `calc(${100 / overlap.length}% - 6px)`, animationDelay: `${k * 60}ms` }}>
                    <Link href={`/app/appels/${a.id}`} className="block truncate hover:underline">
                      <span className="font-semibold">{fmtMin(a.min!)}</span> · {a.who}
                    </Link>
                    <p className="truncate opacity-80">{a.what}{outside ? " · hors horaires" : ""}</p>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {!inWeek.length && <p className="pt-3 text-center text-sm text-gris">Aucune demande de rendez-vous datée cette semaine.</p>}
      </div>

      <h2 className="mb-3 text-xl">Demandes à valider <span className="text-gris">({pending.length})</span></h2>
      {!appts.length ? (
        <p className="rounded-3xl bg-surface p-6 text-sm text-gris">Aucune demande de rendez-vous pour l&apos;instant. Quand un appelant en demande un, votre agent recueille le créneau souhaité et la demande apparaît ici.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {[...pending, ...undated.filter((a) => a.status !== "to_confirm")].map((a) => (
            <div key={a.id} className="rise flex flex-col gap-2 rounded-3xl bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE[a.status].replace("line-through", "")}`}>{LABEL[a.status]}</span>
                <QualifBadge q={a.report?.qualification} />
              </div>
              <p className="font-semibold">{a.who}</p>
              <p className="text-sm">
                {a.day ? <><span className="capitalize">{long(a.day)}</span> à {fmtMin(a.min!)}</> : <span className="text-gris">Date à préciser{clean(a.report?.appointment_preference) ? ` : « ${a.report!.appointment_preference} »` : ""}</span>}
              </p>
              <p className="text-sm text-gris">{clean(a.report?.request_details) || clean(a.need) || a.what}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                <ApptButtons id={a.id} status={a.status} disabled={!editable} />
                <div className="flex gap-3 text-xs">
                  {a.day && <Link href={`/app/rendez-vous?semaine=${mondayOf(a.day)}`} className="text-gris hover:text-noir">Voir dans l&apos;agenda</Link>}
                  <Link href={`/app/appels/${a.id}`} className="text-gris hover:text-noir">Rapport d&apos;appel →</Link>
                </div>
              </div>
            </div>
          ))}
          {!pending.length && !undated.length && <p className="text-sm text-gris">Toutes les demandes ont été traitées.</p>}
        </div>
      )}
      <p className="mt-6 text-xs text-gris">Valider une demande ne prévient pas l&apos;appelant : rappelez-le pour lui confirmer le rendez-vous.</p>
    </div>
  );
}
