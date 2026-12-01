import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ROLES } from "@/lib/settings";

// Invitation d'équipe : la personne invitée se connecte (ou crée son compte) avec l'e-mail invité, puis rejoint l'entreprise.
async function load(token: string) {
  const db = createAdminClient();
  const { data: invite } = await db.from("team_invites").select("*").eq("token", token).maybeSingle();
  if (!invite) return null;
  const { data: business } = await db.from("businesses").select("name").eq("id", invite.business_id).maybeSingle();
  return { invite, businessName: business?.name ?? "l'entreprise" };
}

async function accept(token: string) {
  "use server";
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/connexion?next=/invitation/${token}`);
  const found = await load(token);
  if (!found || found.invite.accepted_at || new Date(found.invite.expires_at) < new Date()) redirect(`/invitation/${token}`);
  if (found.invite.email.toLowerCase() !== auth.user.email?.toLowerCase()) redirect(`/invitation/${token}`);
  const db = createAdminClient();
  await db.from("business_members").upsert({ business_id: found.invite.business_id, user_id: auth.user.id, role: found.invite.role }, { onConflict: "business_id,user_id", ignoreDuplicates: true });
  await db.from("profiles").upsert({ id: auth.user.id }, { onConflict: "id", ignoreDuplicates: true });
  await db.from("team_invites").update({ accepted_at: new Date().toISOString() }).eq("id", found.invite.id);
  redirect("/app");
}

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await load(token);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const next = encodeURIComponent(`/invitation/${token}`);

  let body: React.ReactNode;
  if (!found) body = <p>Cette invitation n&apos;existe pas ou a été annulée.</p>;
  else if (found.invite.accepted_at) body = <p>Cette invitation a déjà été acceptée. <Link className="underline" href="/app">Ouvrir mon espace</Link></p>;
  else if (new Date(found.invite.expires_at) < new Date()) body = <p>Cette invitation a expiré. Demandez-en une nouvelle à {found.businessName}.</p>;
  else if (!auth.user) {
    body = (
      <>
        <p>{found.businessName} vous invite à rejoindre son espace Vocaly ({ROLES[found.invite.role]}).</p>
        <p className="mt-2 text-sm text-gris">Utilisez l&apos;adresse {found.invite.email}.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href={`/inscription?next=${next}`} className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-sur-brand">Créer mon compte</Link>
          <Link href={`/connexion?next=${next}`} className="rounded-full border border-ligne px-5 py-2.5 text-sm">J&apos;ai déjà un compte</Link>
        </div>
      </>
    );
  } else if (found.invite.email.toLowerCase() !== auth.user.email?.toLowerCase()) {
    body = <p>Cette invitation est destinée à {found.invite.email}. Vous êtes connecté(e) avec {auth.user.email}. Déconnectez-vous puis reconnectez-vous avec la bonne adresse.</p>;
  } else {
    body = (
      <>
        <p>{found.businessName} vous invite à rejoindre son espace Vocaly ({ROLES[found.invite.role]}).</p>
        <form action={accept.bind(null, token)} className="mt-6">
          <button className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-sur-brand">Rejoindre {found.businessName}</button>
        </form>
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 text-center">
      <h1 className="mb-4 text-2xl font-semibold text-noir">Invitation</h1>
      <div className="text-noir">{body}</div>
    </main>
  );
}
