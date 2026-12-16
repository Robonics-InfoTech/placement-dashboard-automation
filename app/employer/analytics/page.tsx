import { redirect } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import EmployerAnalytics, {
  type CampusPoint,
  type ConversionPoint,
  type JobApplicationPoint,
  type JobSeries,
  type JobTypePoint,
  type StatusPoint,
} from "@/components/analytics/EmployerAnalytics";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";

/* -------------------------------------------------------------------------- */
/* Row types (only the real columns we read)                                   */
/* -------------------------------------------------------------------------- */

interface JobRow {
  id: string;
  title: string | null;
  job_type: string | null;
  salary_package: number | null;
  college_id: string | null;
}
interface ApplicationRow {
  id: string;
  student_id: string;
  job_id: string;
  application_status: string | null;
  applied_at: string | null;
}
interface OfferRow {
  id: string;
  student_id: string;
  employer_id: string;
  package_lpa: number | null;
  offer_status: string | null;
  offered_at: string | null;
}
interface CollegeRow {
  id: string;
  name: string | null;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function pretty(value: string | null | undefined, fallback = "Unknown"): string {
  if (!value) return fallback;
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function jobTypeLabel(value: string | null | undefined): string {
  if (!value) return "Unspecified";
  if (value === "ppo") return "PPO";
  return pretty(value);
}

/** The last 6 calendar months as `YYYY-MM` keys, oldest first. */
function recentMonthKeys(count = 6): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

function monthKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
}

function isShortlisted(status: string | null | undefined): boolean {
  switch (status) {
    case "shortlisted":
    case "assessment":
    case "interview":
    case "selected":
    case "round_1":
    case "round_2":
    case "round_3":
    case "round_4":
    case "offer_extended":
    case "offer_accepted":
      return true;
    default:
      return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Page                                                                        */
/* -------------------------------------------------------------------------- */

export default async function EmployerAnalyticsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  // Resolve this employer's profile by user_id, then scope every query to it.
  const { data: profile } = await supabaseAdmin
    .from("employer_profiles")
    .select("id, company_name")
    .eq("user_id", user.id)
    .maybeSingle();

  const employerId = profile?.id ?? null;
  const companyName = profile?.company_name?.trim() || "Your Company";

  const jobs = employerId
    ? ((await supabaseAdmin
        .from("jobs")
        .select("id, title, job_type, salary_package, college_id")
        .eq("employer_id", employerId)
        .is("deleted_at", null)).data ?? [] as JobRow[])
    : ([] as JobRow[]);

  const jobIds = jobs.map((job) => job.id);

  const [applicationsRes, offersRes, collegesRes] = await Promise.all([
    employerId && jobIds.length > 0
      ? supabaseAdmin
          .from("applications")
          .select("id, student_id, job_id, application_status, applied_at")
          .in("job_id", jobIds)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as ApplicationRow[], error: null }),
    employerId
      ? supabaseAdmin
          .from("offers")
          .select("id, student_id, employer_id, package_lpa, offer_status, offered_at")
          .eq("employer_id", employerId)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as OfferRow[], error: null }),
    supabaseAdmin.from("colleges").select("id, name"),
  ]);

  const applications = (applicationsRes.data ?? []) as ApplicationRow[];
  const offers = (offersRes.data ?? []) as OfferRow[];
  const colleges = (collegesRes.data ?? []) as CollegeRow[];

  const jobById = new Map(jobs.map((job) => [job.id, job]));
  const collegeById = new Map(colleges.map((college) => [college.id, college]));

  /* Unique, readable series names for the job trend chart ------------------- */
  const jobLabels = new Map<string, string>();
  const usedLabels = new Set<string>();
  for (const job of jobs) {
    let base = job.title?.trim() || "Untitled job";
    if (base.length > 20) base = `${base.slice(0, 19)}…`;
    let label = base;
    let suffix = 2;
    while (usedLabels.has(label)) label = `${base} #${suffix++}`;
    usedLabels.add(label);
    jobLabels.set(job.id, label);
  }

  /* 1. Applications per job over time -------------------------------------- */
  const applicationsPerJob = new Map<string, number>();
  for (const application of applications) {
    applicationsPerJob.set(
      application.job_id,
      (applicationsPerJob.get(application.job_id) ?? 0) + 1
    );
  }
  const topJobIds = [...applicationsPerJob.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => id);

  const jobSeries: JobSeries[] = topJobIds.map((id) => ({
    job: jobLabels.get(id) ?? jobById.get(id)?.title ?? "Untitled job",
  }));

  const monthKeys = recentMonthKeys(6);
  const monthIndex = new Map(monthKeys.map((key, i) => [key, i]));
  const applicationsPerJobOverTime: JobApplicationPoint[] = monthKeys.map((key) => {
    const point: JobApplicationPoint = { month: monthLabel(key) };
    for (const series of jobSeries) point[series.job] = 0;
    return point;
  });

  for (const application of applications) {
    if (!jobIds.includes(application.job_id)) continue;
    const key = monthKey(application.applied_at);
    const i = key ? monthIndex.get(key) : undefined;
    const label = jobLabels.get(application.job_id);
    if (i === undefined || !label) continue;
    const current = Number(applicationsPerJobOverTime[i][label] ?? 0);
    applicationsPerJobOverTime[i][label] = current + 1;
  }

  /* 2. Shortlist → offer conversion ---------------------------------------- */
  const shortlisted = applications.filter((a) => isShortlisted(a.application_status)).length;
  const offersIssued = offers.length;
  const offersAccepted = offers.filter((o) => o.offer_status === "accepted").length;
  const conversion: ConversionPoint[] = [
    { stage: "Applied", count: applications.length },
    { stage: "Shortlisted", count: shortlisted },
    { stage: "Offers Issued", count: offersIssued },
    { stage: "Offers Accepted", count: offersAccepted },
  ];
  const conversionRates = {
    shortlistRate: percent(shortlisted, applications.length),
    shortlistToOffer: percent(offersIssued, shortlisted),
    offerAcceptance: percent(offersAccepted, offersIssued),
  };

  /* 3. Campus performance by college --------------------------------------- */
  // Attribute each student to the target college of their first application
  // for one of this employer's jobs; offers follow the same mapping.
  const studentCollege = new Map<string, string>();
  for (const application of applications) {
    const collegeId = jobById.get(application.job_id)?.college_id ?? "unassigned";
    if (!studentCollege.has(application.student_id)) {
      studentCollege.set(application.student_id, collegeId);
    }
  }

  const campusMap = new Map<
    string,
    { college: string; applications: number; shortlisted: number; offers: number }
  >();
  function campusEntry(collegeId: string) {
    const entry = campusMap.get(collegeId) ?? {
      college: collegeById.get(collegeId)?.name?.trim() || "Unassigned",
      applications: 0,
      shortlisted: 0,
      offers: 0,
    };
    campusMap.set(collegeId, entry);
    return entry;
  }

  for (const application of applications) {
    const collegeId = jobById.get(application.job_id)?.college_id ?? "unassigned";
    const entry = campusEntry(collegeId);
    entry.applications += 1;
    if (isShortlisted(application.application_status)) entry.shortlisted += 1;
  }
  for (const offer of offers) {
    const collegeId = studentCollege.get(offer.student_id) ?? "unassigned";
    campusEntry(collegeId).offers += 1;
  }
  const campuses: CampusPoint[] = [...campusMap.values()]
    .sort((a, b) => b.applications - a.applications)
    .slice(0, 12);

  /* 4 + 5. Offer status distribution and job type mix ---------------------- */
  function distribution<T>(
    rows: T[],
    get: (row: T) => string | null | undefined
  ): StatusPoint[] {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const key = pretty(get(row));
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count);
  }
  const offerStatuses = distribution(offers, (o) => o.offer_status);

  const jobTypeCounts = new Map<string, number>();
  for (const job of jobs) {
    const type = jobTypeLabel(job.job_type);
    jobTypeCounts.set(type, (jobTypeCounts.get(type) ?? 0) + 1);
  }
  const jobTypes: JobTypePoint[] = [...jobTypeCounts.entries()]
    .map(([type, count]) => ({ type, jobs: count }))
    .sort((a, b) => b.jobs - a.jobs);

  /* Summary ---------------------------------------------------------------- */
  const packages = offers
    .filter((offer) => offer.offer_status === "accepted")
    .map((offer) => Number(offer.package_lpa))
    .filter((value) => Number.isFinite(value) && value > 0);
  const summary = {
    totalJobs: jobs.length,
    totalApplications: applications.length,
    shortlisted,
    offersIssued,
    offersAccepted,
    avgPackage:
      packages.length > 0
        ? round2(packages.reduce((a, b) => a + b, 0) / packages.length)
        : 0,
  };

  return (
    <div>
      <PageHeader
        title="Analytics 📊"
        description={`Recruitment insights for ${companyName} — applications, conversions and offers.`}
      />
      <EmployerAnalytics
        companyName={companyName}
        jobSeries={jobSeries}
        applicationsPerJobOverTime={applicationsPerJobOverTime}
        conversion={conversion}
        conversionRates={conversionRates}
        campuses={campuses}
        offerStatuses={offerStatuses}
        jobTypes={jobTypes}
        summary={summary}
      />
    </div>
  );
}
