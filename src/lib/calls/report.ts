import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

// Rapport structuré produit après chaque appel. Toute information absente de la conversation vaut « Non communiqué ».
export const ReportSchema = z.object({
  summary: z.string().describe("Résumé de l'appel en 2 à 4 phrases, en français."),
  caller_name: z.string().describe("Nom de l'appelant, ou « Non communiqué »."),
  caller_phone: z.string().describe("Numéro donné par l'appelant pendant l'appel, ou « Non communiqué »."),
  caller_email: z.string().describe("E-mail donné par l'appelant, ou « Non communiqué »."),
  caller_kind: z.enum(["particulier", "entreprise", "Non communiqué"]).describe("L'appelant appelle pour lui-même (particulier) ou pour une organisation (entreprise)."),
  caller_company: z.string().describe("Nom de l'entreprise ou de l'organisation de l'appelant, ou « Non communiqué »."),
  existing_customer: z.enum(["oui", "non", "Non communiqué"]).describe("L'appelant dit être déjà client."),
  location: z.string().describe("Ville, quartier ou adresse concernée par la demande, ou « Non communiqué »."),
  request_type: z.string().describe("Type de demande en 2 à 5 mots (ex. « Demande de devis », « Information horaires »)."),
  request_details: z.string().describe("Ce que veut précisément l'appelant, en 2 à 4 phrases complètes, avec tous les détails donnés."),
  need: z.array(z.object({ label: z.string(), value: z.string() })).describe(
    "Fiche du besoin : chaque information concrète recueillie, une par ligne (ex. « Produit » : « Climatiseur split 12 000 BTU », « Quantité » : « 3 », « Lieu » : « Bureaux, Centre-ville, Pointe-Noire », « Délai » : « Avant le 20 décembre », « Budget » : « Environ 900 000 FCFA », « Problème » : « La machine s'arrête après 10 minutes », « Depuis » : « Lundi »). Uniquement ce qui a été dit, rien d'inventé.",
  ),
  budget: z.string().describe("Budget annoncé par l'appelant, ou « Non communiqué »."),
  deadline: z.string().describe("Délai ou date limite du besoin, ou « Non communiqué »."),
  missing_info: z.array(z.string()).describe("Informations importantes pour traiter la demande que l'appel n'a pas permis d'obtenir (à demander au rappel). Liste vide si rien ne manque."),
  qualification: z.enum(["chaud", "tiède", "froid"]).describe(
    "chaud = besoin précis, délai court ou budget prêt, veut avancer ; tiède = besoin réel mais flou ou sans échéance ; froid = simple renseignement, pas de projet.",
  ),
  qualification_reason: z.string().describe("Pourquoi cette qualification, en une phrase."),
  urgency: z.enum(["faible", "moyenne", "haute"]),
  appointment_requested: z.boolean().describe("L'appelant a demandé un rendez-vous, une réservation ou une visite."),
  appointment_preference: z.string().describe("Date et heure souhaitées telles que dites par l'appelant, ou « Non communiqué ». Jamais une date inventée."),
  appointment_datetime: z.string().describe(
    "Si l'appelant a donné un jour ET une heure précis, la date et l'heure au format AAAA-MM-JJTHH:MM (heure locale de l'entreprise), calculées à partir de la date de l'appel (« demain 10 h », « lundi prochain à 15 h »). Sinon chaîne vide.",
  ),
  is_lead: z.boolean().describe("Prospect : l'appelant envisage d'acheter ou de devenir client."),
  outcome: z.enum(["resolved", "transferred", "message", "unresolved"]).describe(
    "resolved = la demande a reçu sa réponse ; transferred = l'appel a été transféré ; message = un message a été pris pour rappel ; unresolved = la demande reste sans réponse.",
  ),
  next_action: z.string().describe("Action concrète que l'équipe doit faire maintenant (ex. « Rappeler M. Okemba avant 17 h pour le devis »), ou « Aucune »."),
  caller_sentiment: z.enum(["satisfait", "neutre", "mécontent"]),
  unanswered_questions: z.array(z.string()).describe(
    "Questions précises de l'appelant auxquelles l'agent n'a pas su répondre (il a dit ne pas savoir, a proposé de prendre un message faute d'information, ou a éludé). Reformulées en une question courte et claire. Liste vide si l'agent a répondu à tout.",
  ),
});
export type CallReport = z.infer<typeof ReportSchema>;

export const anthropicConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function generateReport(input: { businessName: string; agentName: string; transcript: string; durationSec: number | null; callDate?: string }) {
  const client = new Anthropic();
  const response = await client.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 6000,
    system:
      "Tu analyses la transcription d'un appel téléphonique reçu par un agent vocal pour une entreprise d'Afrique francophone. " +
      "Tu produis un rapport factuel, en français, destiné au gérant. N'invente rien : si une information n'a pas été dite, écris exactement « Non communiqué ». " +
      "Les numéros et noms doivent être recopiés tels qu'entendus. Un rendez-vous demandé n'est jamais considéré comme confirmé.",
    messages: [
      {
        role: "user",
        content:
          `Entreprise : ${input.businessName}\nAgent : ${input.agentName}\nDurée : ${input.durationSec ?? "inconnue"} s\n` +
          `Date et heure de l'appel (heure locale) : ${input.callDate ?? "inconnue"}\n\n` +
          `<transcription>\n${input.transcript}\n</transcription>`,
      },
    ],
    output_config: { format: zodOutputFormat(ReportSchema), effort: "low" },
  });
  if (!response.parsed_output) throw new Error(`Rapport illisible (stop_reason=${response.stop_reason})`);
  return { report: response.parsed_output, usage: response.usage };
}
