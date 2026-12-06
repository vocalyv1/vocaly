import { z } from "zod";

// Réglages de l'entreprise, stockés dans businesses.settings (jsonb). Valeurs par défaut si absents.

export const RETENTION = [
  { value: 0, label: "Sans limite" },
  { value: 365, label: "1 an" },
  { value: 90, label: "90 jours" },
  { value: 30, label: "30 jours" },
] as const;

export const ANSWER_MODES = [
  { value: "always", label: "Tous les appels, 24 h/24", hint: "Votre numéro renvoie tous les appels vers l'agent." },
  { value: "unanswered", label: "Quand vous ne décrochez pas ou que la ligne est occupée", hint: "Vous répondez d'abord ; l'agent prend le relais si personne ne décroche." },
  { value: "closed", label: "Seulement en dehors des horaires d'ouverture", hint: "Vous activez le renvoi le soir et le désactivez le matin." },
] as const;

export const SettingsSchema = z.object({
  notifications: z.object({
    callEmail: z.boolean().default(true),        // résumé après chaque appel
    onlyFollowUp: z.boolean().default(false),    // seulement les appels qui demandent une action
    weekly: z.boolean().default(true),           // récapitulatif du lundi
    usage: z.boolean().default(true),            // alertes 80 % / 100 % des minutes
    renewal: z.boolean().default(true),          // rappels de fin d'offre
  }).default({ callEmail: true, onlyFollowUp: false, weekly: true, usage: true, renewal: true }),
  agentHours: z.object({
    mode: z.enum(["always", "unanswered", "closed"]).default("always"),
    closedMessage: z.string().max(500).default(""),
  }).default({ mode: "always", closedMessage: "" }),
  privacy: z.object({
    retentionDays: z.number().int().min(0).max(3650).default(0),
  }).default({ retentionDays: 0 }),
  // Agent vocal sur le site web du client (forfaits Essentiel et Pro). `key` = identifiant public du widget.
  webWidget: z.object({
    enabled: z.boolean().default(false),
    domains: z.array(z.string().max(253)).max(10).default([]),
    key: z.string().max(64).default(""),
  }).default({ enabled: false, domains: [], key: "" }),
  // Voix de l'entreprise clonée chez ElevenLabs (forfaits Essentiel et Pro). previewPath : extrait dans le stockage.
  customVoice: z.object({
    voiceId: z.string().max(64).default(""),
    createdAt: z.string().max(40).default(""),
    previewPath: z.string().max(300).default(""),
  }).default({ voiceId: "", createdAt: "", previewPath: "" }),
});
export type Settings = z.infer<typeof SettingsSchema>;

export function readSettings(raw: unknown): Settings {
  const p = SettingsSchema.safeParse(raw ?? {});
  return p.success ? p.data : SettingsSchema.parse({});
}

export const ROLES: Record<string, string> = { owner: "Propriétaire", admin: "Gestion", member: "Gestion", viewer: "Lecture seule" };
export const canEdit = (role: string) => role !== "viewer";
