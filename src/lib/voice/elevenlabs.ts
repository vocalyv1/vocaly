import "server-only";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import type { ElevenLabs } from "@elevenlabs/elevenlabs-js";
import type { Agent, Business } from "@/lib/workspace";
import { buildSystemPrompt, type FaqItem } from "./prompt";

// Tous les appels à ElevenLabs passent par ici, côté serveur uniquement (clé jamais exposée au navigateur).
export const elevenLabsConfigured = () => Boolean(process.env.ELEVENLABS_API_KEY);

let client: ElevenLabsClient | null = null;
export function el() {
  if (!process.env.ELEVENLABS_API_KEY) throw new Error("ELEVENLABS_API_KEY manquant");
  client ??= new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
  return client;
}

export type KbDoc = { id: string; name: string; type: "text" | "url" | "file" };

// Modèle de langage et de voix. Voix : eleven_v4_turbo (multilingue, temps réel) à la place de flash v2.5, qui hachait
// et mâchait les mots en français (retour de Thierry le 06/12/2026, voix Émilie). turbo v2.5 n'est pas accepté hors anglais.
const LLM = "gemini-2.5-flash" as ElevenLabs.Llm;
const TTS_MODEL = "eleven_v4_turbo" as ElevenLabs.TtsConversationalModel;
// Diction : voix un peu plus stable que le défaut (0,5), vitesse normale.
const TTS_TUNING = { stability: 0.6, similarityBoost: 0.75, speed: 1 } as const;

export function buildConversationConfig(business: Business, agent: Agent, faq: FaqItem[], docs: KbDoc[]): ElevenLabs.ConversationalConfig {
  const transfers = agent.transfer_rules
    .filter((r) => r.phone)
    .map((r) => ({
      transferDestination: { type: "phone" as const, phoneNumber: r.phone.replace(/\s/g, "") },
      condition: (r.when || `L'appelant demande ${r.label || "un collaborateur"}`) + (r.hours ? ` (uniquement ${r.hours} ; en dehors, prends un message)` : ""),
    }));
  const tools: Record<string, unknown> = {
    endCall: { type: "system", name: "end_call", params: { systemToolType: "end_call" } },
  };
  if (transfers.length) {
    tools.transferToNumber = { type: "system", name: "transfer_to_number", params: { systemToolType: "transfer_to_number", transfers } };
  }
  return {
    agent: {
      firstMessage: agent.speaks_first ? agent.greeting : "",
      language: "fr",
      prompt: {
        prompt: buildSystemPrompt(business, agent, faq),
        llm: LLM,
        temperature: 0.4,
        timezone: business.timezone || "Africa/Brazzaville",
        knowledgeBase: docs.map((d) => ({ type: d.type, name: d.name, id: d.id, usageMode: "auto" as const })),
        rag: { enabled: docs.length > 0 },
        builtInTools: tools as ElevenLabs.BuiltInToolsInput,
      } as ElevenLabs.PromptAgentApiModelOutput,
    },
    tts: { voiceId: agent.voice_id, modelId: TTS_MODEL, ...TTS_TUNING } as ElevenLabs.TtsConversationalConfigOutput,
    conversation: { maxDurationSeconds: agent.max_call_seconds } as ElevenLabs.ConversationConfigOutput,
  };
}

// Crée l'agent ElevenLabs s'il n'existe pas encore, sinon le met à jour. Renvoie son identifiant.
// Les voix proposées viennent de la bibliothèque publique d'ElevenLabs : une voix doit être ajoutée au compte
// (« My Voices ») avant qu'un agent puisse l'utiliser. On l'ajoute automatiquement la première fois.
const voiceReady = new Map<string, string>();
export async function ensureVoice(voiceId: string) {
  const known = voiceReady.get(voiceId);
  if (known) return known;
  try {
    await el().voices.get(voiceId);
    voiceReady.set(voiceId, voiceId);
    return voiceId;
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode !== 400 && (e as { statusCode?: number }).statusCode !== 404) throw e;
  }
  const shared = await el().voices.getShared({ search: voiceId, pageSize: 10 });
  const v = shared.voices.find((x) => x.voiceId === voiceId);
  if (!v) return voiceId; // introuvable dans la bibliothèque : ElevenLabs renverra l'erreur de voix, affichée à l'utilisateur
  const added = await el().voices.share(v.publicOwnerId, voiceId, { newName: v.name });
  const id = added.voiceId || voiceId;
  voiceReady.set(voiceId, id);
  return id;
}

// `privateAgent` : l'agent n'accepte que des sessions signées par notre serveur (agent de test, limité avant paiement).
export async function upsertProviderAgent(existingId: string | null, name: string, config: ElevenLabs.ConversationalConfig, privateAgent = false) {
  if (config.tts?.voiceId) config = { ...config, tts: { ...config.tts, voiceId: await ensureVoice(config.tts.voiceId) } };
  const platformSettings = privateAgent ? { auth: { enableAuth: true } } : undefined;
  if (existingId) {
    await el().conversationalAi.agents.update(existingId, { name, conversationConfig: config, ...(platformSettings ? { platformSettings } : {}) });
    return existingId;
  }
  const res = await el().conversationalAi.agents.create({ name, conversationConfig: config, tags: ["vocaly"], ...(platformSettings ? { platformSettings } : {}) });
  return res.agentId;
}

// Essais dans le navigateur avant paiement : 5 conversations de 2 minutes au plus (décision Thierry 29/11/2026, avant : 3 minutes).
export const TEST_LIMITS = { calls: 5, seconds: 120 };

// Nombre de conversations déjà passées avec l'agent de test (source : ElevenLabs, pas une estimation).
export async function countTestConversations(agentId: string, max = TEST_LIMITS.calls) {
  const res = await el().conversationalAi.conversations.list({ agentId, pageSize: max });
  return res.conversations.length;
}

// Adresse de session à usage unique pour l'agent de test (privé : seules ces sessions sont acceptées).
export async function testSessionUrl(agentId: string) {
  return (await el().conversationalAi.conversations.getSignedUrl({ agentId })).signedUrl;
}

export async function createTextDoc(name: string, text: string) {
  return (await el().conversationalAi.knowledgeBase.documents.createFromText({ name, text })).id;
}
export async function createUrlDoc(name: string, url: string) {
  return (await el().conversationalAi.knowledgeBase.documents.createFromUrl({ name, url })).id;
}
// ElevenLabs refuse un fichier sans type MIME : on le déduit de l'extension (le stockage renvoie souvent « octet-stream »).
const MIME: Record<string, string> = {
  pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", txt: "text/plain",
  md: "text/markdown", html: "text/html", htm: "text/html", epub: "application/epub+zip",
};
export async function createFileDoc(name: string, file: Blob, filename: string) {
  const type = MIME[(filename.split(".").pop() ?? "").toLowerCase()] ?? file.type;
  return (await el().conversationalAi.knowledgeBase.documents.createFromFile({ name, file: new File([file], filename, { type }) })).id;
}
export async function deleteProviderAgent(id: string) {
  await el().conversationalAi.agents.delete(id);
}
// Voix personnelle du client : clonage instantané à partir d'un enregistrement (1 à 2 minutes).
export async function cloneVoice(name: string, audio: Blob, filename: string) {
  const res = await el().voices.ivc.create({
    name, files: [new File([audio], filename, { type: audio.type || "audio/webm" })],
    removeBackgroundNoise: true, description: "Voix personnelle d'un client Vocaly", labels: { language: "fr" },
  } as Parameters<ReturnType<typeof el>["voices"]["ivc"]["create"]>[0]);
  return res.voiceId;
}
export async function speechSample(voiceId: string, text: string) {
  const stream = await el().textToSpeech.convert(voiceId, { text, modelId: "eleven_multilingual_v2", outputFormat: "mp3_44100_64" });
  return Buffer.from(await new Response(stream as ReadableStream<Uint8Array>).arrayBuffer());
}
export async function deleteVoice(id: string) {
  await el().voices.delete(id);
}
export async function deleteDoc(id: string) {
  await el().conversationalAi.knowledgeBase.documents.delete(id, { force: true });
}

// Message d'erreur lisible pour l'utilisateur (le détail technique part dans error_logs).
export function providerErrorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes("SUPABASE_SERVICE_ROLE_KEY")) return "Configuration du serveur incomplète (clé service Supabase manquante dans Vercel).";
  if (msg.includes("ELEVENLABS_API_KEY")) return "Le service vocal n'est pas encore branché (clé ElevenLabs manquante dans Vercel).";
  if (/401|unauthori/i.test(msg)) return "La clé ElevenLabs est refusée. Vérifiez-la dans Vercel.";
  if (/quota|limit|402/i.test(msg)) return "Le quota ElevenLabs est atteint.";
  if (/voice/i.test(detail(e))) return `La voix choisie n'est pas disponible sur le compte ElevenLabs. Choisissez une autre voix ou ajoutez-la dans ElevenLabs (${detail(e)}).`;
  const d = detail(e);
  return `Le service vocal n'a pas répondu correctement${d ? ` (${d})` : ""}. Réessayez dans un instant.`;
}

// Code et message renvoyés par ElevenLabs, sans donnée sensible (jamais la clé), pour savoir quoi corriger.
function detail(e: unknown) {
  const err = e as { statusCode?: number; body?: unknown };
  if (!err || typeof err !== "object" || err.statusCode == null) return "";
  const b = err.body as { detail?: { message?: string; status?: string } | string } | undefined;
  const msg = typeof b?.detail === "string" ? b.detail : b?.detail?.message ?? b?.detail?.status ?? (b ? JSON.stringify(b) : "");
  return `ElevenLabs ${err.statusCode}${msg ? ` : ${String(msg).slice(0, 220)}` : ""}`;
}
