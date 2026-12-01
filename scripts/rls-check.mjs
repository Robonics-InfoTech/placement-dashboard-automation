/**
 * scripts/rls-check.mjs
 *
 * Signs in as each demo user through the public (anon) Supabase client and
 * runs the same browser-side queries the client-component pages use. This
 * catches RLS / schema problems that SSR HTML checks cannot see.
 *
 * Usage: node scripts/rls-check.mjs
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  readFileSync(resolve(__dirname, "../.env.local"), "utf-8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = "Demo@1234";

const failures = [];
let passes = 0;

async function as(email) {
  const client = createClient(URL_, ANON, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

/** Runs a query and asserts it succeeded, optionally requiring >= min rows. */
async function expect(label, query, { min = 1 } = {}) {
  const { data, error } = await query;
  if (error) {
    console.log(`  ✗ ${label} :: ${error.message}`);
    failures.push(`${label}: ${error.message}`);
    return null;
  }
  const rows = Array.isArray(data) ? data.length : data ? 1 : 0;
  if (rows < min) {
    console.log(`  ✗ ${label} :: expected >=${min} row(s), got ${rows}`);
    failures.push(`${label}: expected >=${min} row(s), got ${rows}`);
    return null;
  }
  passes++;
  console.log(`  ✓ ${label} (${rows} row${rows === 1 ? "" : "s"})`);
  return data;
}

// ---------------------------------------------------------------- student
{
  const sb = await as("arjun@demo.placementhub.in");
  const { data: { user } } = await sb.auth.getUser();
  console.log(`\n=== student (arjun) ===`);

  const profile = await expect(
    "student_profiles (self)",
    sb.from("student_profiles").select("*").eq("user_id", user.id).maybeSingle()
  );

  const jobs = await expect(
    "jobs (published, visible)",
    sb.from("jobs").select("*").eq("status", "published").is("deleted_at", null).order("application_deadline", { ascending: true })
  );
  if (jobs) {
    const hasTech = jobs.some((j) => /techcorp/i.test(j.company_name ?? ""));
    if (hasTech) { passes++; console.log("  ✓ TechCorp job visible to student"); }
    else { failures.push("TechCorp job not visible to student"); console.log("  ✗ TechCorp job NOT visible"); }
  }

  if (profile) {
    await expect(
      "applications (own, with job embed)",
      sb.from("applications").select("*, jobs(title, company_name)").eq("student_id", profile.id)
    );
    await expect(
      "offers (own, app→job embed)",
      sb.from("offers").select("*, applications(*, jobs(*))").eq("student_id", profile.id)
    );
    await expect(
      "student_skills (own)",
      sb.from("student_skills").select("id").eq("student_id", profile.id)
    );
  }

  await expect(
    "placement_drives + drive_jobs",
    sb.from("placement_drives").select("*, companies:employer_profiles(company_name, industry, logo_url), drive_jobs(job_id)").gte("drive_date", "2020-01-01")
  );
  await expect("notifications", sb.from("notifications").select("*").eq("user_id", user.id));
  await expect("feedback (own)", sb.from("feedback").select("*").eq("user_id", user.id), { min: 0 });
  await expect("documents (own)", sb.from("documents").select("*").eq("user_id", user.id), { min: 0 });

  // Applying to a job must work end-to-end through RLS.
  const target = (jobs ?? []).find((j) => /software engineer/i.test(j.title ?? ""));
  if (target && profile) {
    const { error: applyErr } = await sb.from("applications").upsert(
      { job_id: target.id, student_id: profile.id, application_status: "applied" },
      { onConflict: "job_id,student_id" }
    );
    if (applyErr) {
      console.log(`  ✗ apply to job :: ${applyErr.message}`);
      failures.push(`apply to job: ${applyErr.message}`);
    } else {
      passes++;
      console.log("  ✓ apply to job");
    }
  }
}

// --------------------------------------------------------------- employer
{
  const sb = await as("hr@techcorp.demo");
  const { data: { user } } = await sb.auth.getUser();
  console.log(`\n=== employer (techcorp) ===`);

  const emp = await expect(
    "employer_profiles (self)",
    sb.from("employer_profiles").select("*").eq("user_id", user.id).maybeSingle()
  );

  const jobs = await expect(
    "jobs (own employer)",
    sb.from("jobs").select("*").eq("employer_id", emp?.id)
  );
  const jobIds = (jobs ?? []).map((j) => j.id);

  await expect(
    "applications (own jobs, embeds)",
    sb.from("applications").select("*, jobs(title), student_profiles(full_name)").in("job_id", jobIds)
  );
  await expect(
    "placement_drives (own)",
    sb.from("placement_drives").select("*").eq("employer_id", emp?.id)
  );
  await expect(
    "offers (own, student embed)",
    sb.from("offers").select("id, role_confirmed, package_lpa, offer_status, student_profiles(full_name)").eq("employer_id", emp?.id),
    { min: 0 }
  );
}

// ---------------------------------------------------------- college admin
{
  const sb = await as("admin@iit.demo");
  const { data: { user } } = await sb.auth.getUser();
  console.log(`\n=== college admin ===`);

  const { data: profile } = await sb.from("users").select("*").eq("id", user.id).maybeSingle();
  const collegeId = profile?.college_id;
  console.log(`  · college_id = ${collegeId}`);

  await expect("users (self)", sb.from("users").select("id, role, college_id, full_name").eq("id", user.id).maybeSingle());
  await expect("colleges (read)", sb.from("colleges").select("id, name, code"), { min: 1 });
  await expect("student_profiles (college)", sb.from("student_profiles").select("*").eq("college_id", collegeId));
  await expect("employer_profiles (college)", sb.from("employer_profiles").select("*").eq("college_id", collegeId));
  await expect("jobs (college)", sb.from("jobs").select("*").eq("college_id", collegeId));
  await expect("offers (college students)", sb.from("offers").select("*"), { min: 0 });
}

// ------------------------------------------------------------- committee
{
  const sb = await as("committee@iit.demo");
  console.log(`\n=== committee ===`);
  const { data: member } = await sb.from("committee_members").select("college_id").maybeSingle();
  const collegeId = member?.college_id ?? "00000000-0000-0000-0000-000000000001";
  await expect("student_profiles (college)", sb.from("student_profiles").select("id").eq("college_id", collegeId));
  await expect("applications (college)", sb.from("applications").select("id, application_status").limit(10), { min: 0 });
  await expect("employer_profiles (college)", sb.from("employer_profiles").select("id").eq("college_id", collegeId));
}

// ------------------------------------------------------------- alumni
{
  const sb = await as("priya@demo.placementhub.in");
  console.log(`\n=== alumni ===`);
  await expect("alumni_jobs", sb.from("alumni_jobs").select("id, title, location, job_type, deadline, employer_profiles(company_name, industry)"), { min: 0 });
  await expect("alumni_profiles (self)", sb.from("alumni_profiles").select("*"), { min: 0 });
}

// ------------------------------------------------------------- super admin
{
  const sb = await as("superadmin@placementhub.in");
  console.log(`\n=== super admin ===`);
  await expect("colleges", sb.from("colleges").select("*"), { min: 4 });
  await expect("users", sb.from("users").select("*"), { min: 7 });
  await expect("employer_profiles", sb.from("employer_profiles").select("*"));
  await expect("student_profiles", sb.from("student_profiles").select("*"));
  await expect("jobs", sb.from("jobs").select("*"));
  await expect("feedback (open)", sb.from("feedback").select("*").eq("status", "open"), { min: 0 });
}

// ------------------------------------------------------------- storage
{
  console.log(`\n=== storage buckets ===`);
  const r = await fetch(`${URL_}/storage/v1/bucket`, {
    headers: { apikey: SVC, Authorization: `Bearer ${SVC}` },
  });
  const buckets = r.ok ? await r.json() : [];
  const names = new Set((buckets ?? []).map((b) => b.id));
  for (const need of ["documents", "resumes", "marksheets", "certifications", "profile-photos", "offer-letters", "logos"]) {
    if (names.has(need)) { passes++; console.log(`  ✓ bucket ${need}`); }
    else { failures.push(`bucket missing: ${need}`); console.log(`  ✗ bucket ${need} MISSING`); }
  }
}

console.log(`\n${passes} check(s) passed, ${failures.length} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(` - ${f}`);
  process.exit(1);
}
