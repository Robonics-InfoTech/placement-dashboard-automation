"use client";

import { useMemo, useState } from "react";

export interface CalendarEvent {
  id: string;
  date: string; // ISO date (YYYY-MM-DD)
  title: string;
  kind: "drive" | "blackout" | "deadline";
  detail?: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toISODate(value: string) {
  return value.slice(0, 10);
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function PlacementCalendar({ events }: { events: CalendarEvent[] }) {
  const [cursor, setCursor] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const key = toISODate(event.date);
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = cursor.toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });

  const todayISO = new Date().toISOString().slice(0, 10);

  const monthEvents = events
    .filter((event) => toISODate(event.date).startsWith(monthKey(cursor)))
    .sort((a, b) => a.date.localeCompare(b.date));

  const shade = (kind: CalendarEvent["kind"]) =>
    kind === "drive"
      ? "bg-blue-500/20 text-blue-300 border-blue-500/40"
      : kind === "deadline"
        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
        : "bg-rose-500/20 text-rose-300 border-rose-500/40";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{monthLabel}</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700"
            >
              ← Prev
            </button>
            <button
              onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
              className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700"
            >
              Today
            </button>
            <button
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700"
            >
              Next →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium uppercase text-slate-500">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {cells.map((day, index) => {
            if (day === null) {
              return <div key={`empty-${index}`} className="min-h-24 rounded-lg bg-slate-950/20" />;
            }

            const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const dayEvents = eventsByDay.get(iso) ?? [];
            const isToday = iso === todayISO;

            return (
              <div
                key={iso}
                className={`min-h-24 rounded-lg border p-2 text-left ${
                  isToday
                    ? "border-blue-500 bg-blue-500/10"
                    : "border-slate-800 bg-slate-950/30"
                }`}
              >
                <div className={`text-xs font-semibold ${isToday ? "text-blue-300" : "text-slate-400"}`}>
                  {day}
                </div>
                <div className="mt-1 space-y-1">
                  {dayEvents.slice(0, 2).map((event) => (
                    <div
                      key={event.id}
                      title={event.detail || event.title}
                      className={`truncate rounded border px-1 py-0.5 text-[10px] ${shade(event.kind)}`}
                    >
                      {event.title}
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <div className="text-[10px] text-slate-500">
                      +{dayEvents.length - 2} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <aside className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-4 text-lg font-semibold text-white">This Month</h2>
        {monthEvents.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing scheduled this month.</p>
        ) : (
          <ul className="space-y-3">
            {monthEvents.map((event) => (
              <li key={event.id} className="rounded-lg border border-slate-800 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-white">{event.title}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase ${shade(event.kind)}`}>
                    {event.kind}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {new Date(`${toISODate(event.date)}T00:00:00`).toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                  {event.detail ? ` · ${event.detail}` : ""}
                </div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
