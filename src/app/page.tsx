import Link from "next/link";
import { BUSINESS_PLUS_FOR_WHO, EARLY_BIRD, PLANS, TOPUP, formatFcfa, planPrice } from "@/lib/billing/plans";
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


export default async function Home() {
  const left = await seatsLeft();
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
      <span className="badge"><span className="dot"></span>{left === 0 ? "Avant-première complète" : <>Avant-première · <span className="seats-left">{seatsText}</span></>}</span>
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
            <p><strong>Demande de rendez-vous :</strong> Grâce Okemba, pédiatrie, demain matin. À rappeler au 06 512 34 56 pour confirmer l’heure.</p>
          </div>
        </article>
      </div>
    </div>
    <p className="example wrap">Exemple d’appel. Voxa est notre agent de démonstration : vous donnez le prénom de votre choix au vôtre.</p>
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
    </div>
  </section>

  {/* FONCTIONNALITÉS */}
  <section id="fonctions" style={{paddingTop: "0"}}>
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Ce que fait votre agent</span>
        <h2 className="h2">Un standardiste qui ne dort jamais.</h2>
      </div>
      <div className="features" data-reveal>
        <div className="feature">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          <h3>Il décroche jour et nuit</h3>
          <p>Week-ends et jours fériés compris. Aucun appel ne sonne dans le vide.</p>
        </div>
        <div className="feature">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>
          <h3>Il répond avec vos informations</h3>
          <p>Prix, horaires, adresse, services. S’il ne sait pas, il le dit et prend un message. Il n’invente jamais.</p>
        </div>
        <div className="feature">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/></svg>
          <h3>Il note les demandes de rendez-vous</h3>
          <p>Nom, numéro, date souhaitée : tout est noté. Vous confirmez, il ne promet jamais un créneau à votre place.</p>
        </div>
        <div className="feature">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6 8.5-6"/></svg>
          <h3>Il vous résume chaque appel</h3>
          <p>Qui a appelé, pourquoi, ce qui a été décidé. Le résumé arrive par e-mail juste après l’appel.</p>
        </div>
        <div className="feature">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
          <h3>Il porte le nom que vous choisissez</h3>
          <p>Choisissez son prénom et sa voix parmi six voix naturelles, chaleureuses ou plus formelles.</p>
        </div>
        <div className="feature">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v5h5"/><path d="M17 3h4v4"/></svg>
          <h3>Il apprend en continu</h3>
          <p>Une question revient souvent ? Ajoutez la réponse en une ligne, publiez, il la connaît à l’appel suivant.</p>
        </div>
      </div>
    </div>
  </section>

  {/* MÉTIERS */}
  <section className="trades-band">
    <div className="wrap">
      <div className="section-head center" data-reveal>
        <span className="eyebrow">Pour qui</span>
        <h2 className="h2">Pour toutes les entreprises dont le téléphone sonne.</h2>
      </div>
      <div className="trades">
        <div className="trade">Cliniques et cabinets<span>Rendez-vous, urgences, spécialistes</span></div>
        <div className="trade">Écoles privées<span>Inscriptions, frais, horaires</span></div>
        <div className="trade">Hôtels et résidences<span>Disponibilités, tarifs, transferts</span></div>
        <div className="trade">Commerces et boutiques<span>Stock, prix, livraison</span></div>
        <div className="trade">Agences immobilières<span>Biens disponibles, visites</span></div>
        <div className="trade">Restaurants<span>Réservations, menu, livraison</span></div>
        <div className="trade">Artisans et services<span>Devis, interventions</span></div>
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
        seatsText={left != null && left > 0 ? seatsText : null}
        plans={[
          ...(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((id) => {
            const early = PLANS[id].earlyBird && left != null && left > 0;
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
          { label: `Avant-première : −${EARLY_BIRD.discount * 100} % la 1re année`, values: [false, true, true, false] },
        ]}
      />
      <p className="plan-note">Annuel : 10 mois payés pour 12. Remboursement du premier paiement d’abonnement sur simple message WhatsApp dans les 14 jours (<a href="/cgu">conditions</a>). Minutes en plus : {formatFcfa(TOPUP.amount)} les {TOPUP.minutes} minutes, sans date d’expiration. Les minutes du forfait se renouvellent chaque mois.</p>
    </div>
  </section>

  {/* OFFRE AVANT-PREMIÈRE */}
  <section id="offre">
    <div className="wrap">
      <div className="offer-card" data-reveal>
        <div>
          <span className="eyebrow">Avant-première</span>
          <h2 className="h2">Les premières places sont ouvertes, à prix réduit.</h2>
          <p className="lead">Nous lançons Vocaly avec un petit nombre d’entreprises pour bien les accompagner. Une fois les places prises, l’offre ferme.</p>
        </div>
        <div>
          <ul className="offer-list">
            <li>Prix de lancement réduit</li>
            <li>Mise en place de votre agent avec nous</li>
            <li>Paiement par Mobile Money (MTN, Airtel) ou carte bancaire</li>
            <li>Vos remarques changent directement le produit</li>
          </ul>
          {left != null && <p className="seats-left" style={{marginBottom: "14px"}}>{left > 0 ? `Il reste ${seatsText.replace(" restante", "").replace(" restantes", "")}.` : "Toutes les places avant-première sont prises."}</p>}
          <Link className="btn btn-primary" href="/onboarding">Réserver ma place</Link>
          <p className="seats">Une question ? WhatsApp au <a className="phone" href="https://wa.me/242057949393" target="_blank" rel="noopener">+242 05 794 93 93</a></p>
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
          <summary>Mes clients sauront-ils qu’ils parlent à une IA ?</summary>
          <p>Oui, il se présente comme un assistant virtuel dès le début de l’appel. C’est plus honnête, et vos clients apprécient d’avoir une réponse immédiate.</p>
        </details>
        <details>
          <summary>Je n’ai pas de site web, est-ce que ça marche ?</summary>
          <p>Oui. Envoyez vos documents ou des photos de votre liste de prix, de votre menu ou de votre catalogue : votre agent apprend à partir de ça.</p>
        </details>
        <details>
          <summary>Combien ça coûte ?</summary>
          <p>Vous créez votre agent et vous l’essayez gratuitement avant de payer. En annuel, l’offre Starter revient à {formatFcfa(Math.round(PLANS.starter.yearly / 12))} par mois, l’offre Essentiel à {formatFcfa(Math.round(PLANS.essentiel.yearly / 12))} et l’offre Pro à {formatFcfa(Math.round(PLANS.pro.yearly / 12))} (au mois : {formatFcfa(PLANS.starter.monthly)}, {formatFcfa(PLANS.essentiel.monthly)} et {formatFcfa(PLANS.pro.monthly)}), avec −{EARLY_BIRD.discount * 100} % la première année sur Essentiel et Pro pour les premières entreprises. Paiement par MTN Mobile Money, Airtel Money ou carte bancaire.</p>
        </details>
        <details>
          <summary>Et si ça ne me convient pas ?</summary>
          <p>Vous êtes remboursé. Écrivez-nous sur WhatsApp dans les 14 jours qui suivent votre premier paiement d’abonnement : nous vous remboursons ce paiement en totalité, sans avoir à vous justifier.</p>
        </details>
        <details>
          <summary>Suis-je engagé ? Comment arrêter ?</summary>
          <p>Aucun engagement. Les offres sont prépayées et ne se renouvellent pas toutes seules : pour arrêter, il suffit de ne pas renouveler. Vous recevez un rappel avant la fin de chaque période.</p>
        </details>
        <details>
          <summary>Quelles langues parle l’agent ?</summary>
          <p>Le français uniquement, pour le moment. Si un client parle une autre langue, l’agent prend son nom et son numéro pour que vous le rappeliez.</p>
        </details>
        <details>
          <summary>Que deviennent mes données et celles de mes clients ?</summary>
          <p>Elles servent uniquement à faire fonctionner votre agent et à vous envoyer vos résumés d’appels. Elles ne sont ni vendues ni utilisées pour de la publicité. Le détail est dans notre <a href="/confidentialite">politique de confidentialité</a>.</p>
        </details>
        <details>
          <summary>Puis-je reprendre la main sur un appel ?</summary>
          <p>Oui. Vous décidez quand l’agent répond (toujours, seulement hors horaires, ou quand vous ne décrochez pas) et vous pouvez modifier ses réponses à tout moment.</p>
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
    <span>Votre agent téléphonique IA</span>
    <span className="right"><a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité</a> · <a href="/cgu">CGU</a> · © 2026 Vocaly · Brazzaville, Congo</span>
  </div>
</footer>
    </div>
  );
}
