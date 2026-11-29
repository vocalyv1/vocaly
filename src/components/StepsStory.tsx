"use client";

import { useEffect, useRef, useState } from "react";

// « Comment ça marche » : en défilant, chaque étape s'allume et l'écran collant de droite change.
const STEPS = [
  { t: "01 · ≈ 3 minutes", h: "Répondez à quelques questions", p: "Votre métier, vos horaires, ce que vos clients demandent le plus. Vocaly crée votre agent à partir de vos réponses." },
  { t: "02 · ≈ 2 minutes", h: "Donnez-lui votre mémoire", p: "Le lien de votre site, ou simplement vos documents : liste de prix, menu, catalogue, photos de vos tarifs." },
  { t: "03 · 24 h/24, 7 j/7", h: "Il décroche pour vous", p: "Vos appels arrivent chez votre agent. Vous recevez un résumé après chaque appel et vous gardez la main à tout moment." },
];

export function StepsStory() {
  const [on, setOn] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i)); }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="story">
      <ol className="story-steps">
        {STEPS.map((s, i) => (
          <li key={i}>
            <div ref={(el) => { refs.current[i] = el; }} data-i={i} className={`chap${on === i ? " on" : ""}`} onMouseEnter={() => setOn(i)}>
              <span className="chap-t">{s.t}</span>
              <h3>{s.h}</h3>
              <p>{s.p}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="story-stage" aria-hidden="true">
        <div className={`story-screen${on === 0 ? " on" : ""}`}>
          <span className="eyebrow">Étape 1 sur 3</span>
          <b className="ss-title">Quel est votre métier ?</b>
          <div className="ss-chips"><span className="sel">Clinique</span><span>École</span><span>Restaurant</span><span>Boutique</span><span>Hôtel</span></div>
          <div className="ss-row"><span>Nom de l’agent</span><b>Voxa</b></div>
          <div className="ss-row"><span>Horaires</span><b>8 h – 18 h</b></div>
        </div>
        <div className={`story-screen${on === 1 ? " on" : ""}`}>
          <span className="eyebrow">Mémoire de l’agent</span>
          <b className="ss-title">Ce qu’il sait déjà</b>
          <div className="ss-file"><i>PDF</i><span>Tarifs-consultations.pdf</span><em>Appris</em></div>
          <div className="ss-file"><i>IMG</i><span>Photo-horaires.jpg</span><em>Appris</em></div>
          <div className="ss-file"><i>WEB</i><span>cliniquelespalmiers.cg</span><em>Appris</em></div>
        </div>
        <div className={`story-screen${on === 2 ? " on" : ""}`}>
          <span className="status">Appel traité</span>
          <b className="ss-title">Résumé envoyé à 21:09</b>
          <p className="ss-text"><strong>Demande de rendez-vous :</strong> Grâce Okemba, pédiatrie, demain matin. À rappeler au 06 512 34 56.</p>
          <div className="tags"><span className="tag">Rendez-vous</span><span className="tag">Nouveau patient</span></div>
        </div>
      </div>
    </div>
  );
}
