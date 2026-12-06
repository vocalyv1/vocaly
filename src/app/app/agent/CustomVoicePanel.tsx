"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Notice } from "@/components/app/ui";
import { play } from "@/components/app/sound";
import { createCustomVoice, deleteCustomVoice } from "./actions";

// Texte à lire pour cloner la voix : environ une minute, avec des chiffres, des questions et des noms propres.
const SCRIPT = `Bonjour, et merci de votre appel. Vous êtes bien chez nous, je suis là pour vous aider.
Nous sommes ouverts du lundi au vendredi, de huit heures à dix-huit heures, et le samedi matin.
Pouvez-vous me donner votre nom et le numéro auquel on peut vous rappeler ?
Pour un devis, dites-moi ce dont vous avez besoin, la quantité, et pour quand vous le souhaitez.
Nous livrons à Brazzaville, à Pointe-Noire et à Dolisie, en général sous quarante-huit heures.
Le prix dépend de votre demande : un conseiller vous recontactera rapidement avec une proposition claire.
Si c'est urgent, je peux aussi vous mettre en relation avec un collaborateur.
Avez-vous une autre question ? Très bien. Merci pour votre confiance, et à très bientôt.`;

const MIN_SECONDS = 60;
const MAX_SECONDS = 150;

type Props = { eligible: boolean; hasVoice: boolean; inUse: boolean; canEdit: boolean };

export function CustomVoicePanel({ eligible, hasVoice, inUse, canEdit }: Props) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audio, setAudio] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [redo, setRedo] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  if (!eligible) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-gris">Votre agent répond avec votre propre voix : enregistrez-vous une minute, Vocaly s&apos;occupe du reste.</p>
        <p><span className="rounded-full bg-perle px-2.5 py-1 text-xs font-semibold">Inclus à partir du forfait Essentiel</span></p>
        <Link href="/app/abonnement" className="inline-block rounded-full bg-brand px-4 py-2 text-sm font-semibold text-sur-brand">Voir les forfaits</Link>
      </div>
    );
  }

  const setFile = (f: File | null) => {
    setAudio(f);
    setAudioUrl(f ? URL.createObjectURL(f) : null);
  };

  async function startRec() {
    setMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
      const r = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 96_000 } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = r.mimeType || "audio/webm";
        const blob = new Blob(chunks, { type: mime });
        setFile(new File([blob], mime.includes("mp4") ? "voix.m4a" : "voix.webm", { type: mime.split(";")[0] }));
      };
      rec.current = r;
      r.start(1000);
      setSeconds(0);
      setRecording(true);
      try { play("tick"); } catch {}
      const t0 = Date.now();
      timer.current = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS) stopRec();
      }, 500);
    } catch {
      setMsg({ ok: false, text: "Micro inaccessible : autorisez le micro dans votre navigateur, ou envoyez un fichier audio." });
    }
  }
  function stopRec() {
    if (timer.current) clearInterval(timer.current);
    if (rec.current?.state === "recording") rec.current.stop();
    setRecording(false);
  }

  const submit = () => start(async () => {
    if (!audio) return;
    setMsg(null);
    const fd = new FormData();
    fd.set("audio", audio);
    fd.set("consent", consent ? "on" : "");
    const r = await createCustomVoice(fd);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setFile(null); setRedo(false); try { play("tick"); } catch {} }
  });

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const tooShort = !recording && Boolean(audio) && seconds > 0 && seconds < MIN_SECONDS;

  if (hasVoice && !redo) {
    return (
      <div className="space-y-3 text-sm">
        <p><span className="rounded-full bg-traite/10 px-2.5 py-1 text-xs font-semibold text-traite">Votre voix est prête</span></p>
        <p className="text-gris">
          {inUse ? "Votre agent utilise votre voix." : "Choisissez « Ma voix » dans le choix de la voix ci-dessous, enregistrez puis publiez votre agent."}
        </p>
        {msg && <Notice tone={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => { setRedo(true); setMsg(null); }}>Réenregistrer</Button>
            <Button variant="ghost" disabled={pending} onClick={() => start(async () => { const r = await deleteCustomVoice(); setMsg({ ok: r.ok, text: r.message }); })}>Supprimer ma voix</Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      <p className="text-gris">Enregistrez-vous en lisant le texte ci-dessous, dans un endroit calme, téléphone ou micro à 20 cm de la bouche, d&apos;une voix naturelle. 1 à 2 minutes suffisent.</p>
      <blockquote className="whitespace-pre-line rounded-2xl bg-perle p-4 leading-relaxed text-noir">{SCRIPT}</blockquote>

      <div className="flex flex-wrap items-center gap-3">
        {recording ? (
          <Button onClick={stopRec}>■ Arrêter ({mmss(seconds)})</Button>
        ) : (
          <Button disabled={!canEdit || pending} onClick={startRec}>{audio ? "● Recommencer" : "● Enregistrer ma voix"}</Button>
        )}
        {recording && <span className="flex items-center gap-2 text-xs text-gris"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />{seconds < MIN_SECONDS ? `Encore ${MIN_SECONDS - seconds} s au moins` : "C'est suffisant, arrêtez quand vous avez fini"}</span>}
        {!recording && (
          <label className="cursor-pointer text-xs text-gris underline">
            ou envoyer un fichier audio
            <input type="file" accept="audio/*" className="sr-only" disabled={!canEdit}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setSeconds(0); setFile(f); } }} />
          </label>
        )}
      </div>
      {tooShort && <Notice tone="error">Enregistrement trop court : lisez le texte en entier (au moins 1 minute).</Notice>}

      {audio && audioUrl && !recording && (
        <div className="space-y-3">
          <audio controls src={audioUrl} className="w-full" />
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>Je certifie que cette voix est la mienne, ou que la personne enregistrée m&apos;a donné son accord pour qu&apos;elle soit utilisée par l&apos;agent téléphonique de mon entreprise.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!consent || pending || tooShort} onClick={submit}>{pending ? "Création de votre voix…" : "Créer ma voix"}</Button>
            {redo && <Button variant="ghost" onClick={() => { setRedo(false); setFile(null); }}>Annuler</Button>}
          </div>
        </div>
      )}
      {msg && <Notice tone={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
    </div>
  );
}
