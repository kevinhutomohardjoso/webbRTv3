import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getDataStore } from "@/lib/store";
import { LoginPageClient } from "@/components/LoginPageClient";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session && !session.mustChangeCredential) {
    if (session.role === "super_admin") redirect("/super-admin");
    if (session.role === "warga") redirect("/portal");
    redirect("/admin");
  }

  const store = getDataStore();
  const pengaturan = await store.getPengaturan();

  return (
    <LoginPageClient
      waAdminPhone={pengaturan.wa_admin_lupa_pin || "6281234567890"}
    />
  );
}
