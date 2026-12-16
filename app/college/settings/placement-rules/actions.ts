"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId, getCurrentUser } from "@/lib/auth/server";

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

  try {
    const user = await getCurrentUser();
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: "placement_rules_saved",
      entity_name: "placement_rules",
      entity_id: existing?.id ?? null,
      from_status: existing?.id ? "existing" : null,
      to_status: "active",
      notes:
        `Saved placement rules for college ${collegeId}: ` +
        `min CGPA ${payload.minimum_cgpa}, max backlogs ${payload.maximum_backlogs}, ` +
        `max active offers ${payload.maximum_active_offers}, ` +
        `internships ${payload.allow_internships ? "allowed" : "blocked"}, ` +
        `dream offer ${payload.allow_dream_offer ? "allowed" : "blocked"}, ` +
        `super dream offer ${payload.allow_super_dream_offer ? "allowed" : "blocked"}.`,
    });
  } catch (logError) {
    console.error("Failed to write audit log:", logError);
  }

  revalidatePath("/college/settings/placement-rules");
  return { ok: true, message: "Placement rules saved." };
}
