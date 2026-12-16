"use client";

import { useEffect, useState } from "react";
import { getJobById, getStudentProfile } from "@/lib/student/jobs";
import {
  applyToJob,
  hasApplied,
} from "@/lib/student/applications";
import { getDocuments } from "@/lib/student/documents";
import { supabase } from "@/lib/supabase/client";
import Link from "next/link";

type Props = {
  jobId: string;
};

export default function JobDetails({ jobId }: Props) {
  const [job, setJob] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [student, setStudent] = useState<any>(null);
  const [applied, setApplied] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [resumeName, setResumeName] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    loadJob();
  }, []);

async function loadJob() {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const [jobData, studentProfile] = await Promise.all([
      getJobById(jobId),
      getStudentProfile(user.id),
    ]);

    setJob(jobData);
    setStudent(studentProfile);

    const alreadyApplied = await hasApplied(
      studentProfile.id,
      jobId
    );

    const documents = await getDocuments(user.id);
    const primary = documents?.find(
      (d: any) => d.document_type === "resume" && d.is_primary
    );
    setResumeName(primary?.document_name ?? null);
    setApplied(alreadyApplied);
  } finally {
    setLoading(false);
  }
}

async function handleApply() {
  if (!student || !job) return;
  setNotice(null);
  if (!resumeName) {
    setNotice("Set a primary resume in the Documents section before applying.");
    return;
  }
  setShowConfirm(true);
}

async function confirmApply() {
  if (!student || !job) return;
  setApplying(true);
  setNotice(null);
  try {
    await applyToJob({
      studentId: student.id,
      jobId: job.id,
      driveId: job.drive_id,
    });
    setApplied(true);
    setShowConfirm(false);
    setNotice("Application submitted successfully!");
  } catch (error) {
    console.error(error);
    setNotice("Failed to submit application. Please try again.");
  } finally {
    setApplying(false);
  }
}

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-8 text-center">
        Loading...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="rounded-2xl border border-red-700 bg-red-900/20 p-8 text-center text-red-400">
        Job not found.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {notice && (
        <div style={{ padding: "12px 16px", borderRadius: "var(--radius-md)", background: notice.includes("successfully") ? "var(--success-light)" : "var(--info-light)", color: notice.includes("successfully") ? "var(--success-text)" : "var(--info-text)", fontSize: 13, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span>{notice}</span>
          {notice.includes("resume") && <Link href="/student/documents" style={{ color: "var(--accent-text)", fontWeight: 700 }}>Go to Documents →</Link>}
        </div>
      )}

      {/* Header */}

      <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-8">

        <div className="flex items-center justify-between">

          <div>

            <h1 className="text-4xl font-bold">
              {job.title}
            </h1>

            <p className="mt-2 text-lg text-slate-400">
              {job.company_name}
            </p>

          </div>

          <span className="rounded-full bg-indigo-600/20 px-5 py-2 text-indigo-300">
            {job.job_type}
          </span>

        </div>

      </div>

      {/* Description */}

      <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-8">

        <h2 className="mb-4 text-2xl font-semibold">
          Job Description
        </h2>

        <p className="leading-8 text-slate-300">
          {job.description}
        </p>

      </div>

      {/* Details */}

      <div className="grid gap-6 md:grid-cols-2">

        <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">

          <h3 className="mb-4 text-xl font-semibold">
            Job Information
          </h3>

          <div className="space-y-3">

            <p>
              <span className="text-slate-400">Company:</span>{" "}
              {job.company_name}
            </p>

            <p>
              <span className="text-slate-400">Location:</span>{" "}
              {job.location}
            </p>

            <p>
              <span className="text-slate-400">Package:</span>{" "}
              ₹{Number(job.salary_package).toLocaleString()}
            </p>

            <p>
              <span className="text-slate-400">Employment:</span>{" "}
              {job.employment_type}
            </p>

            <p>
              <span className="text-slate-400">Deadline:</span>{" "}
              {job.application_deadline}
            </p>

          </div>

        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-6">

          <h3 className="mb-4 text-xl font-semibold">
            Eligibility
          </h3>

          <div className="space-y-3">

            <p>
              <span className="text-slate-400">Minimum CGPA:</span>{" "}
              {job.minimum_cgpa}
            </p>

            <p>
              <span className="text-slate-400">Maximum Backlogs:</span>{" "}
              {job.maximum_backlogs}
            </p>

            <p>
              <span className="text-slate-400">Eligible Branches:</span>{" "}
              {job.eligible_branches?.join(", ")}
            </p>

            <p>
              <span className="text-slate-400">Graduation Year:</span>{" "}
              {job.eligible_graduation_years?.join(", ")}
            </p>

          </div>

        </div>

      </div>

      {/* Skills */}

      <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-8">

        <h2 className="mb-4 text-2xl font-semibold">
          Required Skills
        </h2>

        <div className="flex flex-wrap gap-3">

          {job.required_skills?.map((skill: string) => (
            <span
              key={skill}
              className="rounded-full bg-indigo-600/20 px-4 py-2 text-indigo-300"
            >
              {skill}
            </span>
          ))}

        </div>

      </div>

      {/* Documents */}

      <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-8">

        <h2 className="mb-4 text-2xl font-semibold">
          Required Documents
        </h2>

        <ul className="list-disc space-y-2 pl-6 text-slate-300">

          {job.required_documents?.map((doc: string) => (
            <li key={doc}>{doc}</li>
          ))}

        </ul>

      </div>

      {/* Instructions */}

      <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-8">

        <h2 className="mb-4 text-2xl font-semibold">
          Instructions
        </h2>

        <p className="text-slate-300">
          {job.application_instructions}
        </p>

      </div>

      {/* Apply */}

      <div className="flex justify-end">

<button
  disabled={applied}
  onClick={handleApply}
  className={`rounded-xl px-8 py-4 font-semibold transition ${
    applied
      ? "cursor-not-allowed bg-green-600"
      : "bg-gradient-to-r from-indigo-500 to-purple-500 hover:opacity-90"
  }`}
>
  {applied ? "Applied ✓" : "Apply Now"}
</button>

      </div>

      {/* Apply confirmation modal */}
      {showConfirm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ width: "min(480px, 100%)", background: "var(--bg-card)", border: "1px solid var(--border-primary)", borderRadius: "var(--radius-xl)", padding: 28 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>Confirm application</h2>
            <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 20 }}>
              Apply to <strong style={{ color: "var(--text-primary)" }}>{job.title}</strong> at <strong style={{ color: "var(--text-primary)" }}>{job.company_name}</strong>?
            </p>
            <div style={{ padding: "12px 14px", borderRadius: "var(--radius-md)", background: "var(--bg-tertiary)", fontSize: 13, color: "var(--text-secondary)", marginBottom: 20 }}>
              Attached resume: <strong style={{ color: "var(--text-primary)" }}>{resumeName}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button onClick={() => setShowConfirm(false)} style={{ padding: "9px 18px", borderRadius: "var(--radius-md)", border: "1px solid var(--border-primary)", background: "transparent", color: "var(--text-secondary)", fontWeight: 600, cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={confirmApply} disabled={applying} style={{ padding: "9px 18px", borderRadius: "var(--radius-md)", border: "none", background: "var(--accent-primary)", color: "#fff", fontWeight: 700, cursor: "pointer", opacity: applying ? 0.7 : 1 }}>
                {applying ? "Submitting…" : "Confirm & Apply"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}