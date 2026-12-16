"use client";

import type { ReactNode } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";
import Card from "@/components/ui/Card";

/* -------------------------------------------------------------------------- */
/* Serializable prop shapes                                                    */
/* -------------------------------------------------------------------------- */

export interface JobApplicationPoint {
  month: string;
  [job: string]: string | number;
}
export interface JobSeries {
  job: string;
}
export interface ConversionPoint {
  stage: string;
  count: number;
}
export interface CampusPoint {
  college: string;
  applications: number;
  shortlisted: number;
  offers: number;
}
export interface StatusPoint {
  status: string;
  count: number;
}
export interface JobTypePoint {
  type: string;
  jobs: number;
}

export interface EmployerAnalyticsProps {
  companyName: string;
  jobSeries: JobSeries[];
  applicationsPerJobOverTime: JobApplicationPoint[];
  conversion: ConversionPoint[];
  conversionRates: {
    shortlistRate: number;
    shortlistToOffer: number;
    offerAcceptance: number;
  };
  campuses: CampusPoint[];
  offerStatuses: StatusPoint[];
  jobTypes: JobTypePoint[];
  summary: {
    totalJobs: number;
    totalApplications: number;
    shortlisted: number;
    offersIssued: number;
    offersAccepted: number;
    avgPackage: number;
  };
}

/* -------------------------------------------------------------------------- */
/* Shared chart styling                                                        */
/* -------------------------------------------------------------------------- */

const PIE_COLORS = [
  "var(--accent-primary)",
  "var(--info)",
  "var(--success)",
  "var(--warning)",
  "var(--error)",
  "#8b5cf6",
  "#14b8a6",
];

const axisTick = { fill: "var(--text-muted)", fontSize: 11 };
const tooltipStyle: React.CSSProperties = {
  background: "var(--bg-card)",
  border: "1px solid var(--border-primary)",
  borderRadius: "var(--radius-md)",
  color: "var(--text-primary)",
  fontSize: 12,
  boxShadow: "var(--shadow-md)",
};
const legendStyle: React.CSSProperties = {
  fontSize: 11,
  color: "var(--text-secondary)",
};

/* -------------------------------------------------------------------------- */
/* Chart card + zero state                                                     */
/* -------------------------------------------------------------------------- */

function ChartCard({
  title,
  subtitle,
  isEmpty,
  emptyMessage,
  children,
}: {
  title: string;
  subtitle?: string;
  isEmpty?: boolean;
  emptyMessage?: string;
  children: ReactNode;
}) {
  return (
    <Card style={{ minWidth: 0 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
            {subtitle}
          </div>
        )}
      </div>
      {isEmpty ? (
        <div
          style={{
            height: 250,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            textAlign: "center",
            padding: 18,
            borderRadius: "var(--radius-md)",
            border: "1px dashed var(--border-primary)",
            background: "var(--bg-secondary)",
            color: "var(--text-muted)",
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          <span style={{ fontSize: 24 }}>📊</span>
          <span>{emptyMessage ?? "No data available yet."}</span>
        </div>
      ) : (
        children
      )}
    </Card>
  );
}

function StatChip({ label, value }: { label: string; value: string | number }) {
  return (
    <div
      style={{
        flex: "1 1 130px",
        padding: "10px 14px",
        borderRadius: "var(--radius-md)",
        background: "var(--bg-secondary)",
        border: "1px solid var(--border-secondary)",
      }}
    >
      <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--text-muted)" }}>
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)", marginTop: 3 }}>
        {value}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export default function EmployerAnalytics({
  companyName,
  jobSeries,
  applicationsPerJobOverTime,
  conversion,
  conversionRates,
  campuses,
  offerStatuses,
  jobTypes,
  summary,
}: EmployerAnalyticsProps) {
  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
    gap: 16,
    padding: "18px 28px 0",
  };

  const hasAnyData =
    summary.totalJobs > 0 ||
    summary.totalApplications > 0 ||
    summary.offersIssued > 0;

  return (
    <div style={{ padding: "0 0 36px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "18px 28px 0" }}>
        <StatChip label="Company" value={companyName} />
        <StatChip label="Job Posts" value={summary.totalJobs} />
        <StatChip label="Applications" value={summary.totalApplications} />
        <StatChip label="Shortlisted" value={summary.shortlisted} />
        <StatChip label="Offers Issued" value={summary.offersIssued} />
        <StatChip label="Offers Accepted" value={summary.offersAccepted} />
        <StatChip label="Avg CTC" value={`${summary.avgPackage.toFixed(2)} LPA`} />
      </div>

      <div style={gridStyle}>
        {/* 1. Applications per job over time */}
        <ChartCard
          title="Applications per Job Over Time"
          subtitle="Monthly application trend for your five most-active job posts"
          isEmpty={jobSeries.length === 0 || applicationsPerJobOverTime.every((p) => jobSeries.every((s) => Number(p[s.job] ?? 0) === 0))}
          emptyMessage="No applications have been received yet. Once students apply, monthly trends for your top job posts will appear here."
        >
          <ResponsiveContainer width="100%" height={290}>
            <LineChart data={applicationsPerJobOverTime} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="month" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
              {jobSeries.map((series, index) => (
                <Line
                  key={series.job}
                  type="monotone"
                  dataKey={series.job}
                  name={series.job}
                  stroke={PIE_COLORS[index % PIE_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Shortlist-to-offer conversion */}
        <ChartCard
          title="Shortlist → Offer Conversion"
          subtitle={`Shortlist rate ${conversionRates.shortlistRate}% · shortlist to offer ${conversionRates.shortlistToOffer}% · offer acceptance ${conversionRates.offerAcceptance}%`}
          isEmpty={conversion.every((c) => c.count === 0)}
          emptyMessage="No hiring funnel data yet. Conversion from applications to shortlists and offers will appear here."
        >
          <ResponsiveContainer width="100%" height={290}>
            <AreaChart data={conversion} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="stage" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} interval={0} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="count" name="Candidates" stroke="var(--accent-primary)" fill="var(--accent-light)" strokeWidth={2} fillOpacity={0.9} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Campus performance by college */}
        <ChartCard
          title="Campus Performance"
          subtitle="Applications, shortlists and offers by target college"
          isEmpty={campuses.length === 0 || campuses.every((c) => c.applications === 0 && c.offers === 0)}
          emptyMessage="No college-specific recruitment data yet. Campus performance will appear once your jobs target institutions and students apply."
        >
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={campuses} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="college" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} interval={0} angle={-15} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--bg-hover)" }} />
              <Legend wrapperStyle={legendStyle} />
              <Bar dataKey="applications" name="Applications" fill="var(--info)" radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Bar dataKey="shortlisted" name="Shortlisted" fill="var(--warning)" radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Bar dataKey="offers" name="Offers" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Offer status distribution */}
        <ChartCard
          title="Offer Status Distribution"
          subtitle={`All offers issued by ${companyName} — ${summary.offersIssued} total`}
          isEmpty={offerStatuses.length === 0}
          emptyMessage="You have not issued any offers yet. Offer statuses will be shown here once you extend an offer."
        >
          <ResponsiveContainer width="100%" height={290}>
            <PieChart>
              <Pie data={offerStatuses} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={92} paddingAngle={2}>
                {offerStatuses.map((entry, index) => (
                  <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 5. Job type mix */}
        <ChartCard
          title="Job Type Mix"
          subtitle="Your job posts by employment type"
          isEmpty={jobTypes.length === 0}
          emptyMessage="No job posts yet. Create a job to see the mix of full-time, internship and PPO openings."
        >
          <ResponsiveContainer width="100%" height={290}>
            <PieChart>
              <Pie data={jobTypes} dataKey="jobs" nameKey="type" cx="50%" cy="50%" outerRadius={92} paddingAngle={2}>
                {jobTypes.map((entry, index) => (
                  <Cell key={entry.type} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {!hasAnyData && (
        <div style={{ padding: "14px 28px 0" }}>
          <div
            style={{
              padding: "12px 16px",
              borderRadius: "var(--radius-md)",
              background: "var(--info-light)",
              color: "var(--info-text)",
              fontSize: 12,
            }}
          >
            Tip: publish a job post and start reviewing applications — every chart on this page will fill in automatically.
          </div>
        </div>
      )}
    </div>
  );
}
