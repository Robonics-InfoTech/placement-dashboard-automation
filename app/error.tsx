"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorBoundaryProps) {
  useEffect(() => {
    // Logged for operators only. The raw error is never rendered to the user.
    console.error("PlacementHub route error:", error);
  }, [error]);

  return (
    <main
      role="alert"
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "var(--bg-secondary)",
        color: "var(--text-primary)",
        fontFamily: "var(--font-sans)",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 460,
          padding: 32,
          textAlign: "center",
          background: "var(--bg-card)",
          border: "1px solid var(--border-primary)",
          borderRadius: "var(--radius-xl)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            margin: "0 auto 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "var(--radius-lg)",
            background: "var(--error-light)",
            color: "var(--error-text)",
          }}
        >
          <AlertTriangle size={26} aria-hidden="true" />
        </div>

        <h1 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 8px" }}>
          Something went wrong
        </h1>
        <p
          style={{
            fontSize: 14,
            lineHeight: 1.6,
            color: "var(--text-secondary)",
            margin: "0 0 24px",
          }}
        >
          We couldn&apos;t load this page. Your data is safe — try again, or head
          back to your dashboard.
        </p>

        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={reset}
            className="focus-ring"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "9px 18px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--accent-primary)",
              background: "var(--accent-primary)",
              color: "#ffffff",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "var(--font-sans)",
              cursor: "pointer",
            }}
          >
            <RotateCcw size={15} aria-hidden="true" /> Try again
          </button>
          <a
            href="/"
            className="focus-ring"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "9px 18px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-primary)",
              background: "var(--bg-primary)",
              color: "var(--text-primary)",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "var(--font-sans)",
              textDecoration: "none",
              cursor: "pointer",
            }}
          >
            <Home size={15} aria-hidden="true" /> Back to home
          </a>
        </div>

        <p style={{ marginTop: 22, fontSize: 12, color: "var(--text-muted)" }}>
          If this keeps happening, contact your placement office or platform
          administrator.
        </p>
      </div>
    </main>
  );
}
