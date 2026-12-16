import { supabase } from "@/lib/supabase/client";

/** A single scored job recommendation for the signed-in student. */
export interface RecommendedJob {
  job: JobRow;
  /** Overall match score as a percentage (0–100). */
  score: number;
  /** Short human-readable chips explaining why the job was recommended. */
  reasons: string[];
  /** student_profiles.id — used when logging the recommendation click. */
  studentId: string;
}

interface StudentProfileRow {
  id: string;
  user_id: string;
  cgpa: number | string | null;
  branch: string | null;
  graduation_year: number | string | null;
  active_backlogs: number | string | null;
  college_id?: string | null;
}

interface StudentSkillRow {
  skill_name: string | null;
}

interface JobRow {
  id: string;
  title: string;
  description: string | null;
  company_name: string | null;
  location: string | null;
  job_type: string | null;
  salary_package: number | string | null;
  application_deadline: string | null;
  minimum_cgpa: number | string | null;
  maximum_backlogs: number | string | null;
  eligible_branches: string[] | null;
  eligible_graduation_years: Array<string | number> | null;
  required_skills: string[] | null;
  status: string;
  deleted_at: string | null;
  college_id: string | null;
}

interface ApplicationRow {
  job_id: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function num(value: number | string | null | undefined, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Check hard eligibility rules. A student is never recommended a job they
 * cannot apply to, regardless of how well the softer signals score.
 */
function isEligible(profile: StudentProfileRow, job: JobRow): boolean {
  const cgpa = num(profile.cgpa);
  const minCgpa = num(job.minimum_cgpa, 0);
  if (minCgpa > 0 && cgpa < minCgpa) return false;

  const backlogs = num(profile.active_backlogs, 0);
  const maxBacklogs = job.maximum_backlogs;
  if (maxBacklogs !== null && maxBacklogs !== undefined && maxBacklogs !== "") {
    if (backlogs > num(maxBacklogs, Number.POSITIVE_INFINITY)) return false;
  }

  const branches = job.eligible_branches;
  if (Array.isArray(branches) && branches.length > 0) {
    const studentBranch = normalize(profile.branch ?? "");
    if (!studentBranch || !branches.some((b) => normalize(String(b)) === studentBranch)) {
      return false;
    }
  }

  const years = job.eligible_graduation_years;
  if (Array.isArray(years) && years.length > 0) {
    const studentYear = String(profile.graduation_year ?? "");
    if (!studentYear || !years.some((y) => String(y) === studentYear)) return false;
  }

  return true;
}

/**
 * Browser-side job recommendations for the currently signed-in student.
 * Fetches the profile, skills, published jobs and existing applications,
 * filters out ineligible/already-applied jobs, scores the rest and returns
 * the top five with a numeric score and reason chips.
 */
export async function getRecommendedJobs(): Promise<RecommendedJob[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: profileData, error: profileError } = await supabase
    .from("student_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError || !profileData) return [];

  const profile = profileData as StudentProfileRow;
  if (!profile.id) return [];

  // Load skills, published jobs and prior applications in parallel.
  const [skillsResult, jobsResult, applicationsResult] = await Promise.all([
    supabase.from("student_skills").select("skill_name").eq("student_id", profile.id),
    supabase
      .from("jobs")
      .select("*")
      .eq("status", "published")
      .is("deleted_at", null)
      .order("application_deadline", { ascending: true }),
    supabase.from("applications").select("job_id").eq("student_id", profile.id),
  ]);

  if (jobsResult.error || !jobsResult.data) return [];

  const studentSkills = ((skillsResult.data ?? []) as StudentSkillRow[])
    .map((row) => row.skill_name)
    .filter((skill): skill is string => typeof skill === "string" && skill.trim().length > 0)
    .map(normalize);

  const skillSet = new Set(studentSkills);
  const appliedJobIds = new Set(
    ((applicationsResult.data ?? []) as ApplicationRow[])
      .map((row) => row.job_id)
      .filter((id): id is string => typeof id === "string")
  );

  const studentCollege = profile.college_id ?? null;
  const now = Date.now();

  const scored: RecommendedJob[] = [];

  for (const rawJob of jobsResult.data as JobRow[]) {
    if (!rawJob || appliedJobIds.has(rawJob.id)) continue;

    // Tenant scoping: global jobs (no college) or jobs for the student's college.
    if (studentCollege && rawJob.college_id && rawJob.college_id !== studentCollege) {
      continue;
    }

    if (!isEligible(profile, rawJob)) continue;

    const cgpa = num(profile.cgpa);
    const minCgpa = num(rawJob.minimum_cgpa, 0);
    // Higher CGPA relative to the requirement scores better.
    const cgpaScore = minCgpa > 0 ? clamp(cgpa / minCgpa) : 1;

    const branches = rawJob.eligible_branches;
    const branchScore = Array.isArray(branches) && branches.length > 0 ? 1 : 0.6;

    const requiredSkills = Array.isArray(rawJob.required_skills) ? rawJob.required_skills : [];
    const matchedRequired = requiredSkills.filter((skill) =>
      skillSet.has(normalize(String(skill)))
    ).length;
    const requiredScore = requiredSkills.length > 0 ? matchedRequired / requiredSkills.length : 0;

    const description = normalize(rawJob.description ?? "");
    const descriptionHits = studentSkills.filter((skill) => description.includes(skill)).length;
    const descriptionScore = studentSkills.length > 0 ? descriptionHits / studentSkills.length : 0;
    const skillScore = clamp(0.7 * requiredScore + 0.3 * descriptionScore);

    let daysUntil = Number.POSITIVE_INFINITY;
    if (rawJob.application_deadline) {
      const deadline = new Date(rawJob.application_deadline).getTime();
      if (Number.isFinite(deadline)) daysUntil = (deadline - now) / DAY_MS;
    }
    // Future, nearer deadlines score higher; past deadlines score zero.
    const deadlineScore = Number.isFinite(daysUntil) && daysUntil >= 0 ? 1 / (1 + daysUntil / 7) : 0;

    const score = Math.round(
      (0.25 * cgpaScore + 0.25 * branchScore + 0.3 * skillScore + 0.2 * deadlineScore) * 100
    );

    const reasons: string[] = [];
    if (cgpaScore >= 0.85) reasons.push(`CGPA ${cgpa} meets requirement`);
    if (branchScore >= 1) reasons.push(`Branch: ${profile.branch || "your branch"}`);
    if (matchedRequired > 0) {
      reasons.push(`${matchedRequired} skill${matchedRequired > 1 ? "s" : ""} match`);
    }
    if (Number.isFinite(daysUntil) && daysUntil <= 7) {
      reasons.push("Closing soon");
    } else if (rawJob.application_deadline) {
      reasons.push(`Deadline ${new Date(rawJob.application_deadline).toLocaleDateString()}`);
    }

    scored.push({ job: rawJob, score, reasons, studentId: profile.id });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5);
}
