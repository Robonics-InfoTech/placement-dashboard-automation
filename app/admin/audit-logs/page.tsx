import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import { supabaseAdmin } from "@/lib/supabase/server";
import AuditLogTable, { type AuditLogRow } from "@/components/admin/audit/AuditLogTable";

export const dynamic = "force-dynamic";

const AUDIT_COLUMNS =
  "id, user_id, action, entity_name, entity_id, old_data, new_data, ip_address, created_at, from_status, to_status, notes";

export default async function AuditLogsPage() {
  const { data, error } = await supabaseAdmin
    .from("audit_logs")
    .select(AUDIT_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Failed to load audit logs:", error);
  }

  const logs = ((error ? null : data) ?? []) as unknown as AuditLogRow[];

  // Resolve actor display names for the "actor" filter and the Actor column.
  const userIds = Array.from(
    new Set(
      logs
        .map((log) => log.user_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
    )
  );

  const actorNames: Record<string, string> = {};
  if (userIds.length > 0) {
    const { data: users, error: usersError } = await supabaseAdmin
      .from("users")
      .select("id, full_name, email")
      .in("id", userIds);

    if (usersError) {
      console.error("Failed to load audit log actors:", usersError);
    }

    for (const user of users ?? []) {
      actorNames[user.id] =
        user.full_name || user.email || user.id;
    }
  }

  const rows: AuditLogRow[] = logs.map((log) => ({
    ...log,
    actor_name: log.user_id ? actorNames[log.user_id] ?? null : null,
  }));

  return (
    <div style={{ padding: "0 0 32px" }}>
      <PageHeader
        title="Audit Log"
        description="Review sensitive actions and status changes across the platform."
      />

      <div style={{ padding: "20px 28px 0" }}>
        <Card padding={false}>
          <AuditLogTable logs={rows} />
        </Card>
      </div>
    </div>
  );
}
