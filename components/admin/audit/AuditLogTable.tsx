"use client";

import { useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";

/** Shape of an audit_logs row enriched with the actor's display name. */
export interface AuditLogRow {
  id: string;
  user_id: string | null;
  action: string | null;
  entity_name: string | null;
  entity_id: string | null;
  old_data: unknown;
  new_data: unknown;
  ip_address: string | null;
  created_at: string;
  from_status: string | null;
  to_status: string | null;
  notes: string | null;
  actor_name: string | null;
}

const ROWS_PER_PAGE = 25;

const inputStyle: React.CSSProperties = {
  background: "var(--bg-primary)",
  border: "1px solid var(--border-primary)",
  borderRadius: "var(--radius-md)",
  color: "var(--text-primary)",
  fontFamily: "var(--font-sans)",
  fontSize: 13,
  padding: "8px 10px",
  minWidth: 200,
  outline: "none",
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  fontSize: 11,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  color: "var(--text-muted)",
  padding: "12px 14px",
  whiteSpace: "nowrap",
  background: "var(--bg-tertiary)",
};

const tdStyle: React.CSSProperties = {
  fontSize: 12,
  color: "var(--text-secondary)",
  padding: "12px 14px",
  verticalAlign: "top",
  whiteSpace: "nowrap",
};

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function displayText(value: unknown): string {
  const text = toText(value);
  return text === "" ? "—" : text;
}

function shortId(value: unknown): string {
  const text = toText(value);
  if (!text) return "—";
  return text.length > 14 ? `${text.slice(0, 8)}…${text.slice(-4)}` : text;
}

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value || "—";
  }
}

function actionBadgeStyle(action: string | null): React.CSSProperties {
  const a = (action ?? "").toLowerCase();
  if (/(deleted|rejected|suspended|failed)/.test(a)) {
    return { background: "var(--error-light)", color: "var(--error-text)" };
  }
  if (/(verified|approved|published|created|saved)/.test(a)) {
    return { background: "var(--success-light)", color: "var(--success-text)" };
  }
  if (a.includes("bulk")) {
    return { background: "var(--warning-light)", color: "var(--warning-text)" };
  }
  return { background: "var(--info-light)", color: "var(--info-text)" };
}

interface ColumnDef {
  key: string;
  header: string;
  get: (log: AuditLogRow) => unknown;
  render?: (log: AuditLogRow) => React.ReactNode;
}

/** Single source of truth for both the on-screen table and the CSV export. */
const COLUMNS: ColumnDef[] = [
  {
    key: "created_at",
    header: "Timestamp",
    get: (l) => l.created_at,
    render: (l) => formatDate(l.created_at),
  },
  {
    key: "action",
    header: "Action",
    get: (l) => l.action,
    render: (l) => (
      <span
        style={{
          display: "inline-block",
          padding: "3px 9px",
          borderRadius: "var(--radius-full)",
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.3px",
          ...actionBadgeStyle(l.action),
        }}
      >
        {displayText(l.action)}
      </span>
    ),
  },
  {
    key: "actor",
    header: "Actor",
    get: (l) => l.actor_name || l.user_id,
    render: (l) => (
      <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>
        {l.actor_name || (l.user_id ? "Unknown user" : "System")}
      </span>
    ),
  },
  {
    key: "user_id",
    header: "Actor ID",
    get: (l) => l.user_id,
    render: (l) => <code title={toText(l.user_id)}>{shortId(l.user_id)}</code>,
  },
  { key: "entity_name", header: "Entity", get: (l) => l.entity_name },
  {
    key: "entity_id",
    header: "Entity ID",
    get: (l) => l.entity_id,
    render: (l) => <code title={toText(l.entity_id)}>{shortId(l.entity_id)}</code>,
  },
  { key: "from_status", header: "From Status", get: (l) => l.from_status },
  { key: "to_status", header: "To Status", get: (l) => l.to_status },
  { key: "ip_address", header: "IP Address", get: (l) => l.ip_address },
  {
    key: "old_data",
    header: "Old Data",
    get: (l) => l.old_data,
    render: (l) => (
      <span title={toText(l.old_data)} style={{ display: "block", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>
        {displayText(l.old_data)}
      </span>
    ),
  },
  {
    key: "new_data",
    header: "New Data",
    get: (l) => l.new_data,
    render: (l) => (
      <span title={toText(l.new_data)} style={{ display: "block", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>
        {displayText(l.new_data)}
      </span>
    ),
  },
  {
    key: "notes",
    header: "Notes",
    get: (l) => l.notes,
    render: (l) => (
      <span title={toText(l.notes)} style={{ display: "block", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis" }}>
        {displayText(l.notes)}
      </span>
    ),
  },
  {
    key: "id",
    header: "Log ID",
    get: (l) => l.id,
    render: (l) => <code title={l.id}>{shortId(l.id)}</code>,
  },
];

function csvCell(value: unknown): string {
  return `"${toText(value).replace(/"/g, '""')}"`;
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          color: "var(--text-muted)",
        }}
      >
        {label}
      </span>
      {children}
    </label>
  );
}

export default function AuditLogTable({ logs }: { logs: AuditLogRow[] }) {
  const [actionQuery, setActionQuery] = useState("");
  const [actorQuery, setActorQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const action = actionQuery.toLowerCase().trim();
    const actor = actorQuery.toLowerCase().trim();

    return logs.filter((log) => {
      if (action && !(log.action ?? "").toLowerCase().includes(action)) return false;

      if (
        actor &&
        !(log.user_id ?? "").toLowerCase().includes(actor) &&
        !(log.actor_name ?? "").toLowerCase().includes(actor)
      ) {
        return false;
      }

      const day = (log.created_at ?? "").slice(0, 10);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;

      return true;
    });
  }, [logs, actionQuery, actorQuery, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * ROWS_PER_PAGE,
    currentPage * ROWS_PER_PAGE
  );

  const resetFilters = () => {
    setActionQuery("");
    setActorQuery("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const exportCsv = () => {
    const lines: string[] = [
      COLUMNS.map((c) => csvCell(c.header)).join(","),
      ...filtered.map((log) =>
        COLUMNS.map((c) => csvCell(c.get(log))).join(",")
      ),
    ];

    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ width: "100%", overflow: "hidden" }}>
      {/* Filters */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "flex-end",
          padding: "16px 20px",
          borderBottom: "1px solid var(--border-primary)",
          background: "var(--bg-card)",
        }}
      >
        <FilterField label="Action">
          <input
            type="text"
            placeholder="e.g. student_verified"
            value={actionQuery}
            onChange={(e) => {
              setActionQuery(e.target.value);
              setPage(1);
            }}
            style={inputStyle}
          />
        </FilterField>

        <FilterField label="Actor (name or user ID)">
          <input
            type="text"
            placeholder="Search actor..."
            value={actorQuery}
            onChange={(e) => {
              setActorQuery(e.target.value);
              setPage(1);
            }}
            style={inputStyle}
          />
        </FilterField>

        <FilterField label="From date">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            style={inputStyle}
          />
        </FilterField>

        <FilterField label="To date">
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            style={inputStyle}
          />
        </FilterField>

        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <Button variant="secondary" size="sm" onClick={resetFilters}>
            Clear filters
          </Button>
          <Button variant="primary" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
            Export CSV
          </Button>
        </div>
      </div>

      {/* Result count */}
      <div
        style={{
          padding: "10px 20px",
          fontSize: 12,
          color: "var(--text-muted)",
          borderBottom: "1px solid var(--border-secondary)",
        }}
      >
        Showing {visible.length} of {filtered.length} event(s)
        {filtered.length !== logs.length ? ` (filtered from ${logs.length})` : ""}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          }
          title={logs.length === 0 ? "No audit events yet" : "No matching audit events"}
          description={
            logs.length === 0
              ? "Approvals, suspensions, rule changes and other sensitive actions will be recorded here."
              : "Try adjusting the action, actor or date filters."
          }
          action={
            logs.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div style={{ width: "100%", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1800 }}>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column.key} style={thStyle}>
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((log) => (
                <tr
                  key={log.id}
                  style={{
                    borderBottom: "1px solid var(--border-secondary)",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--bg-hover)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                  }}
                >
                  {COLUMNS.map((column) => (
                    <td key={column.key} style={tdStyle}>
                      {column.render ? column.render(log) : displayText(column.get(log))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {filtered.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 20px",
            borderTop: "1px solid var(--border-primary)",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Page {currentPage} of {totalPages}
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
