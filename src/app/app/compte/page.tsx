import { redirect } from "next/navigation";

// L'ancienne page « Compte » est devenue la section Paramètres.
export default function AccountPage() {
  redirect("/app/parametres");
}
