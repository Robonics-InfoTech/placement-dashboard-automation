/**
 * scripts/seed-demo-data.mjs
 *
 * Repairs and seeds demo data in the live Supabase project.
 *
 *  • Backfills student names, college/tenant links and job/offer fields.
 *  • Ensures a coherent DIT-DEMO dataset exists for searchable demo accounts:
 *      students, employer (TechCorp), college admin, committee, alumni, super admin.
 *  • Seeds jobs, a drive, applications, an offer, announcements, rules and
 *      notifications so every portal has something meaningful to show.
 *
 * Idempotent — safe to run repeatedly.
 *
 * Usage: node scripts/seed-demo-data.mjs
 */

import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");

const env = Object.fromEntries(
  readFileSync(envPath, "utf-8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = "Demo@1234";

if (!URL || !KEY) {
  console.error("❌  Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const DIT = "00000000-0000-0000-0000-000000000001";
const AUM = "6560e093-3bf1-4014-89b5-e951209144e5";
const VIT = "d5713314-7ffa-410a-9f4f-24d867974c5a";

const JOB_SWE = "11111111-1111-4111-8111-111111111111";
const JOB_DA = "22222222-2222-4222-8222-222222222222";
const DRIVE = "33333333-3333-4333-8333-333333333333";
const APP_1 = "44444444-4444-4444-8444-444444444441";
const APP_2 = "44444444-4444-4444-8444-444444444442";
const APP_3 = "44444444-4444-4444-8444-444444444443";
const APP_4 = "44444444-4444-4444-8444-444444444444";
const OFFER = "55555555-5555-4555-8555-555555555551";
const OFFER_2 = "55555555-5555-4555-8555-555555555552";
const DRIVE_JOB_1 = "66666666-6666-4666-8666-666666666661";
const DRIVE_JOB_2 = "66666666-6666-4666-8666-666666666662";
const RULE = "77777777-7777-4777-8777-777777777771";
const ANN_1 = "88888888-8888-4888-8888-888888888881";
const ANN_2 = "88888888-8888-4888-8888-888888888882";
const NOTIF_1 = "99999999-9999-4999-8999-999999999991";
const NOTIF_2 = "99999999-9999-4999-8999-999999999992";
const INFY_USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const INFY_EMP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const INFY_APPROVAL = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";

const headers = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};

async function get(table, query = "select=*") {
  const res = await fetch(`${URL}/rest/v1/${table}?${query}`, { headers });
  const text = await res.text();
  if (!res.ok) throw new Error(`GET ${table}: ${res.status} ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

async function upsert(table, row, onConflict = "id") {
  const res = await fetch(`${URL}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: "POST",
    headers: { ...headers, Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(Array.isArray(row) ? row : [row]),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`UPSERT ${table}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : [];
}

async function patch(table, query, body) {
  const res = await fetch(`${URL}/rest/v1/${table}?${query}`, {
    method: "PATCH",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PATCH ${table}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : [];
}

function step(label) {
  console.log(`\n▶ ${label}`);
}

async function main() {
  console.log("🌱  Repairing + seeding demo data\n");

  // ── 1. Backfill tenant_id on users ─────────────────────────────────────────
  step("Backfilling users.tenant_id from college_id");
  const users = await get("users", "select=id,email,full_name,role,college_id,tenant_id");
  let tenantFixes = 0;
  for (const u of users) {
    if (u.college_id && !u.tenant_id) {
      await patch("users", `id=eq.${u.id}`, { tenant_id: u.college_id });
      tenantFixes++;
    }
  }
  console.log(`   ${tenantFixes} user row(s) updated`);

  // ── 2. Backfill student names + tenant ─────────────────────────────────────
  step("Backfilling student_profiles.full_name / tenant_id");
  const students = await get(
    "student_profiles",
    "select=id,user_id,full_name,college_id,tenant_id,enrollment_number"
  );
  for (const s of students) {
    const owner = users.find((u) => u.id === s.user_id);
    const update = {};
    if (!s.full_name && owner?.full_name) update.full_name = owner.full_name;
    if (!s.tenant_id && s.college_id) update.tenant_id = s.college_id;
    if (Object.keys(update).length) {
      await patch("student_profiles", `id=eq.${s.id}`, update);
      console.log(`   ${s.enrollment_number} ← ${JSON.stringify(update)}`);
    }
  }

  // ── 3. Link employer profiles to their college + tenant ────────────────────
  step("Linking employer_profiles to college/tenant");
  const employers = await get(
    "employer_profiles",
    "select=id,user_id,company_name,college_id,tenant_id,approval_status,verified"
  );
  const approvals = await get("employer_approvals", "select=employer_id,college_id,status");
  const visibility = await get("job_college_visibility", "select=job_id,college_id,status");
  const jobs = await get("jobs", "select=id,title,employer_id,college_id,location");
  const drives = await get("placement_drives", "select=id,employer_id,college_id");

  const employerCollege = {};
  for (const e of employers) {
    const owner = users.find((u) => u.id === e.user_id);
    const approved = approvals.find((a) => a.employer_id === e.id && a.status === "approved");
    const college = e.college_id ?? approved?.college_id ?? owner?.college_id ?? (e.company_name.startsWith("TechCorp") ? DIT : null);
    employerCollege[e.id] = college;
    if (!college) continue;
    const update = { college_id: college, tenant_id: e.tenant_id ?? college };
    const isApproved = approvals.some((a) => a.employer_id === e.id && a.status === "approved");
    if (isApproved) update.approval_status = "approved";
    await patch("employer_profiles", `id=eq.${e.id}`, update);
    console.log(`   ${e.company_name.padEnd(28)} → college ${college.slice(0, 8)}`);
  }

  // ── 4. Backfill jobs.college_id from visibility or employer ────────────────
  step("Backfilling jobs.college_id");
  for (const j of jobs) {
    if (j.college_id) continue;
    const vis = visibility.find((v) => v.job_id === j.id);
    const college = vis?.college_id ?? employerCollege[j.employer_id];
    if (college) {
      await patch("jobs", `id=eq.${j.id}`, { college_id: college });
      console.log(`   ${j.title} → ${college.slice(0, 8)}`);
    }
  }

  // ── 5. Backfill placement_drives.college_id ────────────────────────────────
  step("Backfilling placement_drives.college_id");
  for (const d of drives) {
    if (d.college_id) continue;
    const job = jobs.find((j) => j.employer_id === d.employer_id);
    const vis = job ? visibility.find((v) => v.job_id === job.id) : null;
    const college = vis?.college_id ?? employerCollege[d.employer_id];
    if (college) {
      await patch("placement_drives", `id=eq.${d.id}`, { college_id: college });
      console.log(`   drive ${d.id.slice(0, 8)} → ${college.slice(0, 8)}`);
    }
  }

  // ── 6. Backfill offer role/location from the underlying job ────────────────
  step("Backfilling offers.role_confirmed / location");
  const offers = await get(
    "offers",
    "select=id,application_id,role_confirmed,location,applications(job_id)"
  );
  for (const o of offers) {
    if (o.role_confirmed && o.location) continue;
    const jobId = o.applications?.job_id;
    const job = jobs.find((j) => j.id === jobId);
    const update = {};
    if (!o.role_confirmed) update.role_confirmed = job?.title ?? "Graduate Role";
    if (!o.location) update.location = job?.location ?? "Bengaluru";
    await patch("offers", `id=eq.${o.id}`, update);
    console.log(`   offer ${o.id.slice(0, 8)} ← ${JSON.stringify(update)}`);
  }

  // ── 7. Locate the DIT demo actors ──────────────────────────────────────────
  step("Resolving DIT demo accounts");
  const techCorp = employers.find((e) => e.company_name.startsWith("TechCorp"));
  if (!techCorp) throw new Error("TechCorp employer profile not found");
  const arjunUser = users.find((u) => u.email === "arjun@demo.placementhub.in");
  const snehaUser = users.find((u) => u.email === "sneha@demo.placementhub.in");
  const adminUser = users.find((u) => u.email === "admin@iit.demo");
  const arjun = students.find((s) => s.user_id === arjunUser?.id);
  const sneha = students.find((s) => s.user_id === snehaUser?.id);
  if (!arjun || !sneha || !adminUser) throw new Error("Demo students/admin not found");

  // Make sure TechCorp college link is correct
  await patch("employer_profiles", `id=eq.${techCorp.id}`, {
    college_id: DIT,
    tenant_id: DIT,
    approval_status: "approved",
    verified: true,
  });

  // ── 8. Drive (created before jobs because jobs.drive_id references it) ─────
  step("Seeding placement drive");
  await upsert("placement_drives", {
    id: DRIVE,
    employer_id: techCorp.id,
    drive_name: "TechCorp Campus Drive 2027",
    drive_mode: "offline",
    drive_date: "2027-02-15T09:00:00Z",
    venue: "DIT Auditorium, Bengaluru",
    registration_deadline: "2027-02-10T23:59:59Z",
    status: "scheduled",
    college_id: DIT,
    max_students: 120,
    rounds_schedule: [
      { round: 1, name: "Aptitude + Coding", date: "2027-02-15" },
      { round: 2, name: "Technical Interview", date: "2027-02-16" },
      { round: 3, name: "HR Interview", date: "2027-02-17" },
    ],
  });
  console.log("   TechCorp Campus Drive 2027 (3 rounds)");

  // ── 9. Jobs ───────────────────────────────────────────────────────────────
  step("Seeding jobs");
  await upsert("jobs", [
    {
      id: JOB_SWE,
      employer_id: techCorp.id,
      title: "Software Engineer Trainee",
      job_type: "placement",
      employment_type: "full_time",
      description:
        "Join the TechCorp engineering team as a Software Engineer Trainee. You will build and ship full-stack features with React, Node.js and PostgreSQL, work with senior engineers, and rotate through our platform, mobile and data teams in your first year.",
      location: "Bengaluru",
      salary_package: 750000,
      currency: "INR",
      minimum_cgpa: 7.0,
      maximum_backlogs: 0,
      application_deadline: "2027-03-31T23:59:59Z",
      status: "published",
      company_name: "TechCorp Solutions",
      eligible_branches: ["CSE", "ECE", "IT"],
      eligible_graduation_years: [2025, 2026, 2027],
      required_skills: ["JavaScript", "React", "Node.js", "SQL"],
      required_documents: ["Resume", "Latest Marksheet"],
      application_instructions:
        "Keep your resume to one page. Shortlisted candidates will receive an online assessment link by email.",
      drive_id: DRIVE,
      college_id: DIT,
      ctc_min: 7,
      ctc_max: 9,
      openings: 5,
      selection_rounds: ["Online Assessment", "Technical Interview", "HR Interview"],
    },
    {
      id: JOB_DA,
      employer_id: techCorp.id,
      title: "Data Analyst Intern",
      job_type: "internship",
      employment_type: "internship",
      description:
        "A 6-month internship with the TechCorp analytics team. You will write SQL, build dashboards in Power BI, and help business teams make data-driven decisions. High performers receive a PPO.",
      location: "Remote",
      salary_package: 360000,
      currency: "INR",
      minimum_cgpa: 6.5,
      maximum_backlogs: 1,
      application_deadline: "2027-04-30T23:59:59Z",
      status: "published",
      company_name: "TechCorp Solutions",
      eligible_branches: ["CSE", "ECE", "IT", "Maths"],
      eligible_graduation_years: [2025, 2026, 2027],
      required_skills: ["SQL", "Excel", "Power BI", "Python"],
      required_documents: ["Resume"],
      application_instructions: "Attach a portfolio or GitHub link if available.",
      drive_id: null,
      college_id: DIT,
      ctc_min: 3,
      ctc_max: 3.6,
      openings: 3,
      selection_rounds: ["SQL Test", "Technical Interview"],
    },
  ]);
  console.log("   Software Engineer Trainee, Data Analyst Intern");

  // ── 10. Link jobs to the drive ────────────────────────────────────────────
  step("Linking drive_jobs");
  await upsert("drive_jobs", [
    { id: DRIVE_JOB_1, drive_id: DRIVE, job_id: JOB_SWE },
    { id: DRIVE_JOB_2, drive_id: DRIVE, job_id: JOB_DA },
  ]);
  console.log("   TechCorp Campus Drive 2027 (3 rounds)");

  // ── 10. Applications + offer ──────────────────────────────────────────────
  step("Seeding applications and an offer");
  await upsert("applications", [
    {
      id: APP_1,
      student_id: arjun.id,
      job_id: JOB_SWE,
      drive_id: DRIVE,
      application_status: "applied",
      current_round: 1,
      applied_at: new Date().toISOString(),
      updated_status_at: new Date().toISOString(),
    },
    {
      id: APP_2,
      student_id: sneha.id,
      job_id: JOB_SWE,
      drive_id: DRIVE,
      application_status: "shortlisted",
      current_round: 2,
      applied_at: new Date().toISOString(),
      updated_status_at: new Date().toISOString(),
    },
    {
      id: APP_3,
      student_id: sneha.id,
      job_id: JOB_DA,
      drive_id: null,
      application_status: "offer_extended",
      current_round: 3,
      applied_at: new Date().toISOString(),
      updated_status_at: new Date().toISOString(),
    },
    {
      id: APP_4,
      student_id: arjun.id,
      job_id: JOB_DA,
      drive_id: null,
      application_status: "offer_extended",
      current_round: 3,
      applied_at: new Date().toISOString(),
      updated_status_at: new Date().toISOString(),
    },
  ]);

  await upsert("offers", {
    id: OFFER,
    application_id: APP_3,
    employer_id: techCorp.id,
    student_id: sneha.id,
    offer_type: "placement",
    package_lpa: 7.5,
    joining_date: "2027-07-01",
    offer_status: "issued",
    role_confirmed: "Data Analyst",
    location: "Bengaluru",
    bond_clause: "12-month service agreement",
    offered_at: new Date().toISOString(),
  });

  await upsert("offers", {
    id: OFFER_2,
    application_id: APP_4,
    employer_id: techCorp.id,
    student_id: arjun.id,
    offer_type: "internship",
    package_lpa: 7.5,
    joining_date: "2027-07-01",
    offer_status: "issued",
    role_confirmed: "Data Analyst Intern",
    location: "Bengaluru",
    offered_at: new Date().toISOString(),
  });

  // Skills for the two DIT-DEMO students (profile strength + recommendations)
  await upsert("student_skills", [
    { id: 7000001, student_id: arjun.id, skill_name: "JavaScript", created_at: new Date().toISOString() },
    { id: 7000002, student_id: arjun.id, skill_name: "React", created_at: new Date().toISOString() },
    { id: 7000003, student_id: arjun.id, skill_name: "Node.js", created_at: new Date().toISOString() },
    { id: 7000004, student_id: arjun.id, skill_name: "SQL", created_at: new Date().toISOString() },
    { id: 7000005, student_id: sneha.id, skill_name: "SQL", created_at: new Date().toISOString() },
    { id: 7000006, student_id: sneha.id, skill_name: "Excel", created_at: new Date().toISOString() },
    { id: 7000007, student_id: sneha.id, skill_name: "Power BI", created_at: new Date().toISOString() },
    { id: 7000008, student_id: sneha.id, skill_name: "Python", created_at: new Date().toISOString() },
  ]);
  console.log("   Arjun + applied + offer; Sneha + shortlisted + offer; 8 skills");

  // ── 11. Placement rules ───────────────────────────────────────────────────
  step("Seeding placement rules");
  await upsert("placement_rules", {
    id: RULE,
    college_id: DIT,
    rule_name: "Placement Policy 2027",
    minimum_cgpa: 6.0,
    maximum_backlogs: 0,
    maximum_active_offers: 1,
    allow_internships: true,
    allow_dream_offer: true,
    allow_super_dream_offer: true,
    is_active: true,
    effective_from: "2026-08-01",
  });
  console.log("   Placement Policy 2027");

  // ── 12. Announcements ─────────────────────────────────────────────────────
  step("Seeding announcements");
  const now = new Date().toISOString();
  await upsert("announcements", [
    {
      id: ANN_1,
      tenant_id: DIT,
      author_id: adminUser.id,
      title: "TechCorp Campus Drive 2027 — Registrations Open",
      body:
        "TechCorp Solutions will visit campus on 15 Feb 2027 for the Software Engineer Trainee and Data Analyst Intern roles. Register before 10 Feb 2027. Minimum CGPA: 7.0 for SDE, 6.5 for the internship.",
      priority: "high",
      target_roles: ["student"],
      is_pinned: true,
      published_at: now,
    },
    {
      id: ANN_2,
      tenant_id: DIT,
      author_id: adminUser.id,
      title: "Resume Verification Deadline",
      body:
        "All final-year students must upload an updated one-page resume to the Documents section before 20 Jan 2027. Unverified resumes will not be forwarded to recruiters.",
      priority: "normal",
      target_roles: ["student"],
      is_pinned: false,
      published_at: now,
    },
  ]);
  console.log("   2 announcements");

  // ── 13. Notifications ─────────────────────────────────────────────────────
  step("Seeding notifications");
  await upsert("notifications", [
    {
      id: NOTIF_1,
      user_id: arjunUser.id,
      title: "Application received",
      message:
        "TechCorp Solutions received your application for Software Engineer Trainee. We will notify you when the recruiter reviews it.",
      notification_type: "application",
      link: "/student/applications",
      is_read: false,
      created_at: now,
    },
    {
      id: NOTIF_2,
      user_id: snehaUser.id,
      title: "Offer extended — TechCorp Solutions",
      message:
        "Congratulations! TechCorp Solutions has extended you an offer for Data Analyst (₹7.5 LPA). Review and respond from your offers page.",
      notification_type: "offer",
      link: "/student/offers",
      is_read: false,
      created_at: now,
    },
  ]);
  console.log("   2 notifications");

  // ── 14. Pending employer for the approval workflow ────────────────────────
  step("Seeding a pending employer (Infosys)");
  await upsert("users", {
    id: INFY_USER,
    email: "hr@infosys.demo",
    full_name: "Infosys HR",
    role: "employer",
    college_id: DIT,
    tenant_id: DIT,
    is_active: true,
  });
  await upsert("employer_profiles", {
    id: INFY_EMP,
    user_id: INFY_USER,
    company_name: "Infosys",
    industry: "IT Services",
    website: "https://infosys.demo",
    company_size: "10000+",
    contact_person: "Talent Acquisition",
    designation: "HR Lead",
    phone: "+91 80 4000 0000",
    verified: false,
    approval_status: "pending",
    college_id: DIT,
    tenant_id: DIT,
    hq_location: "Bengaluru",
  });
  await upsert("employer_approvals", {
    id: INFY_APPROVAL,
    employer_id: INFY_EMP,
    college_id: DIT,
    status: "pending",
    requested_at: now,
    remarks: "Awaiting placement-cell approval",
  });
  console.log("   Infosys pending approval");

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("\n✅  Done.\n");
  console.log("Demo logins (password: " + PASSWORD + ")");
  console.log("  student             arjun@demo.placementhub.in");
  console.log("  student             sneha@demo.placementhub.in");
  console.log("  employer            hr@techcorp.demo");
  console.log("  college_admin       admin@iit.demo");
  console.log("  placement_committee committee@iit.demo");
  console.log("  alumni              priya@demo.placementhub.in");
  console.log("  super_admin         superadmin@placementhub.in");
}

main().catch((e) => {
  console.error("\n❌", e.message);
  process.exit(1);
});
