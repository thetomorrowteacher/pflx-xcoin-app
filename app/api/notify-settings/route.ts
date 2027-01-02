import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { forBrowser, forSaving } from "../../lib/connectionKeys";
import { requireHost } from "../../lib/serverAuth";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hyxiagexyptzvetqjmnj.supabase.co",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ""
);

const KEY = "notificationSettings";

// GET — return current notification settings, never a key or a posting link

// Never prerender at build time — this route does live work (Supabase / external
// services). Build-time prerendering hung the July 15 Vercel deploy on /api/diag;
// same failure mode applies to any zero-arg GET route.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("app_data")
      .select("data")
      .eq("key", KEY)
      .single();

    if (error || !data) {
      // Return defaults
      return NextResponse.json(forBrowser({
        discordGuildId: "",
        discordChannelId: "",
        enabledEvents: [
          "pitch_submitted", "pitch_approved", "pitch_rejected",
          "xc_awarded", "task_approved", "job_hired",
          "badge_awarded", "rank_up",
        ],
        slackChannel: "#pflx-xcoin-feed",
        mentionAdmins: true,
      }));
    }
    return NextResponse.json(forBrowser(data.data));
  } catch (err) {
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

// POST — save notification settings (hosts only; keys are never accepted here)
export async function POST(req: Request) {
  try {
    const who = await requireHost(req);
    if ("error" in who) return NextResponse.json({ error: who.error }, { status: who.status });
    const body = await req.json();
    // Read first: a failed read must stop the save, or it would wipe the row.
    const old = await supabase.from("app_data").select("data").eq("key", KEY).maybeSingle();
    if (old.error) throw old.error;
    const { error } = await supabase.from("app_data").upsert(
      { key: KEY, data: forSaving(old.data?.data, body), updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
