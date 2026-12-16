"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";

export async function approveJob(id: string) {
  const { error } = await supabaseAdmin
    .from("jobs")
    .update({
      status: "published",
    })
    .eq("id", id);

  if (error) {
    throw error;
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "job_approved",
      entity_name: "job",
      entity_id: id,
      from_status: "pending_approval",
      to_status: "published",
      notes: `Approved and published job ${id}.`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/jobs");
}

export async function rejectJob(id: string) {
  const { error } = await supabaseAdmin
    .from("jobs")
    .update({
      status: "rejected",
    })
    .eq("id", id);

  if (error) {
    throw error;
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "job_rejected",
      entity_name: "job",
      entity_id: id,
      from_status: "pending_approval",
      to_status: "rejected",
      notes: `Rejected job ${id}.`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/jobs");
}