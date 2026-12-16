import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";

export default async function AdminCollegesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const [colleges, students, employers, jobs] = await Promise.all([
    supabaseAdmin.from("colleges").select("id, name, code, city, state, status, created_at").order("created_at", { ascending: false }),
    supabaseAdmin.from("student_profiles").select("id, college_id"),
    supabaseAdmin.from("employer_profiles").select("id, college_id"),
    supabaseAdmin.from("jobs").select("id, college_id"),
  ]);

  const countByCollege = (rows: any[]) =>
    rows.reduce<Record<string, number>>((acc, row) => {
      if (row.college_id) acc[row.college_id] = (acc[row.college_id] ?? 0) + 1;
      return acc;
    }, {});

  const studentCounts = countByCollege(students.data ?? []);
  const employerCounts = countByCollege(employers.data ?? []);
  const jobCounts = countByCollege(jobs.data ?? []);

  return (
    <div style={{ paddingBottom: 32 }}>
      <PageHeader title="Colleges" description="All tenant institutions on the platform." />
      <div style={{ padding: "20px 28px 0" }}>
        <Card padding={false} style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--text-muted)", borderBottom: "1px solid var(--border-primary)" }}>
                {["College", "Code", "Location", "Students", "Employers", "Jobs", "Status"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(colleges.data ?? []).map((c: any) => (
                <tr key={c.id} style={{ borderBottom: "1px solid var(--border-secondary)", color: "var(--text-secondary)" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--text-primary)" }}>{c.name}</td>
                  <td style={{ padding: "12px 16px" }}>{c.code ?? "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{[c.city, c.state].filter(Boolean).join(", ") || "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{studentCounts[c.id] ?? 0}</td>
                  <td style={{ padding: "12px 16px" }}>{employerCounts[c.id] ?? 0}</td>
                  <td style={{ padding: "12px 16px" }}>{jobCounts[c.id] ?? 0}</td>
                  <td style={{ padding: "12px 16px", textTransform: "capitalize" }}>{c.status ?? "active"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(colleges.data ?? []).length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>No colleges registered yet.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
