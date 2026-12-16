import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

// A standard UUID (v1–v5). Used to decide whether studentId can safely be
// stored in audit_logs.user_id, which is a uuid foreign key.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// POST /api/student/recommendations/click — log that a recommended job card
// was opened. Fire-and-forget from the client; tolerant of non-uuid ids.
export async function POST(req: NextRequest) {
  let body: { jobId?: unknown; studentId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
  const studentId = typeof body.studentId === "string" ? body.studentId.trim() : "";

  if (!jobId || !studentId) {
    return NextResponse.json(
      { success: false, message: "jobId and studentId are required." },
      { status: 422 }
    );
  }

  // Only write a user_id when it is a valid uuid; otherwise leave it null so
  // the audit row is still recorded without violating the column type.
  const userId = UUID_RE.test(studentId) ? studentId : null;

  const { error } = await supabaseAdmin.from("audit_logs").insert({
    entity_name: "job",
    entity_id: jobId,
    action: "job_recommendation_click",
    user_id: userId,
    notes: JSON.stringify({ studentId, jobId }),
  });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
