"use client";

import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { getMyApplications } from "@/lib/student/applications";
import { getStudentProfile } from "@/lib/student/jobs";
import Link from "next/link";

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  applied:        { label: "Applied",         bg: "var(--info-light)",    color: "var(--info-text)" },
  shortlisted:    { label: "Shortlisted",     bg: "var(--warning-light)", color: "var(--warning-text)" },
  assessment:     { label: "Assessment",      bg: "var(--warning-light)", color: "var(--warning-text)" },
  interview:      { label: "Interview",       bg: "var(--warning-light)", color: "var(--warning-text)" },
  round_1:        { label: "Round 1",         bg: "var(--warning-light)", color: "var(--warning-text)" },
  round_2:        { label: "Round 2",         bg: "var(--warning-light)", color: "var(--warning-text)" },
  round_3:        { label: "Round 3",         bg: "var(--warning-light)", color: "var(--warning-text)" },
  round_4:        { label: "Round 4",         bg: "var(--warning-light)", color: "var(--warning-text)" },
  selected:       { label: "Selected",        bg: "var(--success-light)", color: "var(--success-text)" },
  offer_extended: { label: "Offer Extended",  bg: "var(--success-light)", color: "var(--success-text)" },
  offer_accepted: { label: "Offer Accepted",  bg: "var(--success-light)", color: "var(--success-text)" },
  offer_declined: { label: "Offer Declined",  bg: "var(--error-light)",   color: "var(--error-text)" },
  rejected:       { label: "Rejected",        bg: "var(--error-light)",   color: "var(--error-text)" },
  withdrawn:      { label: "Withdrawn",       bg: "var(--bg-tertiary)",   color: "var(--text-muted)" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.applied;
  return (
    <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: "var(--radius-full)", background: cfg.bg, color: cfg.color }}>
      {cfg.label}
    </span>
  );
}

function Skeleton() {
  return (
    <Card>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ height: 18, width: "60%", borderRadius: "var(--radius-md)", background: "var(--bg-tertiary)", animation: "pulse 1.5s ease-in-out infinite" }} />
        <div style={{ height: 14, width: "40%", borderRadius: "var(--radius-md)", background: "var(--bg-tertiary)", animation: "pulse 1.5s ease-in-out infinite" }} />
      </div>
    </Card>
  );
}

export default function StudentApplicationsPage() {
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const student = await getStudentProfile(user.id);
      const data = await getMyApplications(student.id);
      setApplications(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  async function withdraw(id: string) {
    if (!confirm("Withdraw this application? You cannot re-apply to this job.")) return;
    setWithdrawing(id);
    setNotice(null);
    try {
      const { error } = await supabase
        .from("applications")
        .update({ application_status: "withdrawn" })
        .eq("id", id);
      if (error) throw error;
      setNotice("Application withdrawn.");
      await load();
    } catch (err) {
      setNotice("Could not withdraw this application. Please try again.");
      console.error(err);
    } finally {
      setWithdrawing(null);
    }
  }

  const statuses = ["all", "applied", "shortlisted", "offer_extended", "rejected", "withdrawn"];
  const filtered = filter === "all" ? applications : applications.filter(a => a.application_status === filter);

  const counts = statuses.reduce((acc, s) => {
    acc[s] = s === "all" ? applications.length : applications.filter(a => a.application_status === s).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div style={{ padding: "0 0 32px" }}>
      <PageHeader title="My Applications" description="Track every placement application you've submitted." />

      {notice && (
        <div style={{ margin: "12px 28px 0", padding: "10px 14px", borderRadius: "var(--radius-md)", background: "var(--info-light)", color: "var(--info-text)", fontSize: 13 }}>
          {notice}
        </div>
      )}

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8, padding: "20px 28px 0", flexWrap: "wrap" }}>
        {statuses.map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            style={{
              padding: "6px 14px", borderRadius: "var(--radius-full)", fontSize: 13, fontWeight: 600, cursor: "pointer", border: "1px solid",
              background: filter === s ? "var(--accent-primary)" : "var(--bg-card)",
              borderColor: filter === s ? "var(--accent-primary)" : "var(--border-primary)",
              color: filter === s ? "#fff" : "var(--text-secondary)",
              transition: "all var(--transition-fast)",
            }}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)} {counts[s] > 0 && `(${counts[s]})`}
          </button>
        ))}
      </div>

      <div style={{ padding: "16px 28px 0", display: "flex", flexDirection: "column", gap: 12 }}>
        {loading ? (
          <>{[1,2,3].map(i => <Skeleton key={i} />)}</>
        ) : filtered.length === 0 ? (
          <Card>
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)", marginBottom: 8 }}>
                {filter === "all" ? "No applications yet" : `No ${filter} applications`}
              </div>
              <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
                {filter === "all" ? "Browse and apply to placement drives to see them here." : "Try selecting a different filter."}
              </p>
              {filter === "all" && (
                <Link href="/student/drives" style={{ display: "inline-block", padding: "8px 20px", background: "var(--accent-primary)", color: "#fff", borderRadius: "var(--radius-md)", fontSize: 13, fontWeight: 600, textDecoration: "none" }}>
                  Browse Drives
                </Link>
              )}
            </div>
          </Card>
        ) : (
          filtered.map(app => (
            <Card key={app.id} hover>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>
                    {app.jobs?.title ?? "Placement Drive"}
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
                    {app.jobs?.company_name ?? "—"} {app.jobs?.location ? `· ${app.jobs.location}` : ""}
                  </div>
                  <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
                    <div>
                      <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Applied On</span>
                      <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>
                        {app.applied_at ? new Date(app.applied_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                      </div>
                    </div>
                    {app.remarks && (
                      <div>
                        <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Remarks</span>
                        <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>{app.remarks}</div>
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10, flexShrink: 0 }}>
                  <StatusBadge status={app.application_status} />
                  {app.job_id && (
                    <Link href={`/student/jobs/${app.job_id}`} style={{ fontSize: 12, color: "var(--accent-text)", textDecoration: "none", fontWeight: 600 }}>
                      View Job →
                    </Link>
                  )}
                  {app.application_status === "applied" && (
                    <button
                      onClick={() => withdraw(app.id)}
                      disabled={withdrawing === app.id}
                      style={{ padding: "5px 12px", borderRadius: "var(--radius-md)", border: "1px solid var(--error)", background: "transparent", color: "var(--error)", fontSize: 12, fontWeight: 600, cursor: "pointer", opacity: withdrawing === app.id ? 0.6 : 1 }}
                    >
                      {withdrawing === app.id ? "Withdrawing…" : "Withdraw"}
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }`}</style>
    </div>
  );
}