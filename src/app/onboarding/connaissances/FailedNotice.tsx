"use client";

import { useEffect, useState } from "react";

// Connaissances ajoutées pendant la création qui n'ont pas pu être enregistrées : on le dit, avec la raison.
export function FailedNotice() {
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => {
    try {
      setFailed(JSON.parse(sessionStorage.getItem("vocaly-knowledge-failed") ?? "[]"));
      sessionStorage.removeItem("vocaly-knowledge-failed");
    } catch {}
  }, []);
  if (!failed.length) return null;
  return (
    <div className="mt-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-800" role="alert">
      <p className="font-medium">Certaines informations n&apos;ont pas pu être ajoutées. Ajoutez-les à nouveau ci-dessous :</p>
      <ul className="mt-2 list-disc pl-5">{failed.map((f) => <li key={f}>{f}</li>)}</ul>
    </div>
  );
}
