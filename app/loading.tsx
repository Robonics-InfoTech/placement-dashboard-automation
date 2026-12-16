import type { CSSProperties } from "react";

/** A single neutral skeleton bar. */
function Bar({
  width,
  height = 12,
  radius = 6,
  style,
}: {
  width: number | string;
  height?: number;
  radius?: number | string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: radius,
        background: "var(--bg-tertiary)",
        ...style,
      }}
    />
  );
}

/** Full-page skeleton shell matching the app's sidebar + header layout. */
export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      style={{
        display: "flex",
        minHeight: "100vh",
        background: "var(--bg-primary)",
        color: "var(--text-primary)",
        fontFamily: "var(--font-sans)",
      }}
    >
      <span
        className="sr-only"
        style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
      >
        Loading…
      </span>

      {/* Sidebar placeholder */}
      <aside
        className="animate-pulse"
        style={{
          width: "var(--sidebar-width)",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          gap: 18,
          padding: 20,
          background: "var(--bg-sidebar)",
          borderRight: "1px solid var(--border-primary)",
        }}
      >
        <Bar width={140} height={20} style={{ background: "var(--border-primary)" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 12 }}>
          {[150, 120, 170, 130, 160].map((w, i) => (
            <Bar key={i} width={w} />
          ))}
        </div>
      </aside>

      {/* Main column */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header
          className="animate-pulse"
          style={{
            height: "var(--header-height)",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 24px",
            background: "var(--bg-header)",
            borderBottom: "1px solid var(--border-primary)",
          }}
        >
          <Bar width={120} height={14} />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Bar width={36} height={36} radius={8} />
            <Bar width={28} height={28} radius={999} />
          </div>
        </header>

        <div
          className="animate-pulse"
          style={{ display: "flex", flexDirection: "column", gap: 24, padding: 28 }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Bar width={260} height={24} />
            <Bar width={380} height={12} />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 16,
            }}
          >
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  padding: 20,
                  background: "var(--bg-card)",
                  border: "1px solid var(--border-primary)",
                  borderRadius: "var(--radius-lg)",
                }}
              >
                <Bar width="55%" height={11} />
                <Bar width="40%" height={22} />
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              padding: 20,
              background: "var(--bg-card)",
              border: "1px solid var(--border-primary)",
              borderRadius: "var(--radius-lg)",
            }}
          >
            <Bar width={180} height={14} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Bar key={i} width="100%" height={14} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
