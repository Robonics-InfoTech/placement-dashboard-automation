import { supabaseAdmin } from "@/lib/supabase/server";

export async function getEmployers(collegeId?: string | null) {
  let query = supabaseAdmin
    .from("employer_profiles")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (collegeId) {
    query = query.eq("college_id", collegeId);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return data ?? [];
}
