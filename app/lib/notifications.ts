// ─── PFLX Notification Service ────────────────────────────────────
// Pages hand the news to /api/notify, which posts it to Slack and Discord.
// The keys and posting links stay on the server (see connectionKeys.ts).
import { getToken } from "./pflxAuth";

export interface NotificationPayload {
  event: NotificationEvent;
  title: string;
  message: string;
  fields?: { name: string; value: string; inline?: boolean }[];
  color?: string; // hex color for embed
  emoji?: string; // leading emoji
  url?: string;   // optional link
}

export type NotificationEvent =
  | "pitch_submitted"
  | "pitch_approved"
  | "pitch_rejected"
  | "xc_awarded"
  | "job_posted"
  | "job_hired"
  | "task_approved"
  | "task_rejected"
  | "leaderboard_update"
  | "studio_tax"
  | "entry_fee_paid"
  | "residual_earned"
  | "badge_awarded"
  | "rank_up"
  | "custom";

export interface NotificationSettings {
  enabledEvents: NotificationEvent[];
  slackChannel?: string; // Override channel (if webhook supports it)
  mentionAdmins?: boolean;
}

const EVENT_COLORS: Record<NotificationEvent, string> = {
  pitch_submitted: "#4f8ef7",
  pitch_approved: "#22c55e",
  pitch_rejected: "#ef4444",
  xc_awarded: "#a78bfa",
  job_posted: "#00d4ff",
  job_hired: "#f59e0b",
  task_approved: "#22c55e",
  task_rejected: "#ef4444",
  leaderboard_update: "#f5c842",
  studio_tax: "#94a3b8",
  entry_fee_paid: "#22c55e",
  residual_earned: "#a78bfa",
  badge_awarded: "#f5c842",
  rank_up: "#f59e0b",
  custom: "#00d4ff",
};

const EVENT_EMOJIS: Record<NotificationEvent, string> = {
  pitch_submitted: "💡",
  pitch_approved: "✅",
  pitch_rejected: "❌",
  xc_awarded: "⚡",
  job_posted: "📋",
  job_hired: "🤝",
  task_approved: "🎯",
  task_rejected: "🔄",
  leaderboard_update: "🏆",
  studio_tax: "🏛️",
  entry_fee_paid: "🎟️",
  residual_earned: "💰",
  badge_awarded: "🏅",
  rank_up: "📈",
  custom: "📢",
};

// ─── Format for Slack ─────────────────────────────────────────────
export function formatSlackPayload(notif: NotificationPayload) {
  const emoji = notif.emoji || EVENT_EMOJIS[notif.event] || "📢";
  const color = notif.color || EVENT_COLORS[notif.event] || "#00d4ff";

  const blocks: any[] = [
    {
      type: "header",
      text: { type: "plain_text", text: `${emoji} ${notif.title}`, emoji: true },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: notif.message },
    },
  ];

  if (notif.fields && notif.fields.length > 0) {
    blocks.push({
      type: "section",
      fields: notif.fields.map(f => ({
        type: "mrkdwn",
        text: `*${f.name}*\n${f.value}`,
      })),
    });
  }

  if (notif.url) {
    blocks.push({
      type: "actions",
      elements: [{
        type: "button",
        text: { type: "plain_text", text: "Open in PFLX →", emoji: true },
        url: notif.url,
        style: "primary",
      }],
    });
  }

  blocks.push({
    type: "context",
    elements: [{ type: "mrkdwn", text: `PFLX X-Coin System • ${new Date().toLocaleString()}` }],
  });

  return {
    blocks,
    attachments: [{ color }],
  };
}

// ─── Format for Discord ───────────────────────────────────────────
export function formatDiscordPayload(notif: NotificationPayload) {
  const emoji = notif.emoji || EVENT_EMOJIS[notif.event] || "📢";
  const color = parseInt((notif.color || EVENT_COLORS[notif.event] || "#00d4ff").replace("#", ""), 16);

  const embed: any = {
    title: `${emoji} ${notif.title}`,
    description: notif.message,
    color,
    timestamp: new Date().toISOString(),
    footer: { text: "PFLX X-Coin System" },
  };

  if (notif.fields && notif.fields.length > 0) {
    embed.fields = notif.fields.map(f => ({
      name: f.name,
      value: f.value,
      inline: f.inline !== false,
    }));
  }

  if (notif.url) {
    embed.url = notif.url;
  }

  return { embeds: [embed] };
}

// ─── Send notification to all configured platforms ────────────────
export async function sendNotification(notif: NotificationPayload): Promise<{ slack: boolean; discord: boolean; error?: string }> {
  try {
    const res = await fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-pflx-token": getToken() },
      body: JSON.stringify(notif),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) console.warn("[PFLX Notify] Not sent:", res.status, d.error || "");
    return { slack: !!d.slack, discord: !!d.discord, error: d.error };
  } catch (err) {
    console.warn("[PFLX Notify] Not sent:", err);
    return { slack: false, discord: false, error: "Could not reach the server." };
  }
}

// ─── Convenience helpers for common events ────────────────────────

export function notifyPitchSubmitted(playerName: string, pitchTitle: string, pathway: string) {
  return sendNotification({
    event: "pitch_submitted",
    title: "New Project Pitch Submitted",
    message: `*${playerName}* submitted a new pitch for the *${pathway}* pathway.`,
    fields: [
      { name: "Project", value: pitchTitle },
      { name: "Pathway", value: pathway },
      { name: "Status", value: "⏳ Awaiting Review" },
    ],
  });
}

export function notifyPitchApproved(playerName: string, pitchTitle: string, jobCount: number) {
  return sendNotification({
    event: "pitch_approved",
    title: "Project Pitch Approved!",
    message: `*${playerName}*'s pitch has been approved and is now live on the Pathway Portal.`,
    fields: [
      { name: "Project", value: pitchTitle },
      { name: "Jobs Created", value: `${jobCount} roles open` },
      { name: "Status", value: "✅ Approved → Live" },
    ],
  });
}

export function notifyXCAward(playerName: string, amount: number, reason: string, taxDeducted?: number) {
  const fields = [
    { name: "Player", value: playerName },
    { name: "XC Earned", value: `⚡ ${amount.toLocaleString()} XC` },
    { name: "Reason", value: reason },
  ];
  if (taxDeducted && taxDeducted > 0) {
    fields.push({ name: "Studio Tax", value: `🏛️ -${taxDeducted} XC` });
  }
  return sendNotification({
    event: "xc_awarded",
    title: "X-Coin Awarded",
    message: `*${playerName}* earned *${amount.toLocaleString()} XC*!`,
    fields,
  });
}

export function notifyTaskApproved(playerName: string, taskTitle: string, xcAwarded: number) {
  return sendNotification({
    event: "task_approved",
    title: "Task Approved",
    message: `*${playerName}*'s submission for "${taskTitle}" has been approved.`,
    fields: [
      { name: "Task", value: taskTitle },
      { name: "XC Awarded", value: `⚡ ${xcAwarded.toLocaleString()} XC` },
    ],
  });
}

export function notifyJobHired(playerName: string, jobTitle: string, projectTitle: string) {
  return sendNotification({
    event: "job_hired",
    title: "Player Hired for Job",
    message: `*${playerName}* has been hired as *${jobTitle}*!`,
    fields: [
      { name: "Job", value: jobTitle },
      { name: "Project", value: projectTitle },
    ],
  });
}

export function notifyBadgeAwarded(playerName: string, badgeName: string, xc: number) {
  return sendNotification({
    event: "badge_awarded",
    title: "Badge Awarded",
    message: `*${playerName}* earned the *${badgeName}* badge!`,
    fields: [
      { name: "Badge", value: `🏅 ${badgeName}` },
      { name: "XC Value", value: `⚡ ${xc.toLocaleString()} XC` },
    ],
  });
}

export function notifyRankUp(playerName: string, newRank: string, level: number) {
  return sendNotification({
    event: "rank_up",
    title: "Pro Rank Up!",
    message: `*${playerName}* has reached *${newRank}* (Level ${level})! 🎉`,
    fields: [
      { name: "New Rank", value: `📈 ${newRank}` },
      { name: "Level", value: `${level}` },
    ],
    color: "#f59e0b",
  });
}

// ─── DarkCampus X-Bot Notification ───────────────────────────────
// Sends a notification to DarkCampus #Terminal via the PFLX Bridge API.
// X-Bot will post it on Terminal and bridge to Discord/Slack #missioncontrol.

export async function notifyDarkCampus(opts: {
  type: "job" | "project" | "task" | "checkpoint";
  title: string;
  description?: string;
  postedBy?: string;
  xc?: number;
  badges?: string[];
  url?: string;
  channels?: string[]; // DarkCampus channel IDs to notify (empty = Terminal only)
}): Promise<boolean> {
  try {
    const bridgeUrl = typeof window !== "undefined"
      ? "/api/pflx-bridge"
      : (process.env.NEXT_PUBLIC_BRIDGE_URL || "/api/pflx-bridge");

    // Append apply message to description
    const applyNote = "\n\n→ Navigate to Task Management in the X-Coin app to apply.";
    const fullDescription = (opts.description || "") + applyNote;

    const res = await fetch(bridgeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "notify_darkcampus",
        ...opts,
        description: fullDescription,
        channels: opts.channels || [],
      }),
    });
    if (!res.ok) {
      console.warn("[PFLX Notify] DarkCampus notification failed:", res.status);
      return false;
    }
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.warn("[PFLX Notify] DarkCampus notification error:", err);
    return false;
  }
}
