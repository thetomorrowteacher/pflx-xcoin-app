// Cloudflare Worker entry for X-Coin: the OpenNext build plus the scheduled job that
// vercel.json "crons" ran (/api/cron-scan every 4 hours). On Vercel, cron-scan POSTs to
// /api/scan-comms; here the Worker does that POST itself, with "Authorization: Bearer
// <CRON_SECRET>", so the Worker never has to fetch its own public address.
// @ts-ignore: created by `opennextjs-cloudflare build`
import handler from "./.open-next/worker.js";

// Cron expression (must match wrangler.jsonc "triggers.crons") -> request to make.
const JOBS = {
  "0 */4 * * *": { path: "/api/scan-comms", method: "POST", body: JSON.stringify({ source: "both" }) },
};

export default {
  fetch: handler.fetch,

  async scheduled(event, env, ctx) {
    const job = JOBS[event.cron];
    if (!job) { console.warn("No job for cron", event.cron); return; }
    if (!env.CRON_SECRET) { console.warn("CRON_SECRET is not set; skipped", job.path); return; }
    const base = env.XCOIN_BASE_URL || "https://pflx-xcoin-app.prototypeflx.workers.dev";
    const req = new Request(new URL(job.path, base), {
      method: job.method,
      body: job.body,
      headers: {
        Authorization: "Bearer " + env.CRON_SECRET,
        "Content-Type": "application/json",
        "User-Agent": "pflx-cloudflare-cron",
      },
    });
    const res = await handler.fetch(req, env, ctx);
    console.log("cron", event.cron, job.path, res.status);
  },
};
