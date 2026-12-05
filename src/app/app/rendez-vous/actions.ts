"use server";

import { revalidatePath } from "next/cache";
import { getWorkspace } from "@/lib/workspace";
import { canEdit } from "@/lib/settings";

export type ApptStatus = "to_confirm" | "confirmed" | "declined";

// Valider, refuser ou remettre « à valider » une demande de rendez-vous reçue par l'agent.
export async function setAppointmentStatus(id: string, status: ApptStatus): Promise<{ ok: boolean; message?: string }> {
  if (!["to_confirm", "confirmed", "declined"].includes(status)) return { ok: false, message: "Statut invalide." };
  const { supabase, business, role } = await getWorkspace();
  if (!canEdit(role)) return { ok: false, message: "Votre rôle (lecture seule) ne permet pas de valider un rendez-vous." };
  const { data, error } = await supabase.from("calls").update({ appointment_status: status })
    .eq("id", id).eq("business_id", business.id).eq("has_appointment_request", true).select("id");
  if (error) return { ok: false, message: error.message.includes("appointment_status") ? "La mise à jour de la base (0009) n'est pas encore appliquée." : "Enregistrement impossible." };
  if (!data?.length) return { ok: false, message: "Demande introuvable." };
  revalidatePath("/app/rendez-vous");
  revalidatePath("/app");
  return { ok: true };
}
