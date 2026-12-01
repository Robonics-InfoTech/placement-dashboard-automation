"use client";

interface Props {
  rows: Record<string, unknown>[];
  filename: string;
  label?: string;
  columns?: string[];
}

function escapeCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export default function CsvExportButton({
  rows,
  filename,
  label = "Export CSV",
  columns,
}: Props) {
  const handleExport = () => {
    if (rows.length === 0) return;

    const headers = columns ?? Object.keys(rows[0]);
    const csv = [
      headers.map(escapeCell).join(","),
      ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(",")),
    ].join("\r\n");

    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
    >
      {label}
    </button>
  );
}
