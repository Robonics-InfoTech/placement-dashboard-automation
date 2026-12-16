import { redirect } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import AdminAnalytics, {
  type BranchPoint,
  type CollegePoint,
  type FunnelPoint,
  type RecruiterPoint,
  type SalaryBandPoint,
  type StatusPoint,
  type VelocityPoint,
  type VolumePoint,
} from "@/components/analytics/AdminAnalytics";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/server";

/* -------------------------------------------------------------------------- */
/* Row types (only the real columns we read)                                   */
/* -------------------------------------------------------------------------- */

interface StudentRow {
  id: string;
  full_name: string | null;
  branch: string | null;
  cgpa: number | null;
  placement_status: string | null;
  college_id: string | null;
}
interface OfferRow {
  id: string;
  student_id: string;
  employer_id: string;
  package_lpa: number | null;
  offer_status: string | null;
  offered_at: string | null;
}
interface EmployerRow {
  id: string;
  company_name: string | null;
  college_id: string | null;
}
interface ApplicationRow {
  id: string;
  student_id: string;
  job_id: string;
  application_status: string | null;
  applied_at: string | null;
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

function pretty(value: string | null | undefined, fallback = "Unknown"): string {
  if (!value) return fallback;
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** The last 12 calendar months as `YYYY-MM` keys, oldest first. */
function recentMonthKeys(count = 12): string[] {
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

/** Rank an application status for the unplaced-student funnel. */
function funnelRank(status: string | null | undefined): number {
  switch (status) {
    case "offer_declined":
      return 4; // Declined
    case "selected":
    case "shortlisted":
    case "assessment":
    case "interview":
    case "round_1":
    case "round_2":
    case "round_3":
    case "round_4":
    case "offer_extended":
      return 3; // Shortlisted / in progress
    case "applied":
      return 2; // Applied
    case "rejected":
    case "withdrawn":
    case "offer_accepted":
      return 1; // No offer
    default:
      return 1;
  }
}

/* -------------------------------------------------------------------------- */
/* Page                                                                        */
/* -------------------------------------------------------------------------- */

export default async function AdminAnalyticsPage() {
  // Super admins see platform-wide data; there is no college scope to apply.
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const [studentsRes, offersRes, employersRes, applicationsRes, collegesRes] =
    await Promise.all([
      supabaseAdmin
        .from("student_profiles")
        .select("id, full_name, branch, cgpa, placement_status, college_id")
        .is("deleted_at", null),
      supabaseAdmin
        .from("offers")
        .select("id, student_id, employer_id, package_lpa, offer_status, offered_at")
        .is("deleted_at", null),
      supabaseAdmin
        .from("employer_profiles")
        .select("id, company_name, college_id")
        .is("deleted_at", null),
      supabaseAdmin
        .from("applications")
        .select("id, student_id, job_id, application_status, applied_at")
        .is("deleted_at", null),
      supabaseAdmin.from("colleges").select("id, name"),
    ]);

  const students = (studentsRes.data ?? []) as StudentRow[];
  const offers = (offersRes.data ?? []) as OfferRow[];
  const employers = (employersRes.data ?? []) as EmployerRow[];
  const applications = (applicationsRes.data ?? []) as ApplicationRow[];
  const colleges = (collegesRes.data ?? []) as CollegeRow[];

  const acceptedOffers = offers.filter((offer) => offer.offer_status === "accepted");
  const placedStudents = students.filter((s) => s.placement_status === "placed");
  const monthKeys = recentMonthKeys(12);
  const monthIndex = new Map(monthKeys.map((key, i) => [key, i]));

  /* 1. Placement velocity + 8. Monthly application volume ------------------ */
  const velocityByMonth = monthKeys.map(() => ({ placements: 0, offers: 0 }));
  const volumeByMonth = monthKeys.map(() => ({ applications: 0 }));

  for (const offer of offers) {
    const key = monthKey(offer.offered_at);
    const i = key ? monthIndex.get(key) : undefined;
    if (i === undefined) continue;
    velocityByMonth[i].offers += 1;
    if (offer.offer_status === "accepted") velocityByMonth[i].placements += 1;
  }
  for (const application of applications) {
    const key = monthKey(application.applied_at);
    const i = key ? monthIndex.get(key) : undefined;
    if (i === undefined) continue;
    volumeByMonth[i].applications += 1;
  }

  const velocity: VelocityPoint[] = monthKeys.map((key, i) => ({
    month: monthLabel(key),
    ...velocityByMonth[i],
  }));
  const applicationVolume: VolumePoint[] = monthKeys.map((key, i) => ({
    month: monthLabel(key),
    ...volumeByMonth[i],
  }));

  /* 2. CTC salary bands ---------------------------------------------------- */
  const bands = [
    { band: "< 3 LPA", min: -Infinity, max: 3 },
    { band: "3–5 LPA", min: 3, max: 5 },
    { band: "5–8 LPA", min: 5, max: 8 },
    { band: "8–12 LPA", min: 8, max: 12 },
    { band: "12+ LPA", min: 12, max: Infinity },
  ];
  const validPackages = acceptedOffers
    .map((offer) => Number(offer.package_lpa))
    .filter((value) => Number.isFinite(value) && value > 0);
  const salaryBands: SalaryBandPoint[] = bands.map(({ band, min, max }) => ({
    band,
    offers: validPackages.filter((value) => value >= min && value < max).length,
  }));

  /* 3. Top 10 recruiters by hires ------------------------------------------ */
  const employerById = new Map(employers.map((e) => [e.id, e]));
  const recruiterMap = new Map<string, { company: string; hires: number; packages: number[] }>();
  for (const offer of acceptedOffers) {
    const company =
      employerById.get(offer.employer_id)?.company_name?.trim() || "Unknown employer";
    const entry = recruiterMap.get(offer.employer_id) ?? {
      company,
      hires: 0,
      packages: [],
    };
    entry.hires += 1;
    const value = Number(offer.package_lpa);
    if (Number.isFinite(value) && value > 0) entry.packages.push(value);
    recruiterMap.set(offer.employer_id, entry);
  }
  const topRecruiters: RecruiterPoint[] = [...recruiterMap.values()]
    .map((entry) => ({
      company: entry.company,
      hires: entry.hires,
      avgPackage:
        entry.packages.length > 0
          ? round2(entry.packages.reduce((a, b) => a + b, 0) / entry.packages.length)
          : 0,
    }))
    .sort((a, b) => b.hires - a.hires)
    .slice(0, 10);

  /* 4. Branch placement rate ----------------------------------------------- */
  const branchMap = new Map<string, { total: number; placed: number }>();
  for (const student of students) {
    const branch = student.branch?.trim() || "Unassigned";
    const entry = branchMap.get(branch) ?? { total: 0, placed: 0 };
    entry.total += 1;
    if (student.placement_status === "placed") entry.placed += 1;
    branchMap.set(branch, entry);
  }
  const branches: BranchPoint[] = [...branchMap.entries()]
    .map(([branch, entry]) => ({
      branch,
      total: entry.total,
      placed: entry.placed,
      rate: entry.total > 0 ? Math.round((entry.placed / entry.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  /* 5. Unplaced funnel ----------------------------------------------------- */
  const placedIds = new Set(placedStudents.map((s) => s.id));
  const applicationsByStudent = new Map<string, ApplicationRow[]>();
  for (const application of applications) {
    const list = applicationsByStudent.get(application.student_id) ?? [];
    list.push(application);
    applicationsByStudent.set(application.student_id, list);
  }
  const stageForRank: Record<number, string> = {
    1: "No Offer",
    2: "Applied",
    3: "Shortlisted",
    4: "Declined",
  };
  const funnelOrder = ["Applied", "Shortlisted", "No Offer", "Declined"];
  const funnelCounts = new Map(funnelOrder.map((stage) => [stage, 0]));
  for (const student of students) {
    if (placedIds.has(student.id)) continue;
    let maxRank = 1; // students who never applied fall into "No Offer"
    for (const application of applicationsByStudent.get(student.id) ?? []) {
      maxRank = Math.max(maxRank, funnelRank(application.application_status));
    }
    const stage = stageForRank[maxRank] ?? "No Offer";
    funnelCounts.set(stage, (funnelCounts.get(stage) ?? 0) + 1);
  }
  const funnel: FunnelPoint[] = funnelOrder.map((stage) => ({
    stage,
    students: funnelCounts.get(stage) ?? 0,
  }));

  /* 6. College-wise placement rate ---------------------------------------- */
  const collegeById = new Map(colleges.map((c) => [c.id, c]));
  const collegeMap = new Map<
    string,
    { college: string; total: number; placed: number }
  >();
  for (const student of students) {
    const id = student.college_id ?? "unassigned";
    const entry = collegeMap.get(id) ?? {
      college: collegeById.get(id)?.name?.trim() || "Unassigned",
      total: 0,
      placed: 0,
    };
    entry.total += 1;
    if (student.placement_status === "placed") entry.placed += 1;
    collegeMap.set(id, entry);
  }
  const collegesData: CollegePoint[] = [...collegeMap.values()]
    .map((entry) => ({
      college: entry.college,
      total: entry.total,
      placed: entry.placed,
      rate: entry.total > 0 ? Math.round((entry.placed / entry.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  /* 7 + 9. Status distributions ------------------------------------------- */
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
  const placementStatuses = distribution(students, (s) => s.placement_status);

  /* Summary ---------------------------------------------------------------- */
  const avgPackage =
    validPackages.length > 0
      ? round2(validPackages.reduce((a, b) => a + b, 0) / validPackages.length)
      : 0;
  const summary = {
    totalStudents: students.length,
    placedStudents: placedStudents.length,
    placementRate:
      students.length > 0
        ? Math.round((placedStudents.length / students.length) * 100)
        : 0,
    totalOffers: offers.length,
    acceptedOffers: acceptedOffers.length,
    totalApplications: applications.length,
    avgPackage,
    colleges: colleges.length,
  };

  return (
    <div>
      <PageHeader
        title="Analytics 📊"
        description="Platform-wide placement insights across all colleges, employers and students."
      />
      <AdminAnalytics
        velocity={velocity}
        salaryBands={salaryBands}
        topRecruiters={topRecruiters}
        branches={branches}
        funnel={funnel}
        colleges={collegesData}
        offerStatuses={offerStatuses}
        placementStatuses={placementStatuses}
        applicationVolume={applicationVolume}
        summary={summary}
      />
    </div>
  );
}
