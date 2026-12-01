"use client";

import { useActionState } from "react";
import {
  createAnnouncement,
  type AnnouncementActionState,
} from "@/app/college/announcements/actions";

const initialState: AnnouncementActionState = { ok: false, message: "" };

export default function AnnouncementForm() {
  const [state, formAction, pending] = useActionState(
    createAnnouncement,
    initialState
  );

  return (
    <form
      action={formAction}
      className="rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <div className="grid gap-4 md:grid-cols-[1fr_180px]">
        <input
          name="title"
          placeholder="Announcement title"
          required
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white placeholder:text-slate-500"
        />

        <select
          name="priority"
          defaultValue="normal"
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white"
        >
          <option value="low">Low priority</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>

      <textarea
        name="body"
        rows={6}
        required
        placeholder="Write your announcement..."
        className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white placeholder:text-slate-500"
      />

      <div className="mt-4 flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" name="pinned" className="accent-blue-600" />
          Pin to top
        </label>

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {pending ? "Publishing…" : "Publish Announcement"}
        </button>
      </div>

      {state.message && (
        <p
          className={`mt-4 text-sm ${
            state.ok ? "text-emerald-400" : "text-red-400"
          }`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
