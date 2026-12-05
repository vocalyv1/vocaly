"use client";

import { useState, useTransition } from "react";
import { setAppointmentStatus, type ApptStatus } from "./actions";
import { play } from "@/components/app/sound";

export function ApptButtons({ id, status, disabled, compact = false }: { id: string; status: ApptStatus; disabled?: boolean; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const go = (s: ApptStatus) => start(async () => {
    setErr("");
    const r = await setAppointmentStatus(id, s);
    if (!r.ok) setErr(r.message ?? "Erreur.");
    else try { play("tick"); } catch {}
  });
  const base = `rounded-full font-semibold transition disabled:opacity-40 ${compact ? "px-2 py-0.5 text-[11px]" : "px-3 py-1.5 text-xs"}`;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === "to_confirm" ? (
        <>
          <button type="button" disabled={disabled || pending} onClick={() => go("confirmed")} className={`${base} bg-traite text-white hover:brightness-110`}>Valider</button>
          <button type="button" disabled={disabled || pending} onClick={() => go("declined")} className={`${base} border border-ligne bg-surface hover:bg-perle`}>Refuser</button>
        </>
      ) : (
        <button type="button" disabled={disabled || pending} onClick={() => go("to_confirm")} className={`${base} border border-ligne bg-surface hover:bg-perle`}>Remettre à valider</button>
      )}
      {err && <span className="w-full text-[11px] text-red-600">{err}</span>}
    </div>
  );
}
