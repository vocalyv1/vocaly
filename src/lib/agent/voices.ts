// Voix françaises proposées (bibliothèque ElevenLabs, accent français standard, usage conversationnel).
// `id` est l'identifiant de voix ElevenLabs envoyé tel quel à l'agent.
export type Voice = { id: string; label: string; gender: "f" | "m" | "perso"; style: string; previewUrl: string; photo?: string };

export const VOICES: Voice[] = [
  // Liste choisie par Thierry le 25/11/2026 dans la bibliothèque ElevenLabs.
  { id: "M4ZqLOXSFqxSkn9RDxFO", photo: "/agents/tony.webp", label: "Tony", gender: "m", style: "Chaleureux, énergique",
    previewUrl: "https://storage.googleapis.com/eleven-public-prod/database/workspace/4dbe56a53b3a4f5d917e11b6853c1222/voices/M4ZqLOXSFqxSkn9RDxFO/aVMYZBUL38F9IBvUpiVF.mp3" },
  { id: "W7gPf09CF58wFFfr22VS", photo: "/agents/christian.webp", label: "Christian", gender: "m", style: "Posé, professionnel",
    previewUrl: "https://storage.googleapis.com/eleven-public-prod/database/workspace/813d7a8bedab4e049c693fa513f92043/voices/W7gPf09CF58wFFfr22VS/veVMR4cSMRN7l8kEHJ5Z.mp3" },
  // 19/12/2026 (Thierry) : Tchala remplace Esaïe (voix « Tchala – African French Social Media »).
  { id: "5YG9WEMRnesbesMvBVxh", photo: "/agents/esaie.webp", label: "Tchala", gender: "m", style: "Jeune, naturel, accent d'Afrique",
    previewUrl: "https://storage.googleapis.com/eleven-public-prod/database/workspace/367d4e7ae2384193bf79b0be20330b05/voices/5YG9WEMRnesbesMvBVxh/Y3dHEH23XHcIds3RTUtc.mp3" },
  { id: "fBpCO0Kf0krKLYGOu65w", photo: "/agents/emilie.webp", label: "Émilie", gender: "f", style: "Énergique, rassurante",
    previewUrl: "https://storage.googleapis.com/eleven-public-prod/database/user/user_7701keew668mfwdvj6a4k5zm6kpx/voices/fBpCO0Kf0krKLYGOu65w/84b691e5-0664-4dd2-94dc-6f5c1ac3c675.mp3" },
  { id: "DOqLhiOMs8JmafdomNTP", photo: "/agents/cecile.webp", label: "Cécile", gender: "f", style: "Calme, accueillante",
    previewUrl: "https://storage.googleapis.com/eleven-public-prod/database/workspace/ed9b05e6324c457685490352e9a1ec90/voices/DOqLhiOMs8JmafdomNTP/Ey7ULsn4fcpWmO9dq3Xc.mp3" },
  // 19/12/2026 (Thierry) : Sandra remplace Alimata (voix « Sandra Madie - Calm Warm Narrator », accent d'Afrique).
  { id: "2mKBTbY0l488i1XZBHuM", photo: "/agents/alimata.webp", label: "Sandra", gender: "f", style: "Calme, chaleureuse, accent d'Afrique",
    previewUrl: "https://storage.googleapis.com/eleven-public-prod/database/workspace/46e764a241ce49f09de92faa5459ea4a/voices/2mKBTbY0l488i1XZBHuM/ef1d8807-87a7-4a42-8334-c35fc776a771.mp3" },
];

// Voix par défaut (choix de Thierry) : Tony.
export const DEFAULT_VOICE_ID = "M4ZqLOXSFqxSkn9RDxFO";

export function voiceById(id: string) {
  return VOICES.find((v) => v.id === id);
}
