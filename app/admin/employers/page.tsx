import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";

export default async function AdminEmployersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const [employers, colleges] = await Promise.all([
    supabaseAdmin
      .from("employer_profiles")
      .select("id, company_name, industry, college_id, verified, approval_status, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabaseAdmin.from("colleges").select("id, name"),
  ]);

  const collegeNames = new Map((colleges.data ?? []).map((c: any) => [c.id, c.name]));

  return (
    <div style={{ paddingBottom: 32 }}>
      <PageHeader title="Employers" description="All registered employers across the platform." />
      <div style={{ padding: "20px 28px 0" }}>
        <Card padding={false} style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--text-muted)", borderBottom: "1px solid var(--border-primary)" }}>
                {["Company", "Industry", "College", "Approval", "Status", "Registered"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(employers.data ?? []).map((e: any) => (
                <tr key={e.id} style={{ borderBottom: "1px solid var(--border-secondary)", color: "var(--text-secondary)" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--text-primary)" }}>{e.company_name}</td>
                  <td style={{ padding: "12px 16px" }}>{e.industry ?? "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{e.college_id ? collegeNames.get(e.college_id) ?? "—" : "—"}</td>
                  <td style={{ padding: "12px 16px", textTransform: "capitalize" }}>{e.approval_status ?? "—"}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ padding: "3px 10px", borderRadius: "var(--radius-full)", background: e.verified ? "var(--success-light)" : "var(--warning-light)", color: e.verified ? "var(--success-text)" : "var(--warning-text)", fontSize: 11, fontWeight: 700 }}>
                      {e.verified ? "Approved" : "Pending"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>{e.created_at ? new Date(e.created_at).toLocaleDateString("en-IN") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(employers.data ?? []).length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>No employers registered yet.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
