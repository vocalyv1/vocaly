"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, Notice } from "@/components/app/ui";
import { play } from "@/components/app/sound";
import { saveWebWidget } from "./actions";

type Props = { eligible: boolean; published: boolean; enabled: boolean; domains: string[]; widgetKey: string; site: string; agentName: string; canEdit: boolean };

// Mon agent > Sur votre site : l'agent répond aussi aux visiteurs du site web, par la voix, dans le navigateur.
export function WebWidgetPanel(p: Props) {
  const [enabled, setEnabled] = useState(p.enabled);
  const [domains, setDomains] = useState(p.domains.join("\n"));
  const [key, setKey] = useState(p.widgetKey);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const code = `<script src="${p.site}/widget.js" data-vocaly="${key}" async></script>`;

  if (!p.eligible) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-gris">Un bouton « Parler à {p.agentName} » sur votre site : vos visiteurs posent leurs questions de vive voix, sans téléphone. Les conversations arrivent dans Appels, comme les appels.</p>
        <p><span className="rounded-full bg-perle px-2.5 py-1 text-xs font-semibold">Inclus à partir du forfait Essentiel</span></p>
        <Link href="/app/abonnement" className="inline-block rounded-full bg-brand px-4 py-2 text-sm font-semibold text-sur-brand">Voir les forfaits</Link>
      </div>
    );
  }

  const save = (on: boolean) => start(async () => {
    setMsg(null);
    const r = await saveWebWidget({ enabled: on, domains });
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) {
      setEnabled(on);
      if (r.key) setKey(r.key);
      if (r.domains) setDomains(r.domains.join("\n"));
      try { play("tick"); } catch {}
    }
  });

  return (
    <div className="space-y-4 text-sm">
      <p className="text-gris">Vos visiteurs cliquent sur « Parler à {p.agentName} » et lui parlent depuis votre site, sans téléphone. Chaque conversation arrive dans Appels avec son rapport, et ses minutes sont décomptées de votre forfait.</p>
      {!p.published && <Notice>Publiez d&apos;abord votre agent : c&apos;est la version publiée qui répond sur votre site.</Notice>}
      <label className="block">
        <span className="mb-1 block font-medium">Adresse de votre site</span>
        <textarea value={domains} onChange={(e) => setDomains(e.target.value)} rows={2} disabled={!p.canEdit}
          placeholder="monentreprise.cg" className="input w-full rounded-2xl" />
        <span className="mt-1 block text-xs text-gris">Une adresse par ligne (10 au plus). Le widget ne fonctionne que sur ces sites et leurs sous-domaines.</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {enabled ? (
          <>
            <Button disabled={pending || !p.canEdit} onClick={() => save(true)}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
            <Button variant="ghost" disabled={pending || !p.canEdit} onClick={() => save(false)}>Désactiver</Button>
            <span className="rounded-full bg-traite/10 px-2.5 py-1 text-xs font-semibold text-traite">Activé</span>
          </>
        ) : (
          <Button disabled={pending || !p.canEdit} onClick={() => save(true)}>{pending ? "Activation…" : "Activer sur mon site"}</Button>
        )}
      </div>
      {msg && <Notice tone={msg.ok ? "ok" : "error"}>{msg.text}</Notice>}
      {enabled && key && (
        <div className="space-y-2">
          <p className="font-medium">Code à coller sur votre site, juste avant &lt;/body&gt;</p>
          <div className="flex items-start gap-2">
            <code className="block flex-1 overflow-x-auto whitespace-nowrap rounded-2xl bg-perle px-3 py-2.5 text-xs">{code}</code>
            <button type="button" className="shrink-0 rounded-full border border-ligne px-3 py-2 text-xs font-semibold hover:bg-perle"
              onClick={() => { navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}>
              {copied ? "Copié" : "Copier"}
            </button>
          </div>
          <details className="text-xs text-gris">
            <summary className="cursor-pointer">Où coller ce code ?</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><b>WordPress</b> : installez l&apos;extension « WPCode » (gratuite), puis Code Snippets → Header &amp; Footer → collez le code dans « Footer ».</li>
              <li><b>Wix</b> : Paramètres → Code personnalisé → Ajouter → collez le code, placement « Body - fin ».</li>
              <li><b>Autre site</b> : transmettez ce code à la personne qui gère votre site.</li>
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
