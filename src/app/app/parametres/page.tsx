import Link from "next/link";
import { getWorkspace } from "@/lib/workspace";
import { Card, Notice, PageHeader, formatDate } from "@/components/app/ui";
import { AccountForm } from "../compte/AccountForm";
import { canEdit, readSettings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured } from "@/lib/calls/email";
import { routingNumber } from "@/lib/phone/routing";
import { PLANS, formatFcfa, isPlan } from "@/lib/billing/plans";
import { isActive, type Subscription } from "@/lib/billing/subscription";
import {
  AgentHoursForm, DeleteAccountForm, EmailForm, NotificationsForm, PasswordForm, PrivacyForm, ProfileForm, TeamPanel, ThemeChoice, TransfersForm,
} from "./Forms";

const TABS = [
  ["entreprise", "Entreprise"],
  ["horaires", "Horaires de l'agent"],
  ["transferts", "Transferts"],
  ["notifications", "Notifications"],
  ["equipe", "Équipe"],
  ["facturation", "Facturation"],
  ["confidentialite", "Confidentialité"],
  ["compte", "Compte"],
] as const;
type Tab = (typeof TABS)[number][0];

const PAY_STATUS: Record<string, string> = { pending: "En attente", completed: "Payé", failed: "Échoué" };
const OPERATOR: Record<string, string> = { MTN_MOMO_COG: "MTN Mobile Money", AIRTEL_COG: "Airtel Money" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = (TABS.find(([k]) => k === sp.onglet)?.[0] ?? "entreprise");
  const ws = await getWorkspace();
  const { business, role } = ws;
  const readOnly = !canEdit(role);
  const settings = readSettings(business.settings);
  const migrated = business.settings !== undefined;

  return (
    <div>
      <PageHeader title="Paramètres" subtitle={business.name} />
      <nav className="-mx-1 mb-6 flex gap-1 overflow-x-auto pb-1" aria-label="Sections des paramètres">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/app/parametres?onglet=${k}`} aria-current={tab === k ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${tab === k ? "bg-brand text-sur-brand" : "bg-surface text-gris hover:text-noir"}`}>
            {l}
          </Link>
        ))}
      </nav>
      {readOnly && <div className="mb-4"><Notice>Vous êtes en lecture seule : vous voyez les paramètres sans pouvoir les modifier.</Notice></div>}
      {!migrated && ["horaires", "notifications", "confidentialite", "equipe"].includes(tab) && (
        <div className="mb-4"><Notice tone="error">Ces réglages seront enregistrables une fois la mise à jour de la base de données (0008) appliquée.</Notice></div>
      )}
      <div className="max-w-3xl">{await Section({ tab, ws, settings, readOnly })}</div>
    </div>
  );
}

async function Section({ tab, ws, settings, readOnly }: { tab: Tab; ws: Awaited<ReturnType<typeof getWorkspace>>; settings: ReturnType<typeof readSettings>; readOnly: boolean }) {
  const { supabase, business, agent, user, role } = ws;

  if (tab === "entreprise") {
    const init: Record<string, string> = {
      name: business.name, description: business.description ?? "", address: business.address ?? "", phone: business.phone ?? "", city: business.city ?? "",
      email: business.email ?? "", website_url: business.website_url ?? "", hours: business.hours ?? "", closed_days: business.closed_days ?? "",
    };
    return (
      <Card>
        <h2 className="mb-1 text-lg font-medium">Votre entreprise</h2>
        <p className="mb-4 text-sm text-gris">L&apos;agent se sert de ces informations pour répondre. Ce qui est vide, il ne l&apos;invente pas.</p>
        <AccountForm init={init} withProfile={false} />
      </Card>
    );
  }

  if (tab === "horaires") {
    const n = routingNumber()?.replace("+242", "");
    const connected = agent?.phone_status === "connected" || agent?.phone_status === "configuring";
    const codes = n && connected ? { always: `**21*${n}#`, cancel: "##21#", unanswered: `**004*${n}#`, cancelConditional: "##004#" } : null;
    return (
      <Card>
        <h2 className="mb-1 text-lg font-medium">Quand votre agent répond-il ?</h2>
        <p className="mb-4 text-sm text-gris">Votre agent répond aux appels que votre numéro lui renvoie. Choisissez lesquels.</p>
        <AgentHoursForm h={settings.agentHours} codes={codes} hours={business.hours ?? ""} readOnly={readOnly} />
      </Card>
    );
  }

  if (tab === "transferts") {
    const rules = (agent?.transfer_rules ?? []).map((r) => ({ label: r.label ?? "", phone: r.phone ?? "", when: r.when ?? "", hours: r.hours ?? "" }));
    return (
      <Card>
        <h2 className="mb-1 text-lg font-medium">Transferts d&apos;appel</h2>
        <p className="mb-4 text-sm text-gris">Les personnes vers qui l&apos;agent peut transférer un appel, et dans quels cas.</p>
        {agent ? <TransfersForm initial={rules} readOnly={readOnly} /> : <p className="text-sm text-gris">Créez d&apos;abord votre agent.</p>}
      </Card>
    );
  }

  if (tab === "notifications") {
    return (
      <Card>
        <h2 className="mb-1 text-lg font-medium">Notifications</h2>
        <p className="mb-4 text-sm text-gris">Envoyées à {business.email ?? "l'e-mail de l'entreprise (à renseigner dans l'onglet Entreprise)"}.</p>
        {!emailConfigured() && <div className="mb-4"><Notice>L&apos;envoi d&apos;e-mails n&apos;est pas encore activé sur Vocaly : vos choix sont enregistrés et s&apos;appliqueront dès son activation.</Notice></div>}
        <NotificationsForm n={settings.notifications} readOnly={readOnly} />
      </Card>
    );
  }

  if (tab === "equipe") {
    const db = createAdminClient();
    const { data: rows } = await db.from("business_members").select("user_id, role, created_at").eq("business_id", business.id).order("created_at");
    const { data: profiles } = await db.from("profiles").select("id, full_name").in("id", (rows ?? []).map((r) => r.user_id));
    const members = await Promise.all((rows ?? []).map(async (r) => {
      const { data } = await db.auth.admin.getUserById(r.user_id);
      return { user_id: r.user_id, role: r.role, email: data.user?.email ?? "", name: profiles?.find((p) => p.id === r.user_id)?.full_name ?? null, me: r.user_id === user.id };
    }));
    const { data: invites } = await db.from("team_invites").select("id, email, role, expires_at").eq("business_id", business.id).is("accepted_at", null).gt("expires_at", new Date().toISOString());
    return (
      <Card>
        <h2 className="mb-1 text-lg font-medium">Équipe</h2>
        <p className="mb-4 text-sm text-gris">Donnez accès à votre secrétaire, votre gérant ou un associé.</p>
        <TeamPanel members={members} invites={invites ?? []} isOwner={role === "owner"} />
      </Card>
    );
  }

  if (tab === "facturation") {
    const { data: subRow } = await supabase.from("subscriptions").select("*").eq("business_id", business.id).maybeSingle();
    const sub = (subRow ?? null) as Subscription | null;
    const { data: payments } = await supabase.from("payments").select("id, kind, plan, period, amount, minutes, operator, phone, provider, status, created_at")
      .eq("business_id", business.id).order("created_at", { ascending: false }).limit(20);
    const active = isActive(sub);
    const included = sub?.minutes_included ?? 0;
    const used = Math.ceil((sub?.seconds_used ?? 0) / 60);
    const pct = included ? Math.min(100, Math.round((used / included) * 100)) : 0;
    const lastMomo = payments?.find((p) => p.status === "completed" && p.operator);
    return (
      <div className="space-y-6">
        <Card>
          <h2 className="text-lg font-medium">Forfait</h2>
          {active && sub ? (
            <>
              <p className="mt-2 text-2xl">{isPlan(sub.plan) ? PLANS[sub.plan as keyof typeof PLANS].name : sub.plan} <span className="text-base text-gris">· {sub.period === "yearly" ? "annuel" : "mensuel"}</span></p>
              <p className="mt-1 text-sm text-gris">Payé jusqu&apos;au {formatDate(sub.paid_until!)}. Le renouvellement n&apos;est pas automatique.</p>
              <div className="mt-4">
                <div className="flex justify-between text-sm"><span>Minutes utilisées ce mois-ci</span><span className="tabular-nums">{used} / {included}{sub.extra_seconds ? ` (+${Math.floor(sub.extra_seconds / 60)} en recharge)` : ""}</span></div>
                <div className="mt-2 h-2 rounded-full bg-ligne"><div className="h-2 rounded-full bg-brand" style={{ width: `${pct}%` }} /></div>
              </div>
            </>
          ) : <p className="mt-2 text-sm text-gris">Aucun forfait actif. Vous pouvez tester votre agent gratuitement ; un forfait est nécessaire pour relier votre numéro.</p>}
          <Link href="/app/abonnement" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-sur-brand">{active ? "Changer de forfait ou recharger" : "Choisir un forfait"}</Link>
        </Card>
        <Card>
          <h2 className="text-lg font-medium">Moyen de paiement</h2>
          <p className="mt-2 text-sm text-gris">
            {lastMomo ? <>Dernier paiement : {OPERATOR[lastMomo.operator] ?? lastMomo.operator}{lastMomo.phone ? ` (${lastMomo.phone})` : ""}. </> : null}
            Vous choisissez Mobile Money (MTN, Airtel) ou carte bancaire à chaque paiement : aucun moyen de paiement n&apos;est enregistré chez Vocaly.
          </p>
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-medium">Paiements et reçus</h2>
          {payments?.length ? (
            <ul className="divide-y divide-ligne text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>{formatDate(p.created_at)} · {p.kind === "topup" ? `Recharge ${p.minutes} min` : isPlan(p.plan) ? PLANS[p.plan as keyof typeof PLANS].name : p.plan}</span>
                  <span className="flex items-center gap-3">
                    <span className="tabular-nums">{formatFcfa(p.amount)}</span>
                    <span className={p.status === "completed" ? "text-traite" : "text-gris"}>{PAY_STATUS[p.status] ?? p.status}</span>
                    {p.status === "completed" && <Link href={`/app/parametres/recu/${p.id}`} className="underline">Reçu</Link>}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-gris">Aucun paiement pour le moment.</p>}
        </Card>
      </div>
    );
  }

  if (tab === "confidentialite") {
    return (
      <div className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-medium">Conservation des données</h2>
          <PrivacyForm days={settings.privacy.retentionDays} readOnly={readOnly} />
        </Card>
        <Card>
          <h2 className="text-lg font-medium">Exporter mes données</h2>
          <p className="mt-1 text-sm text-gris">Un fichier avec votre entreprise, votre agent, ses connaissances, vos appels et vos paiements.</p>
          <a href="/app/parametres/export" className="mt-4 inline-block rounded-full border border-ligne px-5 py-2.5 text-sm font-medium hover:bg-perle">Télécharger (JSON)</a>
        </Card>
        <Card>
          <h2 className="text-lg font-medium">{role === "owner" ? "Supprimer le compte" : "Quitter l'entreprise"}</h2>
          <p className="mb-4 mt-1 text-sm text-gris">Voir aussi notre <Link href="/confidentialite" className="underline">politique de confidentialité</Link>.</p>
          <DeleteAccountForm businessName={business.name} isOwner={role === "owner"} />
        </Card>
      </div>
    );
  }

  // Compte
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  return (
    <div className="space-y-6">
      <Card><h2 className="mb-4 text-lg font-medium">Profil</h2><ProfileForm name={profile?.full_name ?? ""} /></Card>
      <Card><h2 className="mb-4 text-lg font-medium">Connexion</h2><div className="space-y-6"><EmailForm email={user.email ?? ""} /><hr className="border-ligne" /><PasswordForm /></div></Card>
      <Card>
        <h2 className="mb-4 text-lg font-medium">Affichage</h2>
        <p className="mb-2 text-sm font-semibold">Thème</p>
        <ThemeChoice />
        <p className="mb-2 mt-5 text-sm font-semibold">Langue</p>
        <select className="input" defaultValue="fr" disabled><option value="fr">Français</option></select>
        <p className="mt-1 text-xs text-gris">L&apos;espace client et l&apos;agent fonctionnent en français.</p>
      </Card>
      <Card>
        <form action="/auth/deconnexion" method="post"><button className="text-sm font-semibold underline">Se déconnecter</button></form>
      </Card>
    </div>
  );
}
