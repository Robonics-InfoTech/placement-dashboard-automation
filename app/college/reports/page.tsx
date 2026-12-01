import CsvExportButton from "@/components/college/CsvExportButton";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId } from "@/lib/auth/server";

interface StudentRow {
  id: string;
  branch: string | null;
  placement_status: string | null;
  cgpa: number | null;
}

interface OfferRow {
  id: string;
  student_id: string;
  employer_id: string;
  package_lpa: number | null;
  offer_status: string | null;
}

interface EmployerRow {
  id: string;
  company_name: string;
  industry: string | null;
}

export default async function ReportsPage() {
  const collegeId = await getCurrentCollegeId();

  let studentsQuery = supabaseAdmin
    .from("student_profiles")
    .select("id, branch, placement_status, cgpa")
    .is("deleted_at", null);

  if (collegeId) {
    studentsQuery = studentsQuery.eq("college_id", collegeId);
  }

  const [{ data: studentsRaw }, { data: offersRaw }, { data: employersRaw }] =
    await Promise.all([
      studentsQuery,
      supabaseAdmin
        .from("offers")
        .select("id, student_id, employer_id, package_lpa, offer_status")
        .is("deleted_at", null),
      supabaseAdmin
        .from("employer_profiles")
        .select("id, company_name, industry")
        .is("deleted_at", null),
    ]);

  const students = (studentsRaw ?? []) as StudentRow[];
  const offers = (offersRaw ?? []) as OfferRow[];
  const employers = (employersRaw ?? []) as EmployerRow[];

  const studentIds = new Set(students.map((student) => student.id));
  const relevantOffers = offers.filter((offer) =>
    studentIds.has(offer.student_id)
  );
  const acceptedOffers = relevantOffers.filter(
    (offer) => offer.offer_status === "accepted"
  );

  const totalStudents = students.length;
  const placedStudents = students.filter(
    (student) => student.placement_status === "placed"
  ).length;
  const placementRate =
    totalStudents > 0 ? Math.round((placedStudents / totalStudents) * 100) : 0;

  const packages = relevantOffers
    .map((offer) => Number(offer.package_lpa))
    .filter((value) => Number.isFinite(value) && value > 0);
  const averagePackage =
    packages.length > 0
      ? packages.reduce((sum, value) => sum + value, 0) / packages.length
      : 0;
  const highestPackage = packages.length > 0 ? Math.max(...packages) : 0;

  // Department-wise breakdown
  const branchMap = new Map<
    string,
    { branch: string; total: number; placed: number; packages: number[] }
  >();

  for (const student of students) {
    const branch = student.branch || "Unassigned";
    const entry =
      branchMap.get(branch) ?? { branch, total: 0, placed: 0, packages: [] };
    entry.total += 1;
    if (student.placement_status === "placed") entry.placed += 1;
    branchMap.set(branch, entry);
  }

  for (const offer of acceptedOffers) {
    const student = students.find((item) => item.id === offer.student_id);
    if (!student) continue;
    const entry = branchMap.get(student.branch || "Unassigned");
    if (entry) {
      const value = Number(offer.package_lpa);
      if (Number.isFinite(value) && value > 0) entry.packages.push(value);
    }
  }

  const branchRows = [...branchMap.values()]
    .map((entry) => ({
      branch: entry.branch,
      total: entry.total,
      placed: entry.placed,
      rate:
        entry.total > 0 ? Math.round((entry.placed / entry.total) * 100) : 0,
      avg_ctc:
        entry.packages.length > 0
          ? Number(
              (
                entry.packages.reduce((sum, value) => sum + value, 0) /
                entry.packages.length
              ).toFixed(2)
            )
          : 0,
    }))
    .sort((a, b) => b.placed - a.placed);

  // Employer performance
  const employerMap = new Map<
    string,
    { company: string; hired: number; packages: number[] }
  >();

  for (const offer of acceptedOffers) {
    const employer = employers.find((item) => item.id === offer.employer_id);
    const company = employer?.company_name || "Unknown employer";
    const entry = employerMap.get(offer.employer_id) ?? {
      company,
      hired: 0,
      packages: [],
    };
    entry.hired += 1;
    const value = Number(offer.package_lpa);
    if (Number.isFinite(value) && value > 0) entry.packages.push(value);
    employerMap.set(offer.employer_id, entry);
  }

  const employerRows = [...employerMap.values()]
    .map((entry) => ({
      company: entry.company,
      hired: entry.hired,
      avg_ctc:
        entry.packages.length > 0
          ? Number(
              (
                entry.packages.reduce((sum, value) => sum + value, 0) /
                entry.packages.length
              ).toFixed(2)
            )
          : 0,
    }))
    .sort((a, b) => b.hired - a.hired);

  const studentRows = students.map((student) => ({
    branch: student.branch || "",
    cgpa: student.cgpa ?? "",
    placement_status: student.placement_status || "",
  }));

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Reports</h1>
        <p className="mt-2 text-slate-400">
          Placement statistics for your college, exportable as CSV.
        </p>
      </div>

      {/* Summary */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Total Students", value: totalStudents },
          { label: "Placed", value: placedStudents },
          { label: "Unplaced", value: totalStudents - placedStudents },
          { label: "Placement Rate", value: `${placementRate}%` },
          {
            label: "Avg / Highest CTC",
            value: `${averagePackage.toFixed(2)} / ${highestPackage.toFixed(2)} LPA`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800 bg-slate-900 p-6"
          >
            <p className="text-sm text-slate-400">{card.label}</p>
            <h2 className="mt-3 text-3xl font-bold text-blue-400">
              {card.value}
            </h2>
          </div>
        ))}
      </div>

      {/* Department breakdown */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            Department-wise Breakdown
          </h2>
          <CsvExportButton rows={branchRows} filename="department-report.csv" />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-slate-400">
                <th className="py-3 pr-6">Branch</th>
                <th className="py-3 pr-6">Total</th>
                <th className="py-3 pr-6">Placed</th>
                <th className="py-3 pr-6">Rate</th>
                <th className="py-3">Avg CTC (LPA)</th>
              </tr>
            </thead>
            <tbody>
              {branchRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No student data yet.
                  </td>
                </tr>
              ) : (
                branchRows.map((row) => (
                  <tr
                    key={row.branch}
                    className="border-b border-slate-800/60 text-slate-200"
                  >
                    <td className="py-3 pr-6">{row.branch}</td>
                    <td className="py-3 pr-6">{row.total}</td>
                    <td className="py-3 pr-6">{row.placed}</td>
                    <td className="py-3 pr-6">{row.rate}%</td>
                    <td className="py-3">{row.avg_ctc}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Employer performance */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            Employer Performance
          </h2>
          <CsvExportButton rows={employerRows} filename="employer-report.csv" />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-slate-400">
                <th className="py-3 pr-6">Company</th>
                <th className="py-3 pr-6">Students Hired</th>
                <th className="py-3">Avg CTC (LPA)</th>
              </tr>
            </thead>
            <tbody>
              {employerRows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-500">
                    No accepted offers yet.
                  </td>
                </tr>
              ) : (
                employerRows.map((row) => (
                  <tr
                    key={row.company}
                    className="border-b border-slate-800/60 text-slate-200"
                  >
                    <td className="py-3 pr-6">{row.company}</td>
                    <td className="py-3 pr-6">{row.hired}</td>
                    <td className="py-3">{row.avg_ctc}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Students</h2>
          <CsvExportButton rows={studentRows} filename="students-report.csv" />
        </div>
        <p className="text-sm text-slate-400">
          {totalStudents} student record{totalStudents === 1 ? "" : "s"} in your
          college.
        </p>
      </section>
    </div>
  );
}
