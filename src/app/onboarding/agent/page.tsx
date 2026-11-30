"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AgentDraft } from "@/lib/agent/generate";
import { VOICES } from "@/lib/agent/voices";
import { BRAND } from "@/lib/brand";
import { describe, savePendingKnowledge, type PendingKnowledge } from "@/lib/onboarding/pendingKnowledge";

// Écran « l'utilisateur corrige au lieu d'écrire » : tout est pré-rempli par le quiz.
export default function AgentReviewPage() {
  const [draft, setDraft] = useState<AgentDraft | null>(null);
  const [knowledge, setKnowledge] = useState<PendingKnowledge[]>([]);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const raw = localStorage.getItem("vocaly-onboarding");
    if (raw) setDraft(JSON.parse(raw).draft);
  }, []);

  if (!draft) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <p>Aucun agent en cours. <a className="text-brand underline" href="/onboarding">Commencer le quiz</a></p>
      </main>
    );
  }

  const set = <K extends keyof AgentDraft>(k: K, v: AgentDraft[K]) => setDraft({ ...draft, [k]: v });

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-noir">Votre agent est prêt</h1>
      <p className="mt-1 text-gris">Relisez, corrigez si besoin et donnez-lui vos informations : documents, site web ou texte.</p>

      <section className="mt-8 grid gap-6">
        <Field label="Nom de l'agent">
          <input className="input disabled:bg-perle disabled:text-gris" disabled={BRAND.lockAgentName} value={draft.name} onChange={(e) => set("name", e.target.value)} />
        </Field>

        <Field label="Voix">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => set("voiceId", v.id)}
                className={`rounded-xl border px-3 py-2 text-left ${draft.voiceId === v.id ? "border-brand bg-perle" : "border-ligne"}`}
              >
                <div className="font-medium">{v.label}</div>
                <div className="text-xs text-gris">{v.style}</div>
              </button>
            ))}
          </div>
        </Field>

        <Field label="Message d'accueil">
          <textarea className="input min-h-24" value={draft.greeting} onChange={(e) => set("greeting", e.target.value)} />
        </Field>

        <Field label="Qui parle en premier ?">
          <select className="input" value={draft.speaksFirst ? "agent" : "caller"} onChange={(e) => set("speaksFirst", e.target.value === "agent")}>
            <option value="agent">L&apos;agent décroche et salue</option>
            <option value="caller">L&apos;agent attend que l&apos;appelant parle</option>
          </select>
        </Field>

        <Field label="Instructions">
          <textarea className="input min-h-56 font-mono text-sm" value={draft.instructions} onChange={(e) => set("instructions", e.target.value)} />
        </Field>

        <Field label="Durée maximale d'un appel (minutes)">
          <input
            type="number" min={1} max={30} className="input"
            value={Math.round(draft.maxCallSeconds / 60)}
            onChange={(e) => set("maxCallSeconds", Number(e.target.value) * 60)}
          />
        </Field>

        <Field label="Tags pour classer les appels">
          <div className="flex flex-wrap gap-2">
            {draft.tags.map((t, i) => (
              <span key={i} className="rounded-full bg-perle px-3 py-1 text-sm" title={t.description}>{t.name}</span>
            ))}
          </div>
        </Field>

        <Knowledge items={knowledge} onChange={setKnowledge} />
      </section>

      <div className="mt-10 flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            const raw = JSON.parse(localStorage.getItem("vocaly-onboarding") ?? "{}");
            localStorage.setItem("vocaly-onboarding", JSON.stringify({ ...raw, draft: { ...draft, faq: [] } }));
            try { await savePendingKnowledge(knowledge); } catch {}
            router.push("/onboarding/enregistrer");
          }}
          className="rounded-xl bg-brand px-6 py-3 font-medium text-sur-brand disabled:opacity-50"
        >
          {saving ? "Enregistrement…" : "Enregistrer mon agent"}
        </button>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-noir">{label}</span>
      {children}
    </label>
  );
}

const MAX_FILE = 4 * 1024 * 1024;
const EXT = /\.(pdf|docx|txt|md)$/i;

// Connaissances de l'agent : ce qu'il sait vient uniquement de ce que l'entreprise fournit.
function Knowledge({ items, onChange }: { items: PendingKnowledge[]; onChange: (v: PendingKnowledge[]) => void }) {
  const [tab, setTab] = useState<"file" | "url" | "text">("file");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const add = (item: PendingKnowledge) => { onChange([...items, item]); setError(""); };

  return (
    <div className="grid gap-3">
      <div>
        <span className="text-sm font-medium text-noir">Connaissances de l&apos;agent</span>
        <p className="text-sm text-gris">
          L&apos;agent répond uniquement à partir de ce que vous lui donnez : tarifs, services, horaires, procédures.
          Vous pourrez en ajouter d&apos;autres plus tard.
        </p>
      </div>

      <div className="flex gap-1 rounded-xl bg-perle p-1 text-sm" role="tablist">
        {([["file", "Documents"], ["url", "Site web"], ["text", "Texte"]] as const).map(([k, l]) => (
          <button
            key={k} type="button" role="tab" aria-selected={tab === k}
            onClick={() => { setTab(k); setError(""); }}
            className={`flex-1 rounded-lg px-3 py-2 ${tab === k ? "bg-surface font-medium text-noir shadow-sm" : "text-gris"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "file" && (
        <label className="grid cursor-pointer place-items-center gap-1 rounded-xl border border-dashed border-ligne px-4 py-6 text-center hover:border-brand">
          <span className="font-medium text-noir">Ajouter des documents de référence</span>
          <span className="text-xs text-gris">PDF, Word (.docx) ou texte, 4 Mo maximum par fichier</span>
          <input
            type="file" multiple accept=".pdf,.docx,.txt,.md" className="sr-only"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              const bad = files.find((f) => !EXT.test(f.name) || f.size > MAX_FILE);
              if (bad) setError(`« ${bad.name} » n'est pas accepté : PDF, Word ou texte de 4 Mo maximum.`);
              const ok = files.filter((f) => EXT.test(f.name) && f.size <= MAX_FILE);
              if (ok.length) onChange([...items, ...ok.map((file) => ({ kind: "file" as const, file }))]);
            }}
          />
        </label>
      )}

      {tab === "url" && (
        <div className="flex gap-2">
          <input className="input flex-1" type="url" placeholder="https://www.votre-site.com" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button
            type="button" className="rounded-xl border border-ligne px-4 hover:border-brand"
            onClick={() => {
              const u = url.trim();
              if (!/^https?:\/\/[^\s.]+\.[^\s]+$/.test(u)) return setError("Lien invalide : il doit commencer par https://");
              add({ kind: "url", url: u }); setUrl("");
            }}
          >
            Ajouter
          </button>
        </div>
      )}

      {tab === "text" && (
        <div className="grid gap-2">
          <input className="input" placeholder="Titre (ex. Nos tarifs)" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          <textarea className="input min-h-32" placeholder="Collez ou écrivez les informations que l'agent doit connaître" value={content} onChange={(e) => setContent(e.target.value)} />
          <button
            type="button" className="justify-self-end rounded-xl border border-ligne px-4 py-2 hover:border-brand"
            onClick={() => {
              if (title.trim().length < 2) return setError("Donnez un titre.");
              if (content.trim().length < 10) return setError("Le texte est trop court.");
              add({ kind: "text", title: title.trim(), content: content.trim() }); setTitle(""); setContent("");
            }}
          >
            Ajouter ce texte
          </button>
        </div>
      )}

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      {items.length > 0 && (
        <ul className="grid gap-2">
          {items.map((it, i) => (
            <li key={i} className="flex items-center justify-between gap-3 rounded-xl border border-ligne px-3 py-2 text-sm">
              <span className="shrink-0 text-gris">{it.kind === "file" ? "Document" : it.kind === "url" ? "Site web" : "Texte"}</span>
              <span className="min-w-0 flex-1 truncate text-noir">{describe(it)}</span>
              <button type="button" className="text-gris hover:text-noir" aria-label="Retirer" onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
