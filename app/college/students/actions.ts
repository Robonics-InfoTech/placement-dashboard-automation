"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";

export async function verifyStudent(studentId: string) {
  const { error } = await supabaseAdmin
    .from("student_profiles")
    .update({
      is_verified: true,
      verified_at: new Date().toISOString(),
    })
    .eq("id", studentId);

  if (error) {
    console.error(error);
    throw new Error("Failed to verify student");
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "student_verified",
      entity_name: "student_profile",
      entity_id: studentId,
      from_status: "unverified",
      to_status: "verified",
      notes: `Verified student ${studentId}.`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/students");
}

export async function suspendStudent(
  studentId: string,
  reason = "Suspended by admin"
) {
  const { error } = await supabaseAdmin
    .from("student_profiles")
    .update({
      is_suspended: true,
      suspended_at: new Date().toISOString(),
      suspension_reason: reason,
    })
    .eq("id", studentId);

  if (error) {
    console.error(error);
    throw new Error("Failed to suspend student");
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "student_suspended",
      entity_name: "student_profile",
      entity_id: studentId,
      from_status: "active",
      to_status: "suspended",
      notes: `Suspended student ${studentId}. Reason: ${reason}`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/students");
}

export async function bulkVerifyStudents(
  studentIds: string[]
) {
  const { error } = await supabaseAdmin
    .from("student_profiles")
    .update({
      is_verified: true,
      verified_at: new Date().toISOString(),
    })
    .in("id", studentIds);

  if (error) {
    console.error(error);
    throw new Error("Failed to verify students");
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "bulk_students_verified",
      entity_name: "student_profile",
      entity_id: null,
      from_status: "unverified",
      to_status: "verified",
      notes: `Bulk verified ${studentIds.length} student(s). IDs: ${studentIds.join(", ")}`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/students");
}

export async function bulkSuspendStudents(
  studentIds: string[],
  reason = "Suspended by admin"
) {
  const { error } = await supabaseAdmin
    .from("student_profiles")
    .update({
      is_suspended: true,
      suspended_at: new Date().toISOString(),
      suspension_reason: reason,
    })
    .in("id", studentIds);

  if (error) {
    console.error(error);
    throw new Error("Failed to suspend students");
  }

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "bulk_students_suspended",
      entity_name: "student_profile",
      entity_id: null,
      from_status: "active",
      to_status: "suspended",
      notes: `Bulk suspended ${studentIds.length} student(s). Reason: ${reason}. IDs: ${studentIds.join(", ")}`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/students");
}
