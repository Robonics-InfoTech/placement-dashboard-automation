import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Server-side Supabase client bound to the current request cookies.
 * Use in Server Components and Server Actions.
 */
export async function getServerSupabase() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        get: (name) => cookieStore.get(name)?.value,
        set: () => {},
        remove: () => {},
      },
    }
  );
}

/** Currently signed-in auth user (or null). */
export async function getCurrentUser() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user;
}

/**
 * The college_id for the signed-in college admin.
 * Falls back to the user's `college_id` claim/metadata when no admin profile
 * row exists yet.
 */
export async function getCurrentCollegeId(): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data: profile } = await supabaseAdmin
    .from("college_admin_profiles")
    .select("college_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profile?.college_id) return profile.college_id;

  const { data: userRow } = await supabaseAdmin
    .from("users")
    .select("college_id")
    .eq("id", user.id)
    .maybeSingle();

  if (userRow?.college_id) return userRow.college_id;

  const metadataCollegeId = user.user_metadata?.college_id as string | undefined;
  return metadataCollegeId ?? null;
}
