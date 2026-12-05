// Lecture des horaires d'ouverture saisis en texte libre (« Lun–Ven 8h–18h, Sam 9h–13h »).
// Sert à dessiner l'agenda. Si rien n'est lisible : lundi–samedi 8 h–18 h, et l'agenda le signale.

export type DayHours = { open: number; close: number } | null; // minutes depuis minuit, null = fermé
export type Week = { days: DayHours[]; guessed: boolean };      // index 0 = lundi … 6 = dimanche

const DAYS: [RegExp, number][] = [
  [/^lun/, 0], [/^mar/, 1], [/^mer/, 2], [/^jeu/, 3], [/^ven/, 4], [/^sam/, 5], [/^dim/, 6],
];
const dayOf = (w: string) => DAYS.find(([r]) => r.test(w))?.[1];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function daysIn(seg: string): number[] {
  const out = new Set<number>();
  if (/tous les jours|7j\/7|7 jours/.test(seg)) [0, 1, 2, 3, 4, 5, 6].forEach((d) => out.add(d));
  // Plages « lun-ven », « du lundi au vendredi »
  const range = /(lun\w*|mar\w*|mer\w*|jeu\w*|ven\w*|sam\w*|dim\w*)\.?\s*(?:-|–|—|au|a)\s*(lun\w*|mar\w*|mer\w*|jeu\w*|ven\w*|sam\w*|dim\w*)/g;
  let m: RegExpExecArray | null;
  let rest = seg;
  while ((m = range.exec(seg))) {
    const a = dayOf(m[1]), b = dayOf(m[2]);
    if (a === undefined || b === undefined) continue;
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
    rest = rest.replace(m[0], " ");
  }
  for (const w of rest.split(/[^a-z]+/)) { const d = dayOf(w); if (d !== undefined && w.length >= 3) out.add(d); }
  return [...out];
}

function timesIn(seg: string): { open: number; close: number } | null {
  const t = [...seg.matchAll(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/g)].map((m) => +m[1] * 60 + (m[2] ? +m[2] : 0)).filter((x) => x <= 24 * 60);
  if (t.length < 2) return null;
  const open = Math.min(...t), close = Math.max(...t);
  return close > open ? { open, close } : null;
}

export function parseHours(hours: string | null, closedDays: string | null): Week {
  const days: (DayHours | undefined)[] = Array(7).fill(undefined);
  let found = false;
  for (const raw of norm(hours ?? "").split(/[,;\n]|\bet\b/)) {
    const seg = raw.trim();
    if (!seg) continue;
    const ds = daysIn(seg);
    if (/ferme/.test(seg)) { ds.forEach((d) => (days[d] = null)); continue; }
    const t = timesIn(seg);
    if (!t) continue;
    found = true;
    for (const d of ds.length ? ds : [0, 1, 2, 3, 4, 5]) if (days[d] === undefined || days[d] === null) days[d] = t;
  }
  const def = { open: 8 * 60, close: 18 * 60 };
  const week: DayHours[] = days.map((d, i) => (d === undefined ? (found ? null : i < 6 ? def : null) : d));
  for (const d of daysIn(norm(closedDays ?? ""))) week[d] = null;
  return { days: week, guessed: !found };
}

export const fmtMin = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;
