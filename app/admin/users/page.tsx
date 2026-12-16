import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const [users, colleges] = await Promise.all([
    supabaseAdmin.from("users").select("id, email, full_name, role, college_id, created_at").order("created_at", { ascending: false }),
    supabaseAdmin.from("colleges").select("id, name"),
  ]);

  const collegeNames = new Map((colleges.data ?? []).map((c: any) => [c.id, c.name]));

  return (
    <div style={{ paddingBottom: 32 }}>
      <PageHeader title="Users" description="All accounts across the platform." />
      <div style={{ padding: "20px 28px 0" }}>
        <Card padding={false} style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--text-muted)", borderBottom: "1px solid var(--border-primary)" }}>
                {["Name", "Email", "Role", "College", "Joined"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(users.data ?? []).map((u: any) => (
                <tr key={u.id} style={{ borderBottom: "1px solid var(--border-secondary)", color: "var(--text-secondary)" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--text-primary)" }}>{u.full_name ?? "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{u.email}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ padding: "3px 10px", borderRadius: "var(--radius-full)", background: "var(--accent-light)", color: "var(--accent-text)", fontSize: 11, fontWeight: 700 }}>
                      {String(u.role ?? "").replace(/_/g, " ")}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>{u.college_id ? collegeNames.get(u.college_id) ?? "—" : "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{u.created_at ? new Date(u.created_at).toLocaleDateString("en-IN") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(users.data ?? []).length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>No users yet.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
