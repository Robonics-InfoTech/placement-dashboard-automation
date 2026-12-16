import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, getServerSupabase } from "@/lib/auth/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { ROLE_LABELS, type UserRole } from "@/types/auth";
import { CalendarDays, Mail, ShieldCheck, UserRound } from "lucide-react";

/**
 * Account settings. This is a Server Component so display-name writes can be
 * performed through Server Actions (browser Supabase + service-role users row)
 * without shipping the admin key to the client.
 */

interface SearchParams {
  [key: string]: string | string[] | undefined;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function errorRedirect(message: string): never {
  redirect(`/settings/account?status=error&message=${encodeURIComponent(message)}`);
}

// ── Server actions ────────────────────────────────────────────────────────────

async function updateDisplayName(formData: FormData) {
  "use server";

  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const fullName = String(formData.get("full_name") ?? "").trim();
  if (!fullName || fullName.length > 100) {
    errorRedirect("Enter a display name of 100 characters or fewer.");
  }

  const supabase = await getServerSupabase();

  // Keep the auth identity and the application-level users row in sync.
  const { error: authError } = await supabase.auth.updateUser({
    data: { full_name: fullName },
  });
  if (authError) {
    errorRedirect(authError.message || "Could not update your display name.");
  }

  const { error: dbError } = await supabaseAdmin
    .from("users")
    .update({ full_name: fullName })
    .eq("id", user.id);
  if (dbError) {
    console.error("[settings] users.full_name update error:", dbError.message);
    errorRedirect("Your name was saved, but the profile record could not be updated.");
  }

  redirect("/settings/account?status=name-updated");
}

async function changePassword(formData: FormData) {
  "use server";

  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const currentPassword = String(formData.get("current_password") ?? "");
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!currentPassword) {
    errorRedirect("Enter your current password.");
  }
  if (newPassword.length < 6) {
    errorRedirect("New password must be at least 6 characters.");
  }
  if (newPassword !== confirmPassword) {
    errorRedirect("New passwords do not match.");
  }
  if (!user.email) {
    errorRedirect("Unable to verify your account email. Please contact support.");
  }

  // Re-authenticate with the supplied current password before changing it.
  const { data, error: verifyError } = await supabaseAdmin.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (verifyError || !data.user || data.user.id !== user.id) {
    errorRedirect("Your current password is incorrect.");
  }

  const supabase = await getServerSupabase();
  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (updateError) {
    errorRedirect(updateError.message || "Could not change your password.");
  }

  redirect("/settings/account?status=password-updated");
}

// ── Small presentational helpers ─────────────────────────────────────────────

function InlineAlert({ tone, children }: { tone: "success" | "error"; children: ReactNode }) {
  const isSuccess = tone === "success";
  return (
    <div
      role={isSuccess ? "status" : "alert"}
      style={{
        padding: "12px 16px",
        borderRadius: "var(--radius-md)",
        background: isSuccess ? "var(--success-light)" : "var(--error-light)",
        color: isSuccess ? "var(--success-text)" : "var(--error-text)",
        fontSize: 13,
        fontWeight: 600,
      }}
    >
      {children}
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 0",
        borderBottom: "1px solid var(--border-primary)",
      }}
    >
      <span style={{ color: "var(--text-muted)", display: "flex" }}>{icon}</span>
      <span style={{ fontSize: 13, color: "var(--text-secondary)", width: 140, flexShrink: 0 }}>
        {label}
      </span>
      <span style={{ fontSize: 14, color: "var(--text-primary)", fontWeight: 600 }}>{value}</span>
    </div>
  );
}

const fieldLabelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  color: "var(--text-primary)",
  marginBottom: 6,
};

const fieldStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: "var(--radius-md)",
  border: "1px solid var(--border-primary)",
  background: "var(--bg-primary)",
  color: "var(--text-primary)",
  fontSize: 14,
  fontFamily: "var(--font-sans)",
  outline: "none",
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function AccountSettingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const status = firstParam(params.status);
  const message = firstParam(params.message);

  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabaseAdmin
    .from("users")
    .select("full_name, email, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  const rawRole =
    (profile?.role as string | null) ??
    (typeof user.user_metadata?.role === "string" ? user.user_metadata.role : undefined);
  const role: UserRole =
    rawRole && Object.prototype.hasOwnProperty.call(ROLE_LABELS, rawRole)
      ? (rawRole as UserRole)
      : "student";

  const displayName =
    (profile?.full_name as string | null) ??
    (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : undefined) ??
    user.email?.split("@")[0] ??
    "User";
  const email = user.email ?? (profile?.email as string | undefined) ?? "—";
  const createdAt = user.created_at ?? (profile?.created_at as string | undefined);
  const joinedDate = createdAt
    ? new Date(createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "—";
  const orgName =
    typeof user.user_metadata?.college_name === "string"
      ? user.user_metadata.college_name
      : undefined;

  return (
    <AppShell role={role} userName={displayName} userEmail={email} orgName={orgName}>
      <div style={{ padding: "0 0 32px" }}>
        <PageHeader
          title="Account Settings"
          description="Manage your account details and sign-in security."
        />

        <div
          style={{
            padding: "20px 28px 0",
            display: "flex",
            flexDirection: "column",
            gap: 16,
            maxWidth: 760,
          }}
        >
          {status === "name-updated" && <InlineAlert tone="success">Display name updated successfully.</InlineAlert>}
          {status === "password-updated" && <InlineAlert tone="success">Password changed successfully.</InlineAlert>}
          {status === "error" && message && <InlineAlert tone="error">{message}</InlineAlert>}

          {/* Account overview */}
          <Card>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: "0 0 4px" }}>
              Account details
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 12px" }}>
              Information associated with your PlacementHub account.
            </p>
            <DetailRow icon={<UserRound size={16} />} label="Display name" value={displayName} />
            <DetailRow icon={<Mail size={16} />} label="Email address" value={email} />
            <DetailRow icon={<ShieldCheck size={16} />} label="Role" value={ROLE_LABELS[role]} />
            <DetailRow
              icon={<CalendarDays size={16} />}
              label="Registered on"
              value={joinedDate}
            />
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 12 }}>
              Your email address and role are managed by the platform administrator.
            </div>
          </Card>

          {/* Display name */}
          <Card>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: "0 0 4px" }}>
              Display name
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 16px" }}>
              This name is shown across the dashboard to other users.
            </p>
            <form action={updateDisplayName} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label htmlFor="display-name" style={fieldLabelStyle}>
                  Full name
                </label>
                <input
                  id="display-name"
                  name="full_name"
                  type="text"
                  defaultValue={displayName}
                  maxLength={100}
                  required
                  className="focus-ring"
                  style={fieldStyle}
                />
              </div>
              <div>
                <Button type="submit" id="btn-update-name">
                  Save display name
                </Button>
              </div>
            </form>
          </Card>

          {/* Change password */}
          <Card>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", margin: "0 0 4px" }}>
              Change password
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 16px" }}>
              Confirm your current password, then choose a new one (at least 6 characters).
            </p>
            <form action={changePassword} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label htmlFor="current-password" style={fieldLabelStyle}>
                  Current password
                </label>
                <input
                  id="current-password"
                  name="current_password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="focus-ring"
                  style={fieldStyle}
                />
              </div>
              <div>
                <label htmlFor="account-new-password" style={fieldLabelStyle}>
                  New password
                </label>
                <input
                  id="account-new-password"
                  name="new_password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="focus-ring"
                  style={fieldStyle}
                />
              </div>
              <div>
                <label htmlFor="account-confirm-password" style={fieldLabelStyle}>
                  Confirm new password
                </label>
                <input
                  id="account-confirm-password"
                  name="confirm_password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="focus-ring"
                  style={fieldStyle}
                />
              </div>
              <div>
                <Button type="submit" id="btn-change-password">
                  Change password
                </Button>
              </div>
            </form>
            <div style={{ marginTop: 12, fontSize: 13 }}>
              Forgot your current password?{" "}
              <a
                href="/auth/forgot-password"
                style={{ color: "var(--accent-text)", textDecoration: "none", fontWeight: 600 }}
              >
                Reset it by email
              </a>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
