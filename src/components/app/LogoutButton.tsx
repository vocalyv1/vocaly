"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { play } from "./sound";

// Déconnexion avec confirmation : rien ne se passe tant que l'utilisateur n'a pas confirmé.
export function LogoutButton({ className, children, label = "Se déconnecter" }: { className?: string; children?: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    cancel.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      <button type="button" className={className} aria-label={label} onClick={() => { setOpen(true); try { play("tick"); } catch {} }}>
        {children ?? label}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="logout-title" className="rise w-full max-w-sm rounded-3xl bg-surface p-6 text-noir shadow-2xl">
            <h2 id="logout-title" className="text-lg font-semibold">Se déconnecter ?</h2>
            <p className="mt-2 text-sm text-gris">Êtes-vous sûr de vouloir vous déconnecter ? Votre agent continue de répondre aux appels.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button ref={cancel} type="button" onClick={() => setOpen(false)} className="rounded-full border border-ligne px-5 py-2.5 text-sm font-medium hover:bg-perle">Annuler</button>
              <form action="/auth/deconnexion" method="post">
                <button className="rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-sur-brand hover:opacity-90">Se déconnecter</button>
              </form>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
