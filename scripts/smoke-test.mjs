/**
 * scripts/smoke-test.mjs
 *
 * End-to-end smoke test: signs in as each demo role against the live Supabase
 * project, then renders every portal route through a running Next.js server and
 * reports HTTP status + whether the page contains an error boundary.
 *
 * Usage:
 *   npm run dev            # in another terminal
 *   node scripts/smoke-test.mjs [http://localhost:3000]
 */

import { createServerClient } from "@supabase/ssr";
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

const BASE = process.argv[2] ?? "http://localhost:3000";
const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = "Demo@1234";

async function db(path) {
  const r = await fetch(`${URL}/rest/v1/${path}`, {
    headers: { apikey: SVC, Authorization: `Bearer ${SVC}` },
  });
  return r.json();
}

const jobs = await db("jobs?select=id,title,employer_id,status");
const employer = await db("employer_profiles?select=id,company_name,user_id");
const tech = employer.find((e) => e.company_name?.startsWith("TechCorp"));
const sweJob = jobs.find((j) => j.title === "Software Engineer Trainee") ?? jobs[0];

const ROLES = [
  {
    role: "student",
    email: "arjun@demo.placementhub.in",
    routes: [
      "/student/dashboard", "/student/jobs", `/student/jobs/${sweJob.id}`,
      "/student/applications", "/student/drives", "/student/interviews",
      "/student/offers", "/student/notifications", "/student/profile",
      "/student/documents", "/student/mentors", "/student/my-internships",
      "/student/feedback", "/student/getting-started", "/settings/account",
    ],
  },
  {
    role: "employer",
    email: "hr@techcorp.demo",
    routes: [
      "/employer/dashboard", "/employer/jobs", "/employer/jobs/new",
      "/employer/drives", "/employer/drives/new", "/employer/jobs/offers",
      "/employer/jobs/offers/new", "/employer/profile", "/employer/analytics",
      `/employer/jobs/${sweJob.id}/applicants`,
    ],
  },
  {
    role: "college_admin",
    email: "admin@iit.demo",
    routes: [
      "/college/dashboard", "/college/students", "/college/employers",
      "/college/employers/active", "/college/employers/pending",
      "/college/jobs", "/college/reports", "/college/announcements",
      "/college/calendar", "/college/settings/placement-rules",
    ],
  },
  {
    role: "placement_committee",
    email: "committee@iit.demo",
    routes: ["/committee/dashboard"],
  },
  {
    role: "super_admin",
    email: "superadmin@placementhub.in",
    routes: [
      "/admin/dashboard", "/admin/analytics", "/admin/audit-logs",
      "/admin/colleges", "/admin/users", "/admin/feedback",
    ],
  },
  {
    role: "alumni",
    email: "priya@demo.placementhub.in",
    routes: ["/alumni/dashboard", "/alumni/feedback"],
  },
];

const ERROR_MARKERS = [];

async function signIn(email) {
  const jar = new Map();
  const supabase = createServerClient(URL, ANON, {
    cookies: {
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`sign-in failed: ${error.message}`);
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

let passes = 0;
const failures = [];

for (const { role, email, routes } of ROLES) {
  console.log(`\n=== ${role} (${email}) ===`);
  let cookie;
  try {
    cookie = await signIn(email);
  } catch (err) {
    console.log(`  ✗ ${err.message}`);
    failures.push(`${role} sign-in: ${err.message}`);
    continue;
  }

  for (const route of routes) {
    try {
      const res = await fetch(`${BASE}${route}`, {
        headers: { Cookie: cookie },
        redirect: "manual",
      });
      const html = await res.text();
      const ok = res.status === 200;
      if (ok) {
        passes++;
        console.log(`  ✓ ${res.status} ${route}`);
      } else {
        const redirected = res.status >= 300 && res.status < 400;
        const where = redirected
          ? `→ ${res.headers.get("location")}`
          : html.includes("__next_error__")
            ? "[error boundary]"
            : "";
        console.log(`  ✗ ${res.status} ${route} ${where}`);
        failures.push(`${role} ${route}: ${res.status} ${where}`);
      }
    } catch (err) {
      console.log(`  ✗ ${route} fetch error: ${err.message}`);
      failures.push(`${role} ${route}: ${err.message}`);
    }
  }
}

console.log(`\n${passes} route(s) passed, ${failures.length} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(` - ${f}`);
  process.exit(1);
}
