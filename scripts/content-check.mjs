/**
 * scripts/content-check.mjs
 *
 * Companion to smoke-test.mjs. Signs in as each demo role, fetches the
 * portal pages and asserts that the seeded demo data is actually rendered
 * (not an empty shell / silently failed query).
 *
 * Usage:
 *   npx next start -p 3100   # in another terminal
 *   node scripts/content-check.mjs [http://localhost:3100]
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

const BASE = process.argv[2] ?? "http://localhost:3100";
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = "Demo@1234";

async function db(path) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    headers: { apikey: SVC, Authorization: `Bearer ${SVC}` },
  });
  return r.json();
}

async function signIn(email) {
  const jar = new Map();
  const supabase = createServerClient(URL_, ANON, {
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

const [jobs, employers, colleges] = await Promise.all([
  db("jobs?select=id,title,company_name,status"),
  db("employer_profiles?select=id,company_name,user_id"),
  db("colleges?select=id,name,code"),
]);

const swe = jobs.find((j) => /software engineer/i.test(j.title ?? ""));
const tech = employers.find((e) => /techcorp/i.test(e.company_name ?? ""));
const dit = colleges.find((c) => /^DIT/i.test(c.name ?? "") || c.code === "DIT");

if (!swe || !tech) {
  console.error("Seed data missing: expected a Software Engineer job and TechCorp employer");
  process.exit(2);
}

/** [email, route, [strings that must appear], [strings that must NOT appear]] */
const CHECKS = [
  // Server-rendered pages only — client pages load their data in the browser
  // and are covered by scripts/rls-check.mjs.
  ["hr@techcorp.demo", "/employer/dashboard", ["TechCorp"], []],
  ["hr@techcorp.demo", "/employer/drives", ["TechCorp"], []],
  ["hr@techcorp.demo", "/employer/profile", ["TechCorp"], []],
  ["hr@techcorp.demo", "/employer/analytics", ["Analytics"], []],
  ["arjun@demo.placementhub.in", "/settings/account", ["Account Settings"], []],
  ["admin@iit.demo", "/college/students", ["Arjun"], ["No students"]],
  ["admin@iit.demo", "/college/employers/active", ["TechCorp"], []],
  ["admin@iit.demo", "/college/employers/pending", ["Infosys"], []],
  ["admin@iit.demo", "/college/jobs", ["Software Engineer"], []],
  ["admin@iit.demo", "/college/announcements", ["Announcement"], []],
  ["admin@iit.demo", "/college/calendar", ["Calendar"], []],
  ["admin@iit.demo", "/college/reports", ["Placement"], []],
  ["committee@iit.demo", "/committee/dashboard", ["Demo Institute of Technology"], []],
  ["superadmin@placementhub.in", "/admin/dashboard", ["Total Colleges", "Demo Institute of Technology"], []],
  ["superadmin@placementhub.in", "/admin/analytics", ["Placement Velocity", "CTC Salary Bands"], []],
  ["superadmin@placementhub.in", "/admin/audit-logs", ["Audit Log"], []],
  ["superadmin@placementhub.in", "/admin/colleges", ["Demo Institute of Technology"], []],
  ["superadmin@placementhub.in", "/admin/users", ["Platform Admin"], []],
  ["superadmin@placementhub.in", "/admin/feedback", ["Feedback Inbox"], []],
];

const failures = [];
let passes = 0;
const cookieCache = new Map();

for (const [email, route, must, mustNot] of CHECKS) {
  let cookie = cookieCache.get(email);
  if (!cookie) {
    cookie = await signIn(email);
    cookieCache.set(email, cookie);
  }
  const res = await fetch(`${BASE}${route}`, { headers: { Cookie: cookie } });
  if (res.status !== 200) {
    console.log(`  ✗ ${route} → ${res.status}`);
    failures.push(`${email} ${route}: HTTP ${res.status}`);
    continue;
  }
  // Next.js escapes text in the RSC payload; decode the common entities.
  const html = (await res.text())
    .replace(/\\u0026/g, "&")
    .replace(/\\"/g, '"')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&");

  const missing = must.filter((s) => !html.includes(s));
  const leaked = mustNot.filter((s) => html.includes(s));
  if (missing.length === 0 && leaked.length === 0) {
    passes++;
    console.log(`  ✓ ${route}`);
  } else {
    const why = [
      missing.length ? `missing: ${missing.join(", ")}` : "",
      leaked.length ? `unexpected: ${leaked.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    console.log(`  ✗ ${route} (${why})`);
    failures.push(`${email} ${route}: ${why}`);
  }
}

console.log(`\n${passes} page(s) served expected data, ${failures.length} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(` - ${f}`);
  process.exit(1);
}
