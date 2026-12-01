import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

async function authedUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { cookies: { get: (n) => cookieStore.get(n)?.value, set: () => {}, remove: () => {} } }
  );
  return supabase.auth.getUser();
}

// GET /api/employer/offers
export async function GET() {
  const { data: { user }, error } = await authedUser();
  if (error || !user) return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabaseAdmin
    .from("employer_profiles").select("id").eq("user_id", user.id).single();
  if (!profile) return NextResponse.json({ success: true, data: [] });

  const { data, error: dbErr } = await supabaseAdmin
    .from("offers")
    .select(`
      id, role_confirmed, package_lpa, joining_date, location, offer_status,
      offered_at, offer_letter_path, bond_clause,
      student_profiles ( full_name, branch, enrollment_number )
    `)
    .eq("employer_id", profile.id)
    .is("deleted_at", null)
    .order("offered_at", { ascending: false });

  if (dbErr) return NextResponse.json({ success: false, message: dbErr.message }, { status: 500 });

  // Present the shape the employer offers board expects.
  const rows = (data ?? []).map((row) => ({
    id: row.id,
    role_confirmed: row.role_confirmed,
    ctc: row.package_lpa,
    joining_date: row.joining_date,
    location: row.location,
    status: row.offer_status === "issued" ? "pending" : row.offer_status,
    published_at: row.offered_at,
    offer_letter_path: row.offer_letter_path,
    student_profiles: row.student_profiles,
  }));

  return NextResponse.json({ success: true, data: rows });
}

// POST /api/employer/offers
export async function POST(req: NextRequest) {
  const { data: { user }, error } = await authedUser();
  if (error || !user) return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabaseAdmin
    .from("employer_profiles").select("id, company_name, college_id").eq("user_id", user.id).single();
  if (!profile) return NextResponse.json({ success: false, message: "Profile not found." }, { status: 404 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 }); }

  const required = ["application_id", "role_confirmed", "ctc", "joining_date", "location"];
  for (const f of required) {
    if (!body[f]) return NextResponse.json({ success: false, message: `Missing: ${f}` }, { status: 422 });
  }

  // Verify application is shortlisted and belongs to this employer
  const { data: app } = await supabaseAdmin
    .from("applications")
    .select("id, application_status, student_id, jobs!inner(employer_id, title), student_profiles(user_id)")
    .eq("id", body.application_id as string)
    .single();

  if (!app) return NextResponse.json({ success: false, message: "Application not found." }, { status: 404 });

  const jobMeta = app.jobs as unknown as { employer_id: string; title: string } | null;
  if (jobMeta?.employer_id !== profile.id) {
    return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 403 });
  }
  if (!["shortlisted", "round_1", "round_2", "round_3", "round_4"].includes(app.application_status ?? "")) {
    return NextResponse.json(
      { success: false, message: "Can only extend an offer to shortlisted applicants." },
      { status: 409 }
    );
  }

  // Insert offer (real columns: package_lpa / offer_status / offered_at)
  const { data: offer, error: insertErr } = await supabaseAdmin
    .from("offers")
    .insert({
      application_id:    body.application_id,
      employer_id:       profile.id,
      student_id:        app.student_id,
      offer_type:        "placement",
      role_confirmed:    body.role_confirmed,
      package_lpa:       Number(body.ctc),
      joining_date:      body.joining_date,
      location:          body.location,
      bond_clause:       body.bond_clause ?? null,
      offer_letter_path: body.offer_letter_path ?? null,
      offer_status:      "issued",
    })
    .select("id")
    .single();

  if (insertErr) {
    return NextResponse.json({ success: false, message: insertErr.message }, { status: 500 });
  }

  // Update application status to offer_extended
  await supabaseAdmin
    .from("applications")
    .update({ application_status: "offer_extended", updated_at: new Date().toISOString() })
    .eq("id", body.application_id as string);

  // Audit log (real columns: entity_name / user_id)
  await supabaseAdmin.from("audit_logs").insert({
    entity_name: "offer",
    entity_id:   offer!.id,
    action:      "offer_published",
    user_id:     user.id,
    to_status:   "issued",
  });

  const studentUserId = (
    app.student_profiles as unknown as { user_id: string } | null
  )?.user_id;

  // In-app notification for student
  if (studentUserId) {
    await supabaseAdmin.from("notifications").insert({
      user_id:           studentUserId,
      notification_type: "offer",
      title:             `Offer Extended — ${profile.company_name}`,
      message:           `${profile.company_name} has extended you an offer for ${body.role_confirmed}. CTC: ${body.ctc} LPA. Joining: ${body.joining_date}. Please review in your offers page.`,
      link:              "/student/offers",
    });
  }

  // Find college admins / committee members to notify
  if (profile.college_id) {
    const { data: admins } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("college_id", profile.college_id)
      .in("role", ["college_admin", "placement_committee"]);
    if (admins && admins.length > 0) {
      const adminNotifs = admins.map((a: { id: string }) => ({
        user_id:           a.id,
        notification_type: "offer",
        title:             "New Offer Letter Published",
        message:           `${profile.company_name} has published an offer for ${body.role_confirmed}. Student ID: ${app.student_id}.`,
        link:              "/college/students",
      }));
      await supabaseAdmin.from("notifications").insert(adminNotifs);
    }
  }

  return NextResponse.json({ success: true, message: "Offer published.", offerId: offer!.id }, { status: 201 });
}
