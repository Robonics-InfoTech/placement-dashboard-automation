import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";

export default async function AdminFeedbackPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const { data: feedback } = await supabaseAdmin
    .from("feedback")
    .select("id, subject, category, status, user_id, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  return (
    <div style={{ paddingBottom: 32 }}>
      <PageHeader title="Feedback Inbox" description="Messages submitted by students, alumni and employers." />
      <div style={{ padding: "20px 28px 0" }}>
        <Card padding={false} style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--text-muted)", borderBottom: "1px solid var(--border-primary)" }}>
                {["Subject", "Category", "Status", "Submitted", "User"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(feedback ?? []).map((f: any) => (
                <tr key={f.id} style={{ borderBottom: "1px solid var(--border-secondary)", color: "var(--text-secondary)" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--text-primary)" }}>{f.subject ?? "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{String(f.category ?? "—").replace(/_/g, " ")}</td>
                  <td style={{ padding: "12px 16px", textTransform: "capitalize" }}>{f.status ?? "open"}</td>
                  <td style={{ padding: "12px 16px" }}>{f.created_at ? new Date(f.created_at).toLocaleDateString("en-IN") : "—"}</td>
                  <td style={{ padding: "12px 16px" }}>{f.user_id?.slice(0, 8) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(feedback ?? []).length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>The feedback inbox is clear.</div>
          )}
        </Card>
      </div>
    </div>
  );
}
