"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    // Logged for operators only. The raw error is never rendered to the user.
    console.error("PlacementHub critical error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="ph-ge-body">
        {/* Self-contained styles: the root layout (and its globals.css) may be
            the source of this error, so nothing external is assumed here. */}
        <style>{`
          .ph-ge-body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            background: #f8fafc;
            color: #0f172a;
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif;
          }
          .ph-ge-card {
            width: 100%;
            max-width: 440px;
            padding: 32px;
            text-align: center;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.08);
          }
          .ph-ge-icon {
            width: 56px;
            height: 56px;
            margin: 0 auto 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 12px;
            background: #fee2e2;
            color: #991b1b;
          }
          .ph-ge-title { font-size: 20px; font-weight: 700; margin: 0 0 8px; }
          .ph-ge-copy { font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 24px; }
          .ph-ge-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 10px 20px;
            border: 1px solid #4f46e5;
            border-radius: 8px;
            background: #4f46e5;
            color: #ffffff;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
          }
          .ph-ge-note { margin-top: 22px; font-size: 12px; color: #94a3b8; }
          @media (prefers-color-scheme: dark) {
            .ph-ge-body { background: #0d1117; color: #c9d1d9; }
            .ph-ge-card { background: #161b22; border-color: #30363d; box-shadow: 0 10px 15px rgba(0, 0, 0, 0.5); }
            .ph-ge-icon { background: rgba(248, 81, 73, 0.15); color: #f85149; }
            .ph-ge-copy { color: #8b949e; }
            .ph-ge-btn { background: #6366f1; border-color: #6366f1; }
            .ph-ge-note { color: #484f58; }
          }
        `}</style>

        <div className="ph-ge-card" role="alert">
          <div className="ph-ge-icon">
            <AlertTriangle size={26} aria-hidden="true" />
          </div>
          <h1 className="ph-ge-title">PlacementHub hit a snag</h1>
          <p className="ph-ge-copy">
            A critical problem stopped the application from loading. Your data
            is safe — please try again.
          </p>
          <button type="button" className="ph-ge-btn" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" /> Reload and try again
          </button>
          <p className="ph-ge-note">
            If the problem persists, contact your platform administrator.
          </p>
        </div>
      </body>
    </html>
  );
}
