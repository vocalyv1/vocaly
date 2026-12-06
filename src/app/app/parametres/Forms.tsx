"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Button, Field, Notice } from "@/components/app/ui";
import { ANSWER_MODES, RETENTION, ROLES, type Settings } from "@/lib/settings";
import {
  cancelInvite, changeEmail, changeMemberRole, changePassword, deleteAccount, inviteMember, removeMember,
  saveAgentHours, saveNotifications, savePrivacy, saveProfile, saveTransfers, type SState,
} from "./actions";

function Result({ s }: { s: SState }) {
  if (!s.message) return null;
  return (
    <Notice tone={s.ok ? "ok" : "error"}>
      {s.message}
      {s.link && <span className="mt-2 block break-all rounded-lg bg-surface px-3 py-2 font-mono text-xs text-noir">{s.link}</span>}
    </Notice>
  );
}

function Toggle({ name, label, hint, defaultChecked, disabled }: { name: string; label: string; hint?: string; defaultChecked?: boolean; disabled?: boolean }) {
  return (
    <label className={`flex items-start justify-between gap-4 rounded-2xl border border-ligne px-4 py-3 ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-gris">{hint}</span>}
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} disabled={disabled} className="toggle mt-1 shrink-0" />
    </label>
  );
}

// ---------- Notifications ----------
export function NotificationsForm({ n, readOnly }: { n: Settings["notifications"]; readOnly: boolean }) {
  const [s, action, pending] = useActionState(saveNotifications, {});
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm font-semibold">Par e-mail</p>
      <Toggle name="callEmail" label="Résumé après chaque appel" hint="Qui a appelé, pourquoi, et ce qu'il faut faire." defaultChecked={n.callEmail} />
      <Toggle name="onlyFollowUp" label="Seulement les appels qui demandent une action" hint="Rappel, rendez-vous à confirmer, réclamation… Les appels déjà réglés par l'agent ne sont pas envoyés." defaultChecked={n.onlyFollowUp} />
      <Toggle name="weekly" label="Récapitulatif de la semaine, le lundi" defaultChecked={n.weekly} />
      <Toggle name="usage" label="Alertes de minutes (80 % et 100 %)" defaultChecked={n.usage} />
      <Toggle name="renewal" label="Rappels avant la fin de votre offre" defaultChecked={n.renewal} />
      <p className="pt-3 text-sm font-semibold">Par WhatsApp</p>
      <Toggle name="whatsapp" label="Résumé des appels sur WhatsApp" hint="Bientôt disponible." disabled />
      {!readOnly && <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>}
      <Result s={s} />
    </form>
  );
}

// ---------- Horaires de l'agent ----------
export function AgentHoursForm({ h, codes, hours, readOnly }: { h: Settings["agentHours"]; codes: Record<string, string> | null; hours: string; readOnly: boolean }) {
  const [s, action, pending] = useActionState(saveAgentHours, {});
  const [mode, setMode] = useState(h.mode);
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-2">
        {ANSWER_MODES.map((m) => (
          <label key={m.value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 ${mode === m.value ? "border-brand bg-perle" : "border-ligne"}`}>
            <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="mt-1" />
            <span>
              <span className="block text-sm font-medium">{m.label}</span>
              <span className="mt-0.5 block text-xs text-gris">{m.hint}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="rounded-2xl bg-perle px-4 py-3 text-sm">
        {codes ? (
          mode === "always" ? <>Sur le téléphone de l&apos;entreprise, composez <Code c={codes.always} />. Pour arrêter : <Code c={codes.cancel} />.</>
          : mode === "unanswered" ? <>Sur le téléphone de l&apos;entreprise, composez <Code c={codes.unanswered} />. Pour arrêter : <Code c={codes.cancelConditional} />.</>
          : <>Le soir à la fermeture, composez <Code c={codes.always} />. Le matin à l&apos;ouverture, composez <Code c={codes.cancel} />.</>
        ) : (
          <span className="text-gris">Le renvoi se règle sur votre téléphone, avec un code. Le code à composer s&apos;affichera ici dès que votre numéro sera connecté (page Téléphone).</span>
        )}
      </div>
      <Field label="Message quand l'entreprise est fermée" hint={`Dit par l'agent si l'appelant veut venir ou être servi en dehors de vos horaires${hours ? ` (${hours})` : ""}.`}>
        <textarea name="closedMessage" defaultValue={h.closedMessage} maxLength={500} className="input min-h-20" placeholder="Nous sommes fermés pour le moment. Nous rouvrons demain à 8 h. Je peux noter votre demande pour qu'on vous rappelle." />
      </Field>
      {!readOnly && <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>}
      <Result s={s} />
    </form>
  );
}

function Code({ c }: { c: string }) {
  return <span className="rounded bg-surface px-2 py-0.5 font-mono font-semibold">{c}</span>;
}

// ---------- Transferts ----------
type Rule = { label: string; phone: string; when: string; hours: string };
export function TransfersForm({ initial, readOnly }: { initial: Rule[]; readOnly: boolean }) {
  const [rules, setRules] = useState<Rule[]>(initial);
  const [s, setS] = useState<SState>({});
  const [pending, start] = useTransition();
  const set = (i: number, k: keyof Rule, v: string) => setRules(rules.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-3">
      {rules.length === 0 && <p className="text-sm text-gris">Aucun transfert. Quand un appelant demande un humain, l&apos;agent prend un message.</p>}
      {rules.map((r, i) => (
        <div key={i} className="grid gap-2 rounded-2xl border border-ligne p-3 md:grid-cols-2">
          <input className="input" placeholder="Qui (ex. Accueil, Urgences)" value={r.label} onChange={(e) => set(i, "label", e.target.value)} />
          <input className="input" placeholder="+242 06 000 00 00" value={r.phone} onChange={(e) => set(i, "phone", e.target.value)} />
          <input className="input" placeholder="Quand (ex. urgence médicale, demande de devis)" value={r.when} onChange={(e) => set(i, "when", e.target.value)} />
          <input className="input" placeholder="Horaires (ex. lun-ven 8h-17h)" value={r.hours} onChange={(e) => set(i, "hours", e.target.value)} />
          {!readOnly && <button type="button" className="justify-self-start text-sm text-gris hover:text-noir" onClick={() => setRules(rules.filter((_, j) => j !== i))}>Retirer</button>}
        </div>
      ))}
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          {rules.length < 5 && <Button type="button" variant="ghost" onClick={() => setRules([...rules, { label: "", phone: "", when: "", hours: "" }])}>+ Ajouter un transfert</Button>}
          <Button type="button" disabled={pending} onClick={() => start(async () => setS(await saveTransfers(rules.filter((r) => r.phone.trim()))))}>
            {pending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      )}
      <p className="text-xs text-gris">En dehors des horaires indiqués, l&apos;agent prend un message au lieu de transférer. Le transfert fonctionne une fois votre numéro connecté.</p>
      <Result s={s} />
    </div>
  );
}

// ---------- Équipe ----------
type Member = { user_id: string; role: string; email: string; name: string | null; me: boolean };
type Invite = { id: string; email: string; role: string; expires_at: string };
export function TeamPanel({ members, invites, isOwner, canInvite }: { members: Member[]; invites: Invite[]; isOwner: boolean; canInvite: boolean }) {
  const [s, action, pending] = useActionState(inviteMember, {});
  const [busy, start] = useTransition();
  return (
    <div className="space-y-6">
      <ul className="divide-y divide-ligne rounded-2xl border border-ligne">
        {members.map((m) => (
          <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium">{m.name || m.email}{m.me && " (vous)"}</span>
              {m.name && <span className="block truncate text-xs text-gris">{m.email}</span>}
            </span>
            {isOwner && m.role !== "owner" ? (
              <span className="flex items-center gap-2">
                <select className="input py-1.5 text-sm" defaultValue={m.role === "member" ? "admin" : m.role} disabled={busy}
                  onChange={(e) => start(async () => { await changeMemberRole(m.user_id, e.target.value); })}>
                  <option value="admin">Gestion</option>
                  <option value="viewer">Lecture seule</option>
                </select>
                <button type="button" className="text-gris hover:text-red-600" disabled={busy} onClick={() => start(async () => { await removeMember(m.user_id); })}>Retirer</button>
              </span>
            ) : <span className="text-gris">{ROLES[m.role] ?? m.role}</span>}
          </li>
        ))}
        {invites.map((iv) => (
          <li key={iv.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="min-w-0 truncate">{iv.email} <span className="text-gris">· invitation envoyée ({ROLES[iv.role]})</span></span>
            {isOwner && <button type="button" className="text-gris hover:text-noir" disabled={busy} onClick={() => start(async () => { await cancelInvite(iv.id); })}>Annuler</button>}
          </li>
        ))}
      </ul>
      {isOwner && !canInvite ? (
        <div className="rounded-2xl bg-perle p-4 text-sm">
          <p className="font-semibold">Inviter votre équipe est inclus dans le forfait Pro</p>
          <p className="mt-1 text-gris">Donnez accès à votre secrétaire ou vos collaborateurs : chacun suit les appels avec son propre compte.</p>
          <Link href="/app/abonnement" className="mt-3 inline-block rounded-full bg-brand px-4 py-2 text-xs font-semibold text-sur-brand">Passer au forfait Pro</Link>
        </div>
      ) : isOwner ? (
        <form action={action} className="space-y-3">
          <p className="text-sm font-semibold">Inviter un collègue</p>
          <div className="grid gap-2 md:grid-cols-[1fr_180px_auto]">
            <input name="email" type="email" required className="input" placeholder="secretariat@entreprise.cg" />
            <select name="role" className="input" defaultValue="viewer">
              <option value="viewer">Lecture seule</option>
              <option value="admin">Gestion</option>
            </select>
            <Button type="submit" disabled={pending}>{pending ? "Envoi…" : "Inviter"}</Button>
          </div>
          <p className="text-xs text-gris">Lecture seule : voit les appels et les rapports. Gestion : peut aussi modifier l&apos;agent, ses connaissances et les paramètres. Seul le propriétaire paie l&apos;abonnement et gère l&apos;équipe.</p>
          <Result s={s} />
        </form>
      ) : <p className="text-sm text-gris">Seul le propriétaire du compte peut inviter ou retirer des membres.</p>}
    </div>
  );
}

// ---------- Confidentialité ----------
export function PrivacyForm({ days, readOnly }: { days: number; readOnly: boolean }) {
  const [s, action, pending] = useActionState(savePrivacy, {});
  return (
    <form action={action} className="space-y-3">
      <Field label="Conserver les transcriptions et enregistrements des appels" hint="Passé ce délai, ils sont effacés chaque nuit. Le résumé, le motif et la durée de l'appel restent visibles.">
        <select name="retentionDays" defaultValue={String(days)} className="input">
          {RETENTION.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </Field>
      {!readOnly && <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>}
      <Result s={s} />
    </form>
  );
}

export function DeleteAccountForm({ businessName, isOwner }: { businessName: string; isOwner: boolean }) {
  const [s, action, pending] = useActionState(deleteAccount, {});
  const [open, setOpen] = useState(false);
  if (!open) return <Button type="button" variant="danger" onClick={() => setOpen(true)}>{isOwner ? "Supprimer mon compte et mes données" : "Quitter cette entreprise"}</Button>;
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-red-300 p-4">
      {isOwner ? (
        <>
          <p className="text-sm">Tout sera supprimé définitivement : l&apos;agent, ses connaissances, l&apos;historique des appels, l&apos;équipe et votre compte. Les paiements déjà effectués ne sont pas remboursés. Cette action ne peut pas être annulée.</p>
          <Field label={`Pour confirmer, écrivez « ${businessName} »`}><input name="confirm" className="input" autoComplete="off" /></Field>
        </>
      ) : <p className="text-sm">Vous n&apos;aurez plus accès aux appels de {businessName}. Le propriétaire pourra vous réinviter.</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={pending}>{pending ? "Suppression…" : isOwner ? "Supprimer définitivement" : "Quitter"}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
      </div>
      <Result s={s} />
    </form>
  );
}

// ---------- Compte ----------
export function ProfileForm({ name }: { name: string }) {
  const [s, action, pending] = useActionState(saveProfile, {});
  return (
    <form action={action} className="space-y-3">
      <Field label="Votre nom"><input name="full_name" defaultValue={name} className="input" /></Field>
      <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
      <Result s={s} />
    </form>
  );
}

export function EmailForm({ email }: { email: string }) {
  const [s, action, pending] = useActionState(changeEmail, {});
  return (
    <form action={action} className="space-y-3">
      <Field label="E-mail de connexion" hint="Un lien de confirmation sera envoyé à la nouvelle adresse."><input name="email" type="email" defaultValue={email} className="input" /></Field>
      <Button type="submit" variant="ghost" disabled={pending}>{pending ? "Envoi…" : "Changer d'e-mail"}</Button>
      <Result s={s} />
    </form>
  );
}

export function PasswordForm() {
  const [s, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Nouveau mot de passe"><input name="password" type="password" minLength={8} autoComplete="new-password" className="input" /></Field>
        <Field label="Confirmer"><input name="confirm" type="password" minLength={8} autoComplete="new-password" className="input" /></Field>
      </div>
      <Button type="submit" variant="ghost" disabled={pending}>{pending ? "Enregistrement…" : "Changer le mot de passe"}</Button>
      <Result s={s} />
    </form>
  );
}

export function ThemeChoice() {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("light");
  useEffect(() => {
    try { const t = localStorage.getItem("theme"); setTheme(t === "dark" ? "dark" : t === "system" ? "system" : "light"); } catch {}
  }, []);
  const apply = (t: "light" | "dark" | "system") => {
    setTheme(t);
    const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem("theme", t); } catch {}
  };
  return (
    <div className="flex gap-1 rounded-full bg-perle p-1 text-sm">
      {([["light", "Clair"], ["dark", "Sombre"], ["system", "Comme l'appareil"]] as const).map(([k, l]) => (
        <button key={k} type="button" onClick={() => apply(k)} className={`flex-1 rounded-full px-3 py-1.5 ${theme === k ? "bg-surface font-medium shadow-sm" : "text-gris"}`}>{l}</button>
      ))}
    </div>
  );
}
