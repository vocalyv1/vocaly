import { redirect } from "next/navigation";

// Les contacts sont un onglet de la page Appels.
export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ filtre?: string; q?: string }> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams({ vue: "contacts", ...(sp.filtre ? { filtre: sp.filtre } : {}), ...(sp.q ? { q: sp.q } : {}) });
  redirect(`/app/appels?${qs}`);
}
