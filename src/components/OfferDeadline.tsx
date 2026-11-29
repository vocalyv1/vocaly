"use client";

import { useEffect, useState } from "react";

// Compte à rebours de l'Offre Fondateur, calculé dans le navigateur à partir de la vraie date de fin.
export function OfferDeadline({ until, label }: { until: string; label: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const end = new Date(until).getTime();
  if (now != null && now >= end) return <span className="deadline">L’Offre Fondateur est terminée</span>;
  const ms = now == null ? null : end - now;
  const days = ms == null ? null : Math.floor(ms / 86_400_000);
  const hours = ms == null ? null : Math.floor((ms % 86_400_000) / 3_600_000);
  return (
    <span className="deadline">
      <span className="deadline-dot" aria-hidden="true" />
      Jusqu’au {label}
      {days != null && <b>{days > 0 ? ` · encore ${days} j ${hours} h` : ` · encore ${hours} h`}</b>}
    </span>
  );
}
