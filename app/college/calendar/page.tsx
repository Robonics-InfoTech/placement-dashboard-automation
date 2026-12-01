import PlacementCalendar, {
  type CalendarEvent,
} from "@/components/college/PlacementCalendar";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getCurrentCollegeId } from "@/lib/auth/server";

interface DriveRow {
  id: string;
  drive_name: string | null;
  drive_date: string | null;
  registration_deadline: string | null;
  venue: string | null;
  drive_mode: string | null;
  status: string | null;
}

interface BlackoutRow {
  id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  blackout_type: string | null;
}

export default async function CalendarPage() {
  const collegeId = await getCurrentCollegeId();

  const [drivesResult, blackoutsResult] = await Promise.all([
    supabaseAdmin
      .from("placement_drives")
      .select(
        "id, drive_name, drive_date, registration_deadline, venue, drive_mode, status"
      )
      .is("deleted_at", null)
      .order("drive_date", { ascending: true }),
    supabaseAdmin
      .from("academic_blackouts")
      .select("id, title, description, start_date, end_date, blackout_type")
      .eq("is_active", true),
  ]);

  const drives = (drivesResult.data ?? []) as DriveRow[];
  const blackouts = (blackoutsResult.data ?? []) as BlackoutRow[];

  const events: CalendarEvent[] = [];

  for (const drive of drives) {
    if (drive.drive_date) {
      events.push({
        id: `drive-${drive.id}`,
        date: drive.drive_date,
        title: drive.drive_name || "Placement drive",
        kind: "drive",
        detail: [drive.venue, drive.drive_mode].filter(Boolean).join(" · "),
      });
    }
    if (drive.registration_deadline) {
      events.push({
        id: `deadline-${drive.id}`,
        date: drive.registration_deadline,
        title: `Registration closes: ${drive.drive_name || "drive"}`,
        kind: "deadline",
      });
    }
  }

  for (const blackout of blackouts) {
    events.push({
      id: `blackout-${blackout.id}`,
      date: blackout.start_date,
      title: blackout.title,
      kind: "blackout",
      detail:
        blackout.start_date === blackout.end_date
          ? blackout.blackout_type || undefined
          : `until ${new Date(`${blackout.end_date}T00:00:00`).toLocaleDateString()}`,
    });
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Placement Calendar</h1>
        <p className="mt-2 text-slate-400">
          Drives, registration deadlines and academic blackouts
          {collegeId ? " for your college" : ""}.
        </p>
      </div>

      <PlacementCalendar events={events} />
    </div>
  );
}
