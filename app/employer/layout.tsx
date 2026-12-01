import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import AppShell from "@/components/layout/AppShell";
import type { UserRole } from "@/types/auth";

export default async function EmployerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        get: (n) => cookieStore.get(n)?.value,
        set: () => {},
        remove: () => {},
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const role = (user.user_metadata?.role as UserRole) ?? "employer";
  const fullName = (user.user_metadata?.full_name as string) ?? user.email?.split("@")[0] ?? "Employer";
  const email = user.email ?? "";

  // Fetch employer profile for company name
  const { data: profile } = await supabase
    .from("employer_profiles")
    .select("company_name")
    .eq("user_id", user.id)
    .single();

  const companyName = profile?.company_name ?? undefined;

  return (
    <AppShell role={role} userName={fullName} userEmail={email} orgName={companyName}>
      {children}
    </AppShell>
  );
}
