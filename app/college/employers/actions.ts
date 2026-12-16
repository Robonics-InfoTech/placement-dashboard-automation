"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";

export async function approveEmployer(id: string) {
  const { error } = await supabaseAdmin
    .from("employer_profiles")
    .update({
      verified: true,
      deleted_at: null,
    })
    .eq("id", id);

  if (error) {
    throw error;
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "employer_approved",
      entity_name: "employer_profile",
      entity_id: id,
      from_status: "pending",
      to_status: "approved",
      notes: `Approved employer ${id}.`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/employers");
}

export async function rejectEmployer(id: string) {
  const { error } = await supabaseAdmin
    .from("employer_profiles")
    .update({
      deleted_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    throw error;
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "employer_rejected",
      entity_name: "employer_profile",
      entity_id: id,
      from_status: "pending",
      to_status: "rejected",
      notes: `Rejected employer ${id}.`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/employers");
}