// Qualification d'un appelant, déduite de l'appel par le rapport.
const STYLE: Record<string, string> = {
  chaud: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  "tiède": "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  froid: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
};
const LABEL: Record<string, string> = { chaud: "Prospect chaud", "tiède": "Prospect tiède", froid: "Renseignement" };

export function QualifBadge({ q }: { q?: string | null }) {
  if (!q || !STYLE[q]) return null;
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLE[q]}`}>{LABEL[q]}</span>;
}
