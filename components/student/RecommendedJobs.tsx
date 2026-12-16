"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, MapPin, CalendarDays, ArrowUpRight } from "lucide-react";
import { getRecommendedJobs, type RecommendedJob } from "@/lib/student/recommendations";

/** Fire-and-forget analytics ping for a recommendation click. */
function logClick(jobId: string, studentId: string) {
  void fetch("/api/student/recommendations/click", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId, studentId }),
  }).catch((err) => console.error("Failed to log recommendation click", err));
}

function Skeleton() {
  return (
    <section style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Sparkles size={18} color="var(--accent-primary)" />
        <span style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>
          Recommended For You
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              height: 150,
              borderRadius: "var(--radius-lg)",
              border: "1px solid var(--border-primary)",
              background: "var(--bg-card)",
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              opacity: 0.6,
            }}
          >
            <div style={{ height: 12, width: "45%", borderRadius: 6, background: "var(--bg-tertiary)" }} />
            <div style={{ height: 16, width: "80%", borderRadius: 6, background: "var(--bg-tertiary)" }} />
            <div style={{ height: 12, width: "60%", borderRadius: 6, background: "var(--bg-tertiary)" }} />
            <div style={{ height: 22, width: "70%", borderRadius: "var(--radius-full)", background: "var(--bg-tertiary)", marginTop: "auto" }} />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function RecommendedJobs() {
  const [items, setItems] = useState<RecommendedJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    getRecommendedJobs()
      .then((result) => {
        if (!cancelled) setItems(result);
      })
      .catch((err) => console.error("Failed to load job recommendations", err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <Skeleton />;
  if (items.length === 0) return null;

  return (
    <section style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Sparkles size={18} color="var(--accent-primary)" />
        <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
          Recommended For You
        </h2>
        <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: 2 }}>
          Based on your profile and skills
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        }}
      >
        {items.map(({ job, score, reasons, studentId }) => (
          <div
            key={job.id}
            onClick={() => logClick(job.id, studentId)}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              padding: 16,
              borderRadius: "var(--radius-lg)",
              border: "1px solid var(--border-primary)",
              background: "var(--bg-card)",
              boxShadow: "var(--shadow-xs)",
              cursor: "pointer",
              transition: "border-color var(--transition-fast), box-shadow var(--transition-fast)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "3px 8px",
                  borderRadius: "var(--radius-full)",
                  fontSize: 11,
                  fontWeight: 700,
                  background: "var(--accent-light)",
                  color: "var(--accent-text)",
                  whiteSpace: "nowrap",
                }}
              >
                <Sparkles size={11} /> {score}% match
              </span>
              {job.job_type && (
                <span style={{ fontSize: 10, fontWeight: 600, color: "var(--text-muted)", textTransform: "capitalize" }}>
                  {job.job_type}
                </span>
              )}
            </div>

            <div>
              <h3
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  margin: "0 0 2px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {job.title}
              </h3>
              <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0 }}>
                {job.company_name}
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {job.location && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--text-muted)" }}>
                  <MapPin size={12} color="var(--accent-primary)" /> {job.location}
                </span>
              )}
              {job.application_deadline && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--text-muted)" }}>
                  <CalendarDays size={12} color="var(--info)" />{" "}
                  {new Date(job.application_deadline).toLocaleDateString()}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {reasons.slice(0, 3).map((reason) => (
                <span
                  key={reason}
                  style={{
                    padding: "2px 8px",
                    borderRadius: "var(--radius-full)",
                    fontSize: 10,
                    fontWeight: 600,
                    background: "var(--bg-tertiary)",
                    color: "var(--text-secondary)",
                  }}
                >
                  {reason}
                </span>
              ))}
            </div>

            <Link
              href={`/student/jobs/${job.id}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                marginTop: "auto",
                fontSize: 12,
                fontWeight: 700,
                color: "var(--text-link)",
                textDecoration: "none",
              }}
            >
              View Details <ArrowUpRight size={13} />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
