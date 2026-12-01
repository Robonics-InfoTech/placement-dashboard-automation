"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId, getCurrentUser } from "@/lib/auth/server";

export interface AnnouncementActionState {
  ok: boolean;
  message: string;
}

export async function createAnnouncement(
  _prev: AnnouncementActionState,
  formData: FormData
): Promise<AnnouncementActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, message: "You must be signed in." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const priority = String(formData.get("priority") ?? "normal");
  const pinned = formData.get("pinned") === "on";

  if (!title || !body) {
    return { ok: false, message: "Title and message are required." };
  }

  const collegeId = await getCurrentCollegeId();

  const { error } = await supabaseAdmin.from("announcements").insert({
    tenant_id: collegeId,
    author_id: user.id,
    title,
    body,
    priority,
    target_roles: ["student"],
    is_pinned: pinned,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/college/announcements");
  return { ok: true, message: "Announcement published." };
}

export async function deleteAnnouncement(id: string) {
  const { error } = await supabaseAdmin
    .from("announcements")
    .delete()
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/college/announcements");
}
