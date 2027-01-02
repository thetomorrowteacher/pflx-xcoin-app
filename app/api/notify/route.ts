import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { withKeys } from "../../lib/connectionKeys";
import { requireHost } from "../../lib/serverAuth";
import { formatSlackPayload, formatDiscordPayload, type NotificationPayload } from "../../lib/notifications";

// Posts X-Coin news to Slack and Discord from the server, so no page ever needs
// a key or a posting link. Hosts only: every caller is a host page.
export const dynamic = "force-dynamic";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hyxiagexyptzvetqjmnj.supabase.co",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ""
);

async function post(url: string, host: RegExp, payload: unknown): Promise<boolean> {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !host.test(u.hostname)) return false;
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) console.warn("[notify]", u.hostname, "answered", res.status);
    return res.ok;
  } catch { return false; }
}

export async function POST(req: Request) {
  const who = await requireHost(req);
  if ("error" in who) return NextResponse.json({ slack: false, discord: false, error: who.error }, { status: who.status });
  try {
    const body = await req.json();
    const only = body.only === "slack" || body.only === "discord" ? body.only : "";
    const test = body.test === true;
    const notif: NotificationPayload = test
      ? { event: "custom", emoji: "🧪", title: "PFLX Test Notification", message: "If you see this, your integration is working! 🎉" }
      : body;
    if (!notif.event || !notif.title || !notif.message) return NextResponse.json({ slack: false, discord: false, error: "Nothing to send." }, { status: 400 });

    const { data, error } = await supabase.from("app_data").select("data").eq("key", "notificationSettings").maybeSingle();
    if (error) throw error;
    const cfg = withKeys(data?.data);
    if (!test && cfg.enabledEvents?.length > 0 && !cfg.enabledEvents.includes(notif.event)) return NextResponse.json({ slack: false, discord: false });

    const [slack, discord] = await Promise.all([
      cfg.slackWebhookUrl && only !== "discord" ? post(cfg.slackWebhookUrl, /^hooks\.slack\.com$/, formatSlackPayload(notif)) : false,
      cfg.discordWebhookUrl && only !== "slack" ? post(cfg.discordWebhookUrl, /^((ptb|canary)\.)?discord(app)?\.com$/, formatDiscordPayload(notif)) : false,
    ]);
    return NextResponse.json({ slack, discord });
  } catch {
    return NextResponse.json({ slack: false, discord: false, error: "Could not send." }, { status: 500 });
  }
}
