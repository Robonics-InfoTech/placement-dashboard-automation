import PlacementRulesForm, {
  type RulesValues,
} from "@/components/college/PlacementRulesForm";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId } from "@/lib/auth/server";

const DEFAULTS: RulesValues = {
  minimum_cgpa: 6,
  maximum_backlogs: 0,
  maximum_active_offers: 1,
  allow_internships: true,
  allow_dream_offer: false,
  allow_super_dream_offer: false,
};

export default async function PlacementRulesPage() {
  const collegeId = await getCurrentCollegeId();

  let values = DEFAULTS;

  if (collegeId) {
    const { data } = await supabaseAdmin
      .from("placement_rules")
      .select(
        "minimum_cgpa, maximum_backlogs, maximum_active_offers, allow_internships, allow_dream_offer, allow_super_dream_offer"
      )
      .eq("college_id", collegeId)
      .eq("rule_name", "default")
      .maybeSingle();

    if (data) {
      values = {
        minimum_cgpa: Number(data.minimum_cgpa ?? DEFAULTS.minimum_cgpa),
        maximum_backlogs: Number(
          data.maximum_backlogs ?? DEFAULTS.maximum_backlogs
        ),
        maximum_active_offers: Number(
          data.maximum_active_offers ?? DEFAULTS.maximum_active_offers
        ),
        allow_internships:
          data.allow_internships ?? DEFAULTS.allow_internships,
        allow_dream_offer: data.allow_dream_offer ?? DEFAULTS.allow_dream_offer,
        allow_super_dream_offer:
          data.allow_super_dream_offer ?? DEFAULTS.allow_super_dream_offer,
      };
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Placement Rules</h1>
        <p className="mt-2 text-slate-400">
          Configure the eligibility rules applied across your college.
        </p>
      </div>

      {!collegeId && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Your account is not linked to a college yet, so rules cannot be saved.
        </div>
      )}

      <PlacementRulesForm values={values} />
    </div>
  );
}
