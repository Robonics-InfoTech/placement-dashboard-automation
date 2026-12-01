import EmployerTabs from "@/components/admin/employers/EmployerTabs";
import EmployersTable from "@/components/admin/employers/EmployersTable";
import { getEmployers } from "@/lib/admin/employers";
import { getCurrentCollegeId } from "@/lib/auth/server";

export default async function PendingEmployersPage() {
  const collegeId = await getCurrentCollegeId();
  const employers = await getEmployers(collegeId);

  const pendingEmployers = employers.filter((e) => !e.verified);

  return (
    <div className="space-y-8 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white">
          Pending Employer Approvals
        </h1>

        <p className="mt-2 text-slate-400">
          Review employers waiting for approval before they can post jobs.
        </p>

        <div className="mt-6">
          <EmployerTabs />
        </div>
      </div>

      <EmployersTable employers={pendingEmployers} />
    </div>
  );
}
