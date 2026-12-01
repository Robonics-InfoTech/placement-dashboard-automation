import AnnouncementForm from "@/components/college/AnnouncementForm";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId } from "@/lib/auth/server";

interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: string;
  is_pinned: boolean;
  published_at: string;
}

export default async function AnnouncementsPage() {
  const collegeId = await getCurrentCollegeId();

  let query = supabaseAdmin
    .from("announcements")
    .select("id, title, body, priority, is_pinned, published_at")
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(50);

  if (collegeId) {
    query = query.eq("tenant_id", collegeId);
  }

  const { data } = await query;
  const announcements = (data ?? []) as Announcement[];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Announcements</h1>
        <p className="mt-2 text-slate-400">
          Publish announcements for students in your college.
        </p>
      </div>

      <AnnouncementForm />

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">
          Published ({announcements.length})
        </h2>

        {announcements.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No announcements yet.
          </p>
        ) : (
          <ul className="space-y-4">
            {announcements.map((announcement) => (
              <li
                key={announcement.id}
                className="rounded-lg border border-slate-800 bg-slate-950/40 p-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-semibold text-white">
                    {announcement.is_pinned ? "📌 " : ""}
                    {announcement.title}
                  </h3>
                  <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs font-medium capitalize text-blue-300">
                    {announcement.priority}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">
                  {announcement.body}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {new Date(announcement.published_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
