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

export interface VelocityPoint {
  month: string;
  placements: number;
  offers: number;
}
export interface SalaryBandPoint {
  band: string;
  offers: number;
}
export interface RecruiterPoint {
  company: string;
  hires: number;
  avgPackage: number;
}
export interface BranchPoint {
  branch: string;
  rate: number;
  placed: number;
  total: number;
}
export interface FunnelPoint {
  stage: string;
  students: number;
}
export interface CollegePoint {
  college: string;
  rate: number;
  placed: number;
  total: number;
}
export interface StatusPoint {
  status: string;
  count: number;
}
export interface VolumePoint {
  month: string;
  applications: number;
}

export interface AdminAnalyticsProps {
  velocity: VelocityPoint[];
  salaryBands: SalaryBandPoint[];
  topRecruiters: RecruiterPoint[];
  branches: BranchPoint[];
  funnel: FunnelPoint[];
  colleges: CollegePoint[];
  offerStatuses: StatusPoint[];
  placementStatuses: StatusPoint[];
  applicationVolume: VolumePoint[];
  summary: {
    totalStudents: number;
    placedStudents: number;
    placementRate: number;
    totalOffers: number;
    acceptedOffers: number;
    totalApplications: number;
    avgPackage: number;
    colleges: number;
  };
}

/* -------------------------------------------------------------------------- */
/* Shared chart styling — all colours come from the app design tokens          */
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

export default function AdminAnalytics({
  velocity,
  salaryBands,
  topRecruiters,
  branches,
  funnel,
  colleges,
  offerStatuses,
  placementStatuses,
  applicationVolume,
  summary,
}: AdminAnalyticsProps) {
  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
    gap: 16,
    padding: "18px 28px 0",
  };

  const summaryHasData =
    summary.totalStudents > 0 ||
    summary.totalOffers > 0 ||
    summary.totalApplications > 0;

  return (
    <div style={{ padding: "0 0 36px" }}>
      {/* KPI summary */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "18px 28px 0" }}>
        <StatChip label="Students" value={summary.totalStudents} />
        <StatChip label="Placed" value={summary.placedStudents} />
        <StatChip label="Placement Rate" value={`${summary.placementRate}%`} />
        <StatChip label="Accepted Offers" value={summary.acceptedOffers} />
        <StatChip label="Applications" value={summary.totalApplications} />
        <StatChip label="Avg CTC" value={`${summary.avgPackage.toFixed(2)} LPA`} />
        <StatChip label="Colleges" value={summary.colleges} />
      </div>

      <div style={gridStyle}>
        {/* 1. Placement velocity */}
        <ChartCard
          title="Placement Velocity"
          subtitle="Accepted offers per month over the last 12 months"
          isEmpty={velocity.length === 0}
          emptyMessage="No accepted offers in the last 12 months yet. Placement activity will appear here as students accept offers."
        >
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={velocity} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="month" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
              <Area type="monotone" dataKey="placements" name="Placements" stroke="var(--success)" fill="var(--success-light)" strokeWidth={2} fillOpacity={0.9} />
              <Area type="monotone" dataKey="offers" name="Offers issued" stroke="var(--accent-primary)" fill="var(--accent-light)" strokeWidth={2} fillOpacity={0.6} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. CTC salary bands */}
        <ChartCard
          title="CTC Salary Bands"
          subtitle="Distribution of accepted offers by annual package (LPA)"
          isEmpty={salaryBands.every((b) => b.offers === 0)}
          emptyMessage="No package data on accepted offers yet. Salary bands will populate once employers record CTC values."
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={salaryBands} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="band" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--bg-hover)" }} />
              <Bar dataKey="offers" name="Offers" radius={[5, 5, 0, 0]} maxBarSize={54}>
                {salaryBands.map((entry, index) => (
                  <Cell key={entry.band} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Top recruiters */}
        <ChartCard
          title="Top 10 Recruiters"
          subtitle="Employers ranked by number of accepted offers (hires)"
          isEmpty={topRecruiters.length === 0}
          emptyMessage="No recruiters have hired students yet. Accepted offers will be ranked here automatically."
        >
          <ResponsiveContainer width="100%" height={Math.max(260, topRecruiters.length * 30)}>
            <BarChart data={topRecruiters} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} />
              <YAxis type="category" dataKey="company" width={130} tick={{ ...axisTick, fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--bg-hover)" }} />
              <Bar dataKey="hires" name="Hires" fill="var(--accent-primary)" radius={[0, 4, 4, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Branch placement rate */}
        <ChartCard
          title="Branch Placement Rate"
          subtitle="Percentage of students placed, by branch"
          isEmpty={branches.length === 0}
          emptyMessage="No student branch data yet. Add students to see branch-wise placement performance."
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={branches} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="branch" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} interval={0} angle={-15} textAnchor="end" height={50} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--bg-hover)" }} />
              <Bar dataKey="rate" name="Placement rate" fill="var(--success)" radius={[5, 5, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 5. Unplaced funnel */}
        <ChartCard
          title="Unplaced Student Funnel"
          subtitle="Where unplaced students currently stand in the pipeline"
          isEmpty={funnel.length === 0 || funnel.every((f) => f.students === 0)}
          emptyMessage="There are no unplaced students to analyse — every student is placed, or student data has not been uploaded yet."
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={funnel} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="stage" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--bg-hover)" }} />
              <Bar dataKey="students" name="Students" radius={[5, 5, 0, 0]} maxBarSize={56}>
                {funnel.map((entry, index) => (
                  <Cell key={entry.stage} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 6. College-wise placement rate */}
        <ChartCard
          title="College-wise Placement Rate"
          subtitle="Placement rate across institutions (top 12 by student count)"
          isEmpty={colleges.length === 0}
          emptyMessage="No college data is available yet. Registered colleges with students will appear here."
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={colleges} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="college" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} interval={0} angle={-20} textAnchor="end" height={64} />
              <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--bg-hover)" }} />
              <Bar dataKey="rate" name="Placement rate" fill="var(--info)" radius={[5, 5, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 7. Offer status distribution */}
        <ChartCard
          title="Offer Status Distribution"
          subtitle={`All recorded offers — ${summary.totalOffers} total`}
          isEmpty={offerStatuses.length === 0}
          emptyMessage="No offers have been issued yet. Offer statuses will be visualised here once employers start hiring."
        >
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={offerStatuses} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={88} paddingAngle={2}>
                {offerStatuses.map((entry, index) => (
                  <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 8. Monthly application volume */}
        <ChartCard
          title="Monthly Application Volume"
          subtitle="Applications submitted over the last 12 months"
          isEmpty={applicationVolume.every((v) => v.applications === 0)}
          emptyMessage="No applications have been submitted in the last 12 months. Student application activity will appear here."
        >
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={applicationVolume} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-secondary)" vertical={false} />
              <XAxis dataKey="month" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border-primary)" }} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
              <Line type="monotone" dataKey="applications" name="Applications" stroke="var(--accent-primary)" strokeWidth={2} dot={{ r: 2 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 9. Placement outcome mix */}
        <ChartCard
          title="Student Placement Mix"
          subtitle="Current placement status of all students"
          isEmpty={placementStatuses.length === 0}
          emptyMessage={summaryHasData ? "Placement statuses have not been recorded for these students." : "No student records are available yet."}
        >
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={placementStatuses} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={88} paddingAngle={2}>
                {placementStatuses.map((entry, index) => (
                  <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={legendStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}
