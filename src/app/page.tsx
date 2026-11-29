import Link from "next/link";
import { BUSINESS_PLUS_FOR_WHO, EARLY_BIRD, PLANS, TOPUP, earlyBirdClosed, formatFcfa, planPrice } from "@/lib/billing/plans";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { LandingThemeButton } from "@/components/LandingThemeButton";
import { CallDemo } from "@/components/CallDemo";
import { HeroStart } from "@/components/HeroStart";
import { LandingTracker } from "@/components/LandingTracker";
import { LandingSounds } from "@/components/LandingSounds";
import { LossCalculator } from "@/components/LossCalculator";
import { PricingTable } from "@/components/PricingTable";
import { StepsStory } from "@/components/StepsStory";
import { Reveal } from "@/components/Reveal";
import { LandingFloat } from "@/components/LandingFloat";
import { OfferDeadline } from "@/components/OfferDeadline";
import { earlyBirdFor } from "@/lib/billing/subscription";
import "./landing.css";

// Site vitrine (page d'accueil), direction A « le téléphone au centre » choisie par Thierry le 29/11/2026.
// Règle Leo Grindarss : un titre qui dit le bénéfice, un seul bouton (vers l'inscription) et le produit au centre du hero.
export const metadata: Metadata = {
  title: "Vocaly — votre agent téléphonique IA",
  description:
    "Un agent téléphonique IA qui décroche à votre place, 24 h/24, en français. Il répond avec vos prix et vos horaires, note les demandes de rendez-vous et vous envoie le résumé de chaque appel.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Vocaly — plus aucun appel client perdu",
    description: "Un agent téléphonique IA qui décroche à votre place, 24 h/24, en français. Paiement Mobile Money ou carte. Satisfait ou remboursé 14 jours.",
    url: "/",
  },
};

// Places avant-première relues toutes les 5 minutes (vraie valeur en base, jamais inventée).
export const revalidate = 300;

async function seatsLeft() {
  try {
    return (await earlyBirdFor(null)).left;
  } catch {
    return null;
  }
}


// Valeur de la configuration faite par l'équipe (prix qu'elle aura hors Offre Fondateur), à valider par Thierry.
const FOUNDER = { setupValue: 50_000 };
const founderSaving = PLANS.essentiel.monthly * 12 - planPrice("essentiel", "monthly", true) * 12;

export default async function Home() {
  const left = await seatsLeft();
  const closed = earlyBirdClosed();
  const seatsText = left == null ? "places limitées" : left > 0 ? `${left} place${left > 1 ? "s" : ""} sur ${EARLY_BIRD.slots} restante${left > 1 ? "s" : ""}` : "complète";
  return (
    <div className="lp" id="top">
<LandingTracker />
<LandingSounds />
<LandingFloat />
<Reveal />
<header className="top">
  <div className="wrap">
    <a href="#top" aria-label="Vocaly, accueil"><Logo className="logo" /></a>
    <nav aria-label="Navigation principale">
      <a href="#comment">Comment ça marche</a>
      <a href="#demo">Démo</a>
      <a href="#tarifs">Tarifs</a>
      <a href="#faq">Questions</a>
    </nav>
    <div className="top-actions">
      <LandingThemeButton />
      <Link className="login" href="/connexion"><span className="long">Se connecter</span><span className="short">Connexion</span></Link>
      <Link className="btn btn-primary" href="/onboarding"><span className="long">Créer mon agent</span><span className="short">Commencer</span></Link>
    </div>
  </div>
</header>

<main>
  {/* HERO : titre centré, un seul bouton, et le produit au centre (un appel qui se déroule dans le téléphone) */}
  <section className="hero">
    <div className="wrap hero-copy">
      <span className="badge"><span className="dot"></span>{closed || left === 0 ? "Offre Fondateur terminée" : <>Offre Fondateur jusqu’au {EARLY_BIRD.untilLabel.replace(" à minuit", "")} · <span className="seats-left">{seatsText}</span></>}</span>
      <h1>Votre téléphone sonne. <span className="soft">Quelqu’un décroche, toujours.</span></h1>
      <p className="lead">Vocaly vous donne un agent téléphonique IA qui décroche à votre place, 24 h/24, en français. Il répond avec vos prix et vos horaires, note les demandes de rendez-vous et vous envoie le résumé de chaque appel.</p>
      <HeroStart />
      <p className="hero-note"><span>Prêt en 5 minutes</span><span>Essai gratuit avant de payer</span><span>Satisfait ou remboursé 14 jours</span></p>
    </div>

    <div className="stage">
      <div className="halo" aria-hidden="true"></div>
      <div className="ring r1" aria-hidden="true"></div>
      <div className="ring r2" aria-hidden="true"></div>
      <div className="float f1" aria-hidden="true"><span className="eyebrow">21:07</span><b>Appel entrant</b><span>Cabinet fermé, personne à l’accueil</span></div>
      <div className="float f2" aria-hidden="true"><span className="status">Appel traité</span><b>Résumé envoyé à 21:09</b><span>Rendez-vous demandé pour demain</span></div>
      <div className="float f3" aria-hidden="true"><b>Plusieurs appels en même temps</b><span>Plus jamais de ligne occupée</span></div>
      <div className="phone-frame">
        <article className="call phone-screen" aria-label="Exemple d’appel traité par un agent Vocaly">
          <div className="notch" aria-hidden="true"></div>
          <div className="call-head">
            <div className="avatar" aria-hidden="true">V</div>
            <div className="who">
              <div className="name">Voxa · Clinique Les Palmiers</div>
              <div className="meta">Appel entrant · 21:07 · +242 06 ••• •• 41</div>
            </div>
            <div className="live" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          </div>
          <CallDemo />
          <div className="summary">
            <div className="summary-top">
              <span className="status">Appel traité</span>
              <span className="when">Résumé envoyé à 21:09</span>
            </div>
            <p><strong>Demande de rendez-vous :</strong> Jean Okemba, pédiatrie, demain matin. À rappeler au 06 512 34 56 pour confirmer l’heure.</p>
          </div>
        </article>
      </div>
    </div>
    <p className="example wrap">Exemple d’appel. Voxa est notre agent de démonstration : vous donnez le prénom de votre choix au vôtre.</p>
  </section>

  {/* PARTENAIRE : MTI Congo (demande de Thierry du 29/11/2026) */}
  <section className="partner-band" aria-label="Partenaire">
    <div className="wrap partner">
      <span className="partner-label">En partenariat avec</span>
      <span className="partner-logo"><img src="/partners/mti-congo.png" alt="MTI Congo" width={640} height={390} loading="lazy" /></span>
      <span className="partner-text"><b>MTI Congo</b>, intégrateur de solutions informatiques pour les entreprises depuis 1993, à Brazzaville, Pointe-Noire et Kinshasa.</span>
    </div>
  </section>

  {/* PROBLÈME */}
  <section className="pain">
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Le vrai coût d’un appel manqué</span>
        <h2 className="h2">Un client qui tombe sur votre répondeur appelle quelqu’un d’autre.</h2>
      </div>
      <div className="pain-grid" data-reveal>
        <div className="pain-item">
          <span className="time">10:15</span>
          <h3>Vous êtes occupé</h3>
          <p>En rendez-vous, en caisse, au volant. Le téléphone sonne, vous ne pouvez pas décrocher.</p>
        </div>
        <div className="pain-item">
          <span className="time">21:07</span>
          <h3>Vous êtes fermé</h3>
          <p>Vos clients appellent quand ils ont le temps, souvent le soir et le week-end.</p>
        </div>
        <div className="pain-item">
          <span className="time">×3</span>
          <h3>Tout le monde appelle en même temps</h3>
          <p>Une ligne occupée, c’est un appel perdu. Votre agent répond à plusieurs appels à la fois.</p>
        </div>
      </div>
    </div>
  </section>

  {/* CALCULATEUR */}
  <section id="calcul">
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Faites le calcul</span>
        <h2 className="h2">Combien vous coûtent vos appels manqués ?</h2>
        <p className="lead">Entrez vos propres chiffres. Rien n’est enregistré.</p>
      </div>
      <LossCalculator planMonthly={PLANS.essentiel.monthly} />
    </div>
  </section>

  {/* COMMENT ÇA MARCHE : étapes qui s'allument au défilement, écran collant à droite */}
  <section id="comment">
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Comment ça marche</span>
        <h2 className="h2">Trois minutes pour le créer. Il travaille pour vous toute l’année.</h2>
      </div>
      <StepsStory />
      <div className="trades-inline" data-reveal>
        <span className="eyebrow">Pour toutes les entreprises dont le téléphone sonne</span>
        <div className="trades">
          <span className="trade">Cliniques et cabinets</span><span className="trade">Écoles privées</span><span className="trade">Hôtels et résidences</span>
          <span className="trade">Commerces et boutiques</span><span className="trade">Agences immobilières</span><span className="trade">Restaurants</span><span className="trade">Artisans et services</span>
        </div>
      </div>
    </div>
  </section>

  {/* DÉMO VIDÉO */}
  <section className="demo" id="demo">
    <div className="wrap">
      <div>
        <span className="eyebrow">Démo · 1 min 10</span>
        <h2 className="h2" style={{marginTop: "16px"}}>Voyez Voxa décrocher à la place d’un chef d’entreprise.</h2>
        <ul>
          <li><b>0:00</b><span>Un client appelle, personne ne décroche.</span></li>
          <li><b>0:20</b><span>Vous configurez votre agent en quelques questions.</span></li>
          <li><b>0:30</b><span>Voxa répond avec vos horaires, vos prix, vos services.</span></li>
          <li><b>0:40</b><span>Le résumé de l’appel arrive : qui, pourquoi, quoi faire.</span></li>
        </ul>
        <div className="hero-ctas">
          <Link className="btn btn-primary" href="/onboarding">Créer mon agent</Link>
        </div>
      </div>
      <video src="/vocaly-presentation.mp4" poster="/video-poster.jpg" controls playsInline preload="none" aria-label="Vidéo de présentation de Vocaly"></video>
    </div>
  </section>

  {/* TARIFS : tableau comparatif, prix lisibles, offre recommandée, mensuel/annuel, boutons clairs, réassurance */}
  <section id="tarifs">
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Tarifs</span>
        <h2 className="h2">Des tarifs simples, en francs CFA.</h2>
        <p className="lead">Essayez votre agent gratuitement, puis choisissez le forfait qui suit votre nombre d’appels.</p>
      </div>
      <PricingTable
        seatsText={!closed && left != null && left > 0 ? seatsText : null}
        plans={[
          ...(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((id) => {
            const early = PLANS[id].earlyBird && !closed && left != null && left > 0;
            return {
              id,
              name: PLANS[id].name,
              forWho: PLANS[id].forWho,
              minutes: PLANS[id].minutes,
              monthly: PLANS[id].monthly,
              yearly: PLANS[id].yearly,
              earlyMonthly: early ? planPrice(id, "monthly", true) : null,
              earlyYearly: early ? planPrice(id, "yearly", true) : null,
              cta: id === "starter" ? "Créer mon agent" : "Essayer gratuitement",
              href: "/onboarding",
              featured: id === "essentiel",
            };
          }),
          { id: "business" as const, name: "Business+", forWho: BUSINESS_PLUS_FOR_WHO, minutes: null, monthly: null, yearly: null, earlyMonthly: null, earlyYearly: null, cta: "Parler à l’équipe", href: "https://wa.me/242057949393?text=Bonjour%2C%20je%20souhaite%20un%20devis%20Vocaly%20Business%2B", external: true },
        ]}
        rows={[
          { label: "Minutes d’appels par mois", values: [`${PLANS.starter.minutes}`, `${PLANS.essentiel.minutes}`, `${PLANS.pro.minutes}`, "Sur mesure"] },
          { label: "Agent sur votre numéro actuel", values: [true, true, true, true] },
          { label: "Répond 24 h/24, en français", values: [true, true, true, true] },
          { label: "Résumé de chaque appel (e-mail et Rapports)", values: [true, true, true, true] },
          { label: "Prise de demandes de rendez-vous", values: [true, true, true, true] },
          { label: "Transfert vers un humain", values: [false, true, true, true] },
          { label: "Support prioritaire sur WhatsApp", values: [false, false, true, true] },
          { label: "Plusieurs numéros et plusieurs agents", values: [false, false, false, true] },
          { label: `Offre Fondateur : −${EARLY_BIRD.discount * 100} % la 1re année`, values: [false, true, true, false] },
        ]}
      />
      <p className="plan-note">Annuel : 10 mois payés pour 12. Remboursement du premier paiement d’abonnement sur simple message WhatsApp dans les 14 jours (<a href="/cgu">conditions</a>). Minutes en plus : {formatFcfa(TOPUP.amount)} les {TOPUP.minutes} minutes, sans date d’expiration. Les minutes du forfait se renouvellent chaque mois.</p>
    </div>
  </section>

  {/* OFFRE FONDATEUR (Hormozi) : une offre nommée, la valeur empilée en FCFA, une garantie, une vraie limite (places et date) */}
  <section id="offre">
    <div className="wrap">
      <div className="offer-card founder" data-reveal>
        <div>
          <span className="eyebrow">Offre Fondateur · {EARLY_BIRD.slots} entreprises seulement</span>
          <h2 className="h2">On configure votre agent pour vous, et vous payez 20 % de moins pendant un an.</h2>
          <p className="lead">Vous n’avez rien à installer ni à paramétrer : envoyez-nous vos prix et vos horaires sur WhatsApp, votre agent est prêt en 24 h.</p>
          {closed ? <span className="deadline">L’Offre Fondateur est terminée</span> : <OfferDeadline until={EARLY_BIRD.until} label={EARLY_BIRD.untilLabel} />}
        </div>
        <div>
          <ul className="stack">
            <li><span>Configuration complète de votre agent par notre équipe, en 24 h</span><b>{formatFcfa(FOUNDER.setupValue)}</b></li>
            <li><span>−{EARLY_BIRD.discount * 100} % pendant 12 mois sur Essentiel</span><b>{formatFcfa(founderSaving)}</b></li>
            <li><span>Ligne WhatsApp directe avec l’équipe fondatrice</span><b>Inclus</b></li>
            <li><span>Satisfait ou remboursé 14 jours</span><b>Inclus</b></li>
          </ul>
          <p className="stack-total"><span>Valeur totale</span><s>{formatFcfa(FOUNDER.setupValue + founderSaving)}</s></p>
          <p className="stack-price">Vous payez <b>{formatFcfa(planPrice("essentiel", "monthly", true))}</b> par mois (Essentiel), configuration offerte.</p>
          {!closed && left != null && <p className="seats-left" style={{margin: "0 0 14px"}}>{left > 0 ? `Il reste ${left} place${left > 1 ? "s" : ""} sur ${EARLY_BIRD.slots}.` : "Toutes les places sont prises."}</p>}
          <a className="btn btn-primary" href={`https://wa.me/242057949393?text=${encodeURIComponent("Bonjour, je veux l’Offre Fondateur Vocaly : configurez mon agent pour moi.")}`} target="_blank" rel="noopener">Faire configurer mon agent</a>
          <p className="seats">Ou <Link href="/onboarding">créez-le vous-même en 5 minutes</Link>.</p>
        </div>
      </div>
    </div>
  </section>

  {/* FAQ */}
  <section id="faq" style={{paddingTop: "0"}}>
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Questions fréquentes</span>
        <h2 className="h2">Ce qu’on nous demande le plus.</h2>
      </div>
      <div className="faq">
        <details>
          <summary>Mes clients vont-ils comprendre l’agent ?</summary>
          <p>Oui. Il parle un français naturel, avec une voix posée, et il s’adapte à la façon dont vos clients posent leurs questions.</p>
        </details>
        <details>
          <summary>Que se passe-t-il s’il ne connaît pas la réponse ?</summary>
          <p>Il le dit simplement et prend un message avec le nom et le numéro de la personne. Vous le retrouvez dans le résumé de l’appel. Il n’invente jamais un prix, un horaire ou un service.</p>
        </details>
        <details>
          <summary>Je n’ai pas de site web, est-ce que ça marche ?</summary>
          <p>Oui. Envoyez vos documents ou des photos de votre liste de prix, de votre menu ou de votre catalogue : votre agent apprend à partir de ça.</p>
        </details>
        <details>
          <summary>Et si ça ne me convient pas ?</summary>
          <p>Vous êtes remboursé. Écrivez-nous sur WhatsApp dans les 14 jours qui suivent votre premier paiement d’abonnement : nous vous remboursons ce paiement en totalité, sans avoir à vous justifier.</p>
        </details>
        <details>
          <summary>Suis-je engagé ? Comment arrêter ?</summary>
          <p>Aucun engagement. Les offres sont prépayées et ne se renouvellent pas toutes seules : pour arrêter, il suffit de ne pas renouveler. Vous recevez un rappel avant la fin de chaque période.</p>
        </details>
      </div>
    </div>
  </section>

  {/* CTA FINAL */}
  <section className="final">
    <div className="wrap">
      <div className="final-card" data-reveal>
        <span className="eyebrow">Ce soir, quelqu’un va vous appeler</span>
        <h2>Faites en sorte que quelqu’un décroche.</h2>
        <div className="final-ctas">
          <Link className="btn btn-primary btn-invert" href="/onboarding">Créer mon agent en 5 minutes</Link>
          <a className="btn btn-line" href="https://wa.me/242057949393" target="_blank" rel="noopener">WhatsApp <span className="phone">+242 05 794 93 93</span></a>
        </div>
      </div>
    </div>
  </section>
</main>

<footer>
  <div className="wrap">
    <Logo className="logo" />
    <span>Votre agent téléphonique IA · En partenariat avec MTI Congo</span>
    <span className="right"><a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité</a> · <a href="/cgu">CGU</a> · © 2026 Vocaly · Brazzaville, Congo</span>
  </div>
</footer>
    </div>
  );
}
