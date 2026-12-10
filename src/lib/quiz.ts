import { z } from "zod";

// Quiz d'onboarding : réponses à choix unique ou multiple, plus quelques champs libres courts.
// Chaque réponse sert à générer l'agent (voir lib/agent/generate.ts).

export type Option = { value: string; label: string };

export type Question =
  | { id: string; kind: "single" | "multi"; title: string; help?: string; options: Option[] }
  | { id: string; kind: "text"; title: string; help?: string; placeholder: string; optional?: boolean };

export const SECTORS: Option[] = [
  { value: "sante", label: "Santé (clinique, cabinet, pharmacie)" },
  { value: "education", label: "Éducation (école, centre de formation)" },
  { value: "hotellerie", label: "Hôtel, résidence, restaurant" },
  { value: "transport", label: "Transport, agence de voyage" },
  { value: "immobilier", label: "Immobilier, location" },
  { value: "beaute", label: "Beauté, coiffure, bien-être" },
  { value: "garage", label: "Garage, artisan, dépannage" },
  { value: "banque", label: "Banque, finance & microfinance" },
  { value: "commerce", label: "Commerce & distribution" },
  { value: "services", label: "Services aux entreprises" },
  { value: "autre", label: "Autre (précisez)" },
];

// Villes du Congo-Brazzaville (chefs-lieux de département et principales villes).
export const CITIES: Option[] = [
  "Brazzaville", "Pointe-Noire", "Dolisie", "Nkayi", "Ouesso", "Owando", "Oyo", "Impfondo", "Madingou", "Sibiti",
  "Kinkala", "Djambala", "Ewo", "Mossendjo", "Gamboma", "Mossaka", "Makoua", "Kintélé", "Loutété", "Mouyondzi",
].map((c) => ({ value: c, label: c }));

export const QUESTIONS: Question[] = [
  { id: "businessName", kind: "text", title: "Comment s'appelle votre entreprise ?", placeholder: "Ex. Clinique Les Palmiers" },
  { id: "sector", kind: "single", title: "Quelle est votre activité ?", options: SECTORS },
  { id: "city", kind: "single", title: "Dans quelle ville êtes-vous ?", options: CITIES },
  {
    id: "callReasons", kind: "multi", title: "Pourquoi vos clients appellent-ils ?", help: "Plusieurs choix possibles",
    options: [
      { value: "infos", label: "Demander des informations (horaires, adresse, services)" },
      { value: "prix", label: "Connaître les prix" },
      { value: "rdv", label: "Prendre ou modifier un rendez-vous" },
      { value: "reservation", label: "Réserver (chambre, table, place)" },
      { value: "commande", label: "Passer ou suivre une commande" },
      { value: "devis", label: "Demander un devis" },
      { value: "reclamation", label: "Faire une réclamation" },
      { value: "urgence", label: "Signaler une urgence" },
      { value: "personne", label: "Parler à une personne précise" },
    ],
  },
  {
    id: "transfer", kind: "single", title: "Quand l'agent doit-il transférer l'appel à un humain ?",
    options: [
      { value: "urgent", label: "Seulement en cas d'urgence" },
      { value: "asked", label: "Quand l'appelant le demande" },
      { value: "unknown", label: "Quand l'agent ne connaît pas la réponse" },
      { value: "never", label: "Jamais : il prend un message" },
    ],
  },
  {
    id: "hours", kind: "text", title: "Quels sont vos horaires d'ouverture ?",
    placeholder: "Ex. Lundi-vendredi 8h-18h, samedi 9h-13h",
  },
];

// 10/12/2026 (Thierry) : questionnaire réduit à 6 questions. Ne sont plus posés : description de l'activité,
// appels par jour, moments où l'on rate des appels, rôle de l'agent (déduit des motifs d'appel) et ton (chaleureux
// par défaut, modifiable dans Mon agent). Ces champs restent acceptés pour les anciens brouillons.
const GOALS = ["answer", "book", "route", "qualify"] as const;
function goalFromReasons(r: string[]): (typeof GOALS)[number] {
  if (r.includes("rdv") || r.includes("reservation")) return "book";
  if (r.includes("devis") || r.includes("commande")) return "qualify";
  if (r.includes("personne")) return "route";
  return "answer";
}

export const QuizAnswersSchema = z.object({
  businessName: z.string().min(2),
  sector: z.string(),
  // Activité écrite par l'utilisateur quand il choisit « Autre ».
  sectorOther: z.string().trim().max(80).optional(),
  activity: z.string().trim().optional(),
  city: z.string().min(2),
  callsPerDay: z.string().optional(),
  callReasons: z.array(z.string()).min(1),
  missedWhen: z.array(z.string()).default([]),
  goal: z.enum(GOALS).optional(),
  transfer: z.enum(["urgent", "asked", "unknown", "never"]),
  tone: z.enum(["formal", "warm", "direct"]).default("warm"),
  hours: z.string().min(3),
}).transform((a) => {
  const sectorLabel = a.sector === "autre" ? a.sectorOther || "Autre activité" : SECTORS.find((o) => o.value === a.sector)?.label ?? a.sector;
  return {
    ...a,
    activity: a.activity && a.activity.length >= 3 ? a.activity : `${sectorLabel} à ${a.city}`,
    goal: a.goal ?? goalFromReasons(a.callReasons),
  };
});
export type QuizAnswers = z.infer<typeof QuizAnswersSchema>;
