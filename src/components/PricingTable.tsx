"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";

// Tarifs, six règles : les fonctionnalités dans un tableau comparatif, des prix lisibles,
// une offre mise en avant, un choix mensuel/annuel qui montre l'économie, des boutons qui disent
// ce qui se passe au clic, et la réassurance juste sous les offres (aucun chiffre inventé).

export type PricingPlan = {
  id: "starter" | "essentiel" | "pro" | "business";
  name: string;
  forWho: string;
  minutes: number | null; // null = sur devis
  monthly: number | null;
  yearly: number | null;
  earlyMonthly: number | null; // prix avant-première, seulement s'il reste des places et que l'offre y a droit
  earlyYearly: number | null;
  cta: string;
  href: string;
  external?: boolean;
  featured?: boolean;
  current?: boolean; // offre actuelle du client (espace client)
};

export type CompareRow = { label: string; values: (boolean | string)[] };

const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/ | /g, " ");

const CHECK = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>;

// Bouton de paiement (espace client) : envoie le forfait et la période, le serveur redirige vers la page de paiement.
function PayButton({ className, label }: { className: string; label: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending}>{pending ? "Redirection vers le paiement…" : label}</button>;
}

// payAction : dans l'espace client, chaque bouton de forfait mène au paiement au lieu de l'inscription.
export function PricingTable({ plans, rows, seatsText, payAction, initialYearly = true, trialNote = true }: {
  plans: PricingPlan[]; rows: CompareRow[]; seatsText: string | null;
  payAction?: (form: FormData) => Promise<void>; initialYearly?: boolean; trialNote?: boolean;
}) {
  const [yearly, setYearly] = useState(initialYearly);

  return (
    <div className="pricing">
      <div className="period" role="group" aria-label="Période de paiement">
        <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Mensuel</button>
        <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>
          Annuel <span className="period-save">2 mois offerts</span>
        </button>
      </div>

      <div className="price-cards">
        {plans.map((p) => {
          const perMonth = p.monthly == null ? null : yearly ? p.yearly! / 12 : p.monthly;
          const saving = p.monthly != null && p.yearly != null ? p.monthly * 12 - p.yearly : 0;
          const early = yearly ? (p.earlyYearly != null ? p.earlyYearly / 12 : null) : p.earlyMonthly;
          return (
            <article key={p.id} className={`price-card${p.featured ? " featured" : ""}`}>
              {p.current ? <span className="price-flag current">Votre offre</span> : p.featured && <span className="price-flag">Recommandé</span>}
              <h3 className="price-name">{p.name}</h3>
              <p className="price-for">{p.forWho}</p>
              {perMonth != null ? (
                <>
                  <p className="price-amount" aria-live="polite">
                    {yearly && <s aria-label={`au lieu de ${fcfa(p.monthly!)} FCFA`}>{fcfa(p.monthly!)}</s>}
                    <b>{fcfa(perMonth)}</b>
                    <span>FCFA / mois</span>
                  </p>
                  <p className="price-sub">
                    {yearly ? <>Payé {fcfa(p.yearly!)} FCFA par an · <strong>{fcfa(saving)} FCFA économisés</strong></> : "Payé chaque mois, sans engagement"}
                  </p>
                  {early != null && (
                    <p className="price-early">Offre Fondateur : {fcfa(early)} FCFA / mois la 1<sup>re</sup> année{seatsText ? ` · ${seatsText}` : ""}</p>
                  )}
                </>
              ) : (
                <>
                  <p className="price-amount"><b>Sur devis</b></p>
                  <p className="price-sub">Minutes, numéros et agents adaptés à votre volume</p>
                </>
              )}
              <p className="price-minutes">{p.minutes != null ? <><b>{p.minutes} minutes</b> par mois, environ {Math.round(p.minutes / 2)} appels</> : <b>Plusieurs lignes, gros volumes</b>}</p>
              {payAction && !p.external ? (
                <form action={payAction}>
                  <input type="hidden" name="plan" value={p.id} />
                  <input type="hidden" name="period" value={yearly ? "yearly" : "monthly"} />
                  <PayButton className={`btn ${p.featured ? "btn-primary" : "btn-ghost"}`} label={p.cta} />
                </form>
              ) : p.external ? (
                <a className={`btn ${p.featured ? "btn-primary" : "btn-ghost"}`} href={p.href} target="_blank" rel="noopener">{p.cta}</a>
              ) : (
                <Link className={`btn ${p.featured ? "btn-primary" : "btn-ghost"}`} href={p.href}>{p.cta}</Link>
              )}
            </article>
          );
        })}
      </div>

      <ul className="reassure" aria-label="Garanties">
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>Paiement sécurisé : MTN Mobile Money, Airtel Money ou carte</li>
        <li>{CHECK}Sans engagement</li>
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>Satisfait ou remboursé 14 jours</li>
        <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>{trialNote ? "Essai gratuit avant de payer" : "Activation dès le paiement reçu"}</li>
      </ul>

      <div className="pay-logos" aria-label="Moyens de paiement acceptés">
        <span>Payez avec</span>
        <img src="/paiement/mtn-momo.svg" alt="MTN Mobile Money" width={168} height={56} />
        <img src="/paiement/airtel-money.svg" alt="Airtel Money" width={168} height={56} />
        <span className="card">ou carte bancaire</span>
      </div>

      <div className="compare">
        <table>
          <caption>Comparer les forfaits</caption>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Fonctionnalité</span></th>
              {plans.map((p) => <th key={p.id} scope="col" className={p.featured ? "featured" : undefined}>{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                {r.values.map((v, i) => (
                  <td key={i} className={plans[i]?.featured ? "featured" : undefined}>
                    {v === true ? <span className="yes" aria-label="Inclus">{CHECK}</span> : v === false ? <span className="no" aria-label="Non inclus">–</span> : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
