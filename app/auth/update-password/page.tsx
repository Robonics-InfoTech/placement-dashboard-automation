"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { getRoleHome } from "@/lib/auth/role-redirect";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { Eye, EyeOff, Loader2 } from "lucide-react";

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: "var(--radius-md)",
  border: "1px solid var(--border-primary)",
  background: "var(--bg-primary)",
  color: "var(--text-primary)",
  fontSize: 14,
  fontFamily: "var(--font-sans)",
  outline: "none",
  transition: "border-color var(--transition-fast)",
};

const NO_SESSION_MESSAGE =
  "This password reset link is invalid or has expired. Please request a new one.";

export default function UpdatePasswordPage() {
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A recovery session is established by Supabase when the reset link is
  // opened. Support both the implicit (URL hash) and token_hash flows.
  useEffect(() => {
    let active = true;

    const prepareSession = async () => {
      const params = new URLSearchParams(window.location.search);
      const tokenHash = params.get("token_hash");

      if (tokenHash) {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          type: "recovery",
          token_hash: tokenHash,
        });
        if (verifyError && active) {
          setError(NO_SESSION_MESSAGE);
          setChecking(false);
          return;
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;
      if (!session) {
        setError(NO_SESSION_MESSAGE);
      } else {
        setHasSession(true);
      }
      setChecking(false);
    };

    prepareSession().catch(() => {
      if (active) {
        setError(NO_SESSION_MESSAGE);
        setChecking(false);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { data, error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message || "Unable to update your password. Please try again.");
      setLoading(false);
      return;
    }

    const role =
      typeof data.user?.user_metadata?.role === "string"
        ? data.user.user_metadata.role
        : null;
    window.location.href = getRoleHome(role);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg-secondary)",
        padding: 20,
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", top: 20, right: 20 }}>
        <ThemeToggle />
      </div>

      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "var(--radius-lg)",
              background: "var(--accent-primary)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontSize: 18,
              fontWeight: 800,
              marginBottom: 12,
            }}
          >
            P
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
            Set a new password
          </h1>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 6 }}>
            Choose a strong password you haven&apos;t used before.
          </p>
        </div>

        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border-primary)",
            borderRadius: "var(--radius-xl)",
            boxShadow: "var(--shadow-md)",
            padding: "28px 28px 24px",
          }}
        >
          {checking ? (
            <div style={{ textAlign: "center", padding: 30, color: "var(--text-secondary)", fontSize: 14 }}>
              <Loader2 size={22} style={{ animation: "spin 1s linear infinite", verticalAlign: "middle", marginRight: 8 }} />
              Verifying your reset link…
            </div>
          ) : !hasSession ? (
            <div style={{ textAlign: "center" }}>
              <div
                role="alert"
                style={{
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--error-light)",
                  color: "var(--error-text)",
                  fontSize: 13,
                  fontWeight: 500,
                  lineHeight: 1.6,
                }}
              >
                {error ?? NO_SESSION_MESSAGE}
              </div>
              <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                <Link
                  href="/auth/forgot-password"
                  style={{ color: "var(--accent-text)", textDecoration: "none", fontWeight: 600, fontSize: 14 }}
                >
                  Request a new reset link
                </Link>
                <Link
                  href="/auth/login"
                  style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: 13 }}
                >
                  Back to sign in
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label
                  htmlFor="new-password"
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    marginBottom: 6,
                  }}
                >
                  New Password
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="focus-ring"
                    style={{ ...inputStyle, paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--text-muted)",
                      display: "flex",
                      padding: 4,
                    }}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    marginBottom: 6,
                  }}
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Repeat your new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError(null);
                  }}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="focus-ring"
                  style={inputStyle}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  style={{
                    padding: "10px 14px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--error-light)",
                    color: "var(--error-text)",
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  {error}
                </div>
              )}

              <button
                id="btn-update-password"
                type="submit"
                disabled={loading}
                className="focus-ring"
                style={{
                  padding: "12px",
                  borderRadius: "var(--radius-md)",
                  border: "none",
                  background: "var(--accent-primary)",
                  color: "white",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.7 : 1,
                  fontFamily: "var(--font-sans)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                {loading && <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />}
                {loading ? "Updating…" : "Update password"}
              </button>
            </form>
          )}
        </div>
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
