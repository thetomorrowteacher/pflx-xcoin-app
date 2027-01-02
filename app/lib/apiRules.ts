// Who may call each /api route of this app (checked by middleware.ts, see apiGuard.ts).
//   open    anyone: the route checks the caller itself, or it is a page visit that can't carry a header
//   cron    our own scheduled and server calls, or a signed-in player
//   player  anyone signed in      host  hosts only
export type Rule = "open" | "cron" | "player" | "host";

// Anything not listed needs a signed-in player to read or write.
export const RULES: Record<string, Partial<Record<"GET" | "POST", Rule>>> = {
  "/api/discord-interact": { POST: "open" },   // Discord, checked by its signature
  "/api/resend-webhook": { GET: "open", POST: "open" }, // Resend, checked by its signature
  "/api/send-email": { GET: "open", POST: "open" },     // checks its own server password
  "/api/chat-bridge": { POST: "open" },        // checks its own server password
  "/api/cron-scan": { GET: "open" },           // checks the schedule password
  "/api/linkedin/auth": { GET: "open" },
  "/api/linkedin/callback": { GET: "open" },
  "/api/scan-comms": { GET: "host", POST: "cron" },
  "/api/diag": { GET: "host" },
  "/api/email-events": { GET: "host" },
  "/api/notify": { POST: "host" },
  "/api/notify-settings": { GET: "host", POST: "host" },
};
