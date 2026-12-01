"use client";

import { useMemo, useState } from "react";
import EmployerDetailsModal from "./EmployerDetailsModal";
import { approveEmployer, rejectEmployer } from "@/app/college/employers/actions";

export interface EmployerRow {
  id: string;
  company_name: string;
  industry: string | null;
  website: string | null;
  company_size: string | null;
  company_description: string | null;
  contact_person: string | null;
  designation: string | null;
  phone: string | null;
  verified: boolean;
  created_at?: string;
}

interface Props {
  employers: EmployerRow[];
}

export default function EmployersTable({ employers }: Props) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<EmployerRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return employers;

    return employers.filter((employer) =>
      [employer.company_name, employer.industry, employer.contact_person]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [employers, search]);

  const runAction = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    try {
      await action();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="border-b border-slate-800 p-4">
        <input
          type="text"
          placeholder="Search employers..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="border-b border-slate-800">
            <tr>
              {[
                "Company",
                "Industry",
                "Contact",
                "Website",
                "Status",
                "Actions",
              ].map((heading) => (
                <th
                  key={heading}
                  className="px-6 py-4 text-left text-sm font-semibold text-white"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-10 text-center text-slate-400"
                >
                  No employers found.
                </td>
              </tr>
            ) : (
              filtered.map((employer) => (
                <tr
                  key={employer.id}
                  className="border-b border-slate-800 transition-colors hover:bg-slate-800/40"
                >
                  <td className="px-6 py-4 font-medium text-white">
                    {employer.company_name}
                  </td>
                  <td className="px-6 py-4 text-slate-300">
                    {employer.industry || "—"}
                  </td>
                  <td className="px-6 py-4 text-slate-300">
                    <div>{employer.contact_person || "—"}</div>
                    <div className="text-xs text-slate-500">
                      {employer.designation || ""}
                      {employer.phone ? ` · ${employer.phone}` : ""}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-300">
                    {employer.website ? (
                      <a
                        href={employer.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:underline"
                      >
                        Visit
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        employer.verified
                          ? "bg-green-500/20 text-green-400"
                          : "bg-yellow-500/20 text-yellow-400"
                      }`}
                    >
                      {employer.verified ? "Verified" : "Pending"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setSelected(employer)}
                        className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
                      >
                        View
                      </button>

                      {!employer.verified && (
                        <button
                          disabled={busyId === employer.id}
                          onClick={() =>
                            runAction(employer.id, () =>
                              approveEmployer(employer.id)
                            )
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {busyId === employer.id ? "Approving…" : "Approve"}
                        </button>
                      )}

                      <button
                        disabled={busyId === employer.id}
                        onClick={() => {
                          if (!confirm("Reject and remove this employer?")) {
                            return;
                          }
                          runAction(employer.id, () =>
                            rejectEmployer(employer.id)
                          );
                        }}
                        className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <EmployerDetailsModal
          employer={{
            company_name: selected.company_name,
            industry: selected.industry || "",
            website: selected.website || "",
            company_size: selected.company_size || "",
            company_description: selected.company_description,
            contact_person: selected.contact_person || "",
            designation: selected.designation || "",
            phone: selected.phone || "",
            verified: selected.verified,
          }}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
