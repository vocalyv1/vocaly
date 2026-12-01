"use client";

import { useState } from "react";
import { VoiceCarousel } from "@/components/VoiceCarousel";
import { DEFAULT_VOICE_ID } from "@/lib/agent/voices";

// Landing : les agents vocaux défilent comme dans l'espace client ; le visiteur écoute chaque voix.
export function LandingVoices() {
  const [id, setId] = useState(DEFAULT_VOICE_ID);
  return <VoiceCarousel value={id} onChange={setId} showcase />;
}
