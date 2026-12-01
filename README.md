# Placement Dashboard Automation

## Project Vision

Placement Dashboard Automation is a multi-tenant placement management and analytics platform designed for colleges, students, employers, and administrators.

The platform centralizes placement operations, recruiter management, student applications, placement drives, offer tracking, and advanced analytics into a unified system. It aims to streamline the campus recruitment process while providing actionable insights to improve placement outcomes.

---

## Objectives

* Automate end-to-end placement workflows
* Simplify job and placement drive management
* Improve student-employer engagement
* Provide real-time placement analytics and reporting
* Enable multi-college (multi-tenant) deployment
* Support data-driven decision-making through dashboards and insights

---

## Core Modules

### Student Portal

* Student Registration & Authentication
* Profile Management
* Resume Upload & Document Management
* Job Discovery & Applications
* Application Tracking
* Offer Management
* Notifications

### Employer Portal

* Employer Registration & Verification
* Job Posting & Management
* Candidate Review
* Shortlisting & Selection
* Offer Generation
* Recruitment Analytics

### College Administration

* Student Management
* Employer Management
* Placement Drive Management
* Eligibility Rules Management
* Placement Analytics
* Report Generation

### Super Administration

* Tenant (College) Management
* Platform Monitoring
* System Analytics
* Subscription & Access Control
* Audit & Compliance Monitoring

---

## Technology Stack

### Frontend

* Next.js 16 (App Router, Turbopack)
* React 19
* TypeScript
* Tailwind CSS + design-token based UI

### Backend

* Supabase (Postgres, Auth, Storage, RLS)
* PostgreSQL

### Infrastructure

* Vercel
* Supabase Storage / Cloudinary
* Resend / Nodemailer

### Development Tools

* ESLint
* Prettier
* Git & GitHub

---

## Project Architecture

The platform follows a multi-tenant architecture where each college operates as an isolated tenant while sharing the same application infrastructure.

### User Roles

* Super Admin (`super_admin`)
* College Admin (`college_admin`)
* Placement Committee (`placement_committee`)
* Employer (`employer`)
* Student (`student`)
* Alumni (`alumni`)

### Role → Portal

| Role | Portal |
| --- | --- |
| `super_admin` | `/admin/dashboard` |
| `college_admin` | `/college/dashboard` |
| `placement_committee` | `/committee/dashboard` |
| `employer` | `/employer/dashboard` |
| `student` | `/student/dashboard` |
| `alumni` | `/alumni/dashboard` |

The mapping lives in `middleware.ts` (`ROUTE_ROLE_MAP` + `ROLE_HOME`).

### High-Level Workflow

Student → Job Application → Employer Review → Shortlist → Offer → Acceptance

---

## Folder Structure

```text
placement-dashboard-automation/

├── app/
│   ├── auth/                 # login, signup, verification
│   ├── student/              # student portal
│   ├── employer/             # employer portal
│   ├── college/              # college admin portal
│   ├── committee/            # placement committee dashboard
│   ├── alumni/               # alumni portal
│   ├── admin/                # super admin dashboard
│   └── api/                  # route handlers (employer flows, notifications…)
│
├── components/
│   ├── admin/                # shared admin tables & actions
│   ├── college/              # announcement form, calendar, rules
│   ├── employer/             # employer-specific UI
│   ├── student/              # student portal widgets
│   ├── layout/               # shell, sidebar, notification bell
│   └── ui/                   # design-system primitives
│
├── lib/
│   ├── admin/                # admin data access
│   ├── college/              # college dashboard queries
│   ├── student/              # student portal queries
│   ├── supabase/             # browser + service-role clients
│   └── auth/                 # server auth helpers
│
├── scripts/                  # seed + verification scripts
├── supabase/migrations/      # 001 … 007 SQL migrations
├── docs/                     # architecture / ERD / API notes
├── types/
├── utils/
├── .env.example
├── package.json
└── README.md
```

---

## Environment Variables

Create a local environment file:

```bash
cp .env.example .env.local
```

Required Variables:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

RESEND_API_KEY=

CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_CLOUD_NAME=

NEXT_PUBLIC_APP_URL=
```

---

## Local Setup

### Clone Repository

```bash
git clone <repository-url>
```

### Navigate to Project

```bash
cd placement-dashboard-automation
```

### Install Dependencies

```bash
npm install
```

### Configure the Database

Create a Supabase project, then run the migrations in order in the SQL editor
(or with `supabase db push` if the project is linked):

```text
supabase/migrations/001_employer_portal.sql
supabase/migrations/002_employer_portal_addon.sql
supabase/migrations/003_drop_addon_columns.sql
supabase/migrations/004_platform_roles_and_tenancy.sql
supabase/migrations/005_schema_alignment.sql      # missing columns + storage buckets
supabase/migrations/006_rls_policies.sql          # portal RLS
supabase/migrations/007_fix_rls_recursion.sql     # fixes O(n) policy recursion + buckets
```

> Migration `007` is required: without it the SECURITY INVOKER helper functions
> recurse through the `users` RLS policy and every authenticated read fails with
> `stack depth limit exceeded`.

### Seed Demo Data

```bash
# 1. create the 7 demo auth users (password: Demo@1234)
node scripts/seed-demo-accounts.mjs

# 2. repair tenant links + seed the DIT-DEMO dataset (idempotent)
node scripts/seed-demo-data.mjs
```

### Demo Logins

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `superadmin@placementhub.in` | `Demo@1234` |
| College Admin (DIT-DEMO) | `admin@iit.demo` | `Demo@1234` |
| Placement Committee | `committee@iit.demo` | `Demo@1234` |
| Employer (TechCorp) | `hr@techcorp.demo` | `Demo@1234` |
| Student | `arjun@demo.placementhub.in` | `Demo@1234` |
| Student | `sneha@demo.placementhub.in` | `Demo@1234` |
| Alumni | `priya@demo.placementhub.in` | `Demo@1234` |

### Run Development Server

```bash
npm run dev
```

### Open Application

```text
http://localhost:3000
```

### Verify End to End

```bash
npx tsc --noEmit          # type check
npm run build             # production build

# with the app running (npm run dev or npx next start -p 3100):
node scripts/smoke-test.mjs http://localhost:3000    # every role/page returns 200
node scripts/rls-check.mjs                           # each portal can read its data via RLS
node scripts/content-check.mjs http://localhost:3000 # server-rendered pages show seed data
```

---

## Branching Strategy

### Main Branches

```text
main    → Production
dev     → Integration & Testing
```

### Feature Branches

```text
feature/auth

feature/student-dashboard

feature/employer-dashboard

feature/admin-dashboard

feature/jobs

feature/applications

feature/analytics
```

### Workflow

```text
feature/*
      ↓
     dev
      ↓
    main
```

Direct commits to the `main` branch are not allowed.

---

## Coding Standards

* TypeScript for type safety
* ESLint for code quality
* Prettier for formatting
* Reusable components preferred
* Consistent naming conventions
* Proper documentation for major modules

---

## Documentation

All architecture and planning documents are maintained under the `/docs` directory.

* Architecture Design
* Entity Relationship Diagrams (ERD)
* API Specifications
* Dashboard KPI Definitions
* Meeting Notes

---

## Team

### Development Team

* Suha Saleem
* Anshika Saini
* Ayush Gupta

---

## License

Internal Project – Robonics InfoTech
