import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * POST /api/auth/login
 *
 * Rate-limited sign-in. Failed attempts are recorded in `audit_logs` so a
 * repeated wrong password for one email temporarily locks that account.
 * A successful sign-in writes the Supabase auth cookies through the cookie
 * store so the browser (and middleware) sees the new session.
 */

interface LoginApiResponse {
  success: boolean;
  message: string;
  role?: string;
}

const WINDOW_MINUTES = 10;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKED_MESSAGE = "Account temporarily locked. Try again in 10 minutes.";
// audit_logs.entity_id is a UUID column. Failed logins have no user id yet, so
// they are grouped under a nil UUID with the email recorded in `notes`.
const FAILED_LOGIN_ENTITY_ID = "00000000-0000-0000-0000-000000000000";

export async function POST(req: NextRequest): Promise<NextResponse<LoginApiResponse>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request body." },
      { status: 400 }
    );
  }

  const b = (body ?? {}) as Record<string, unknown>;
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b.password === "string" ? b.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { success: false, message: "Email and password are required." },
      { status: 422 }
    );
  }

  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null;

  // ── 1. Rate limit check (last N minutes of failed logins for this email) ──
  const cutoff = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const { count, error: countError } = await supabaseAdmin
    .from("audit_logs")
    .select("id", { count: "exact", head: true })
    .eq("action", "login_failed")
    .eq("entity_name", "auth")
    .eq("entity_id", FAILED_LOGIN_ENTITY_ID)
    .ilike("notes", `%${email}%`)
    .gte("created_at", cutoff);

  if (countError) {
    console.error("[login] failed-attempt count error:", countError.message);
  } else if ((count ?? 0) >= MAX_FAILED_ATTEMPTS) {
    return NextResponse.json({ success: false, message: LOCKED_MESSAGE }, { status: 429 });
  }

  // ── 2. Sign in with a cookie-bound server client ──────────────────────────
  const cookieStore = await cookies();
  const responseHeaders: Record<string, string> = {};
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll().map(({ name, value }) => ({ name, value }));
        },
        setAll(cookiesToSet, headers) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch (err) {
            console.error("[login] unable to persist auth cookies:", err);
          }
          // Do not let a CDN/reverse proxy cache a response that sets cookies.
          Object.assign(responseHeaders, headers);
        },
      },
    }
  );

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    const message = error?.message ?? "Invalid email or password.";

    const { error: auditError } = await supabaseAdmin.from("audit_logs").insert({
      action: "login_failed",
      entity_name: "auth",
      entity_id: FAILED_LOGIN_ENTITY_ID,
      notes: `${email}: ${message}`,
      ip_address: ipAddress,
      user_id: null,
    });
    if (auditError) {
      console.error("[login] failed-login audit error:", auditError.message);
    }

    return NextResponse.json(
      { success: false, message },
      { status: 401, headers: responseHeaders }
    );
  }

  const role =
    typeof data.user.user_metadata?.role === "string"
      ? data.user.user_metadata.role
      : undefined;

  const { error: auditError } = await supabaseAdmin.from("audit_logs").insert({
    action: "login_success",
    entity_name: "auth",
    entity_id: data.user.id,
    user_id: data.user.id,
    ip_address: ipAddress,
    notes: role ? `Signed in as ${role}` : "Signed in",
  });
  if (auditError) {
    console.error("[login] successful-login audit error:", auditError.message);
  }

  return NextResponse.json(
    { success: true, message: "Signed in successfully.", role },
    { status: 200, headers: responseHeaders }
  );
}
