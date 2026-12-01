"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId } from "@/lib/auth/server";

export interface RulesActionState {
  ok: boolean;
  message: string;
}

export async function savePlacementRules(
  _prev: RulesActionState,
  formData: FormData
): Promise<RulesActionState> {
  const collegeId = await getCurrentCollegeId();

  if (!collegeId) {
    return {
      ok: false,
      message:
        "Could not resolve your college. Ask a super admin to link your account to a college.",
    };
  }

  const payload = {
    college_id: collegeId,
    rule_name: "default",
    minimum_cgpa: Number(formData.get("minimum_cgpa") ?? 0),
    maximum_backlogs: Number(formData.get("maximum_backlogs") ?? 0),
    maximum_active_offers: Number(formData.get("maximum_active_offers") ?? 1),
    allow_internships: formData.get("allow_internships") === "on",
    allow_dream_offer: formData.get("allow_dream_offer") === "on",
    allow_super_dream_offer: formData.get("allow_super_dream_offer") === "on",
    is_active: true,
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await supabaseAdmin
    .from("placement_rules")
    .select("id")
    .eq("college_id", collegeId)
    .eq("rule_name", "default")
    .maybeSingle();

  const { error } = existing?.id
    ? await supabaseAdmin
        .from("placement_rules")
        .update(payload)
        .eq("id", existing.id)
    : await supabaseAdmin.from("placement_rules").insert(payload);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/college/settings/placement-rules");
  return { ok: true, message: "Placement rules saved." };
}
