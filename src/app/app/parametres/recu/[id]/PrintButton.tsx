"use client";
export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-sur-brand">Imprimer ou enregistrer en PDF</button>;
}
