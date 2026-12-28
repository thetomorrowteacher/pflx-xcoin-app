// Slack / Discord keys live in the server's own settings.
// Server settings (Vercel → Settings → Environment Variables):
//   SLACK_BOT_TOKEN       lets X-Bot read the scan channel
//   SLACK_WEBHOOK_URL     posts X-Coin news to Slack (optional)
//   DISCORD_BOT_TOKEN     the X-Bot Discord bot
//   DISCORD_WEBHOOK_URL   posts X-Coin news to Discord
// A key saved the older way is only used while the matching
// server setting is empty. Server code only: never import this from a page.
type Row = Record<string, any>;
type Env = Record<string, string | undefined>;

const FIELDS: Record<string, string> = {
  slackBotToken: "SLACK_BOT_TOKEN",
  slackWebhookUrl: "SLACK_WEBHOOK_URL",
  discordBotToken: "DISCORD_BOT_TOKEN",
  discordWebhookUrl: "DISCORD_WEBHOOK_URL",
};
const envVal = (env: Env, field: string) => String(env[FIELDS[field]] || "").trim();

/** The row plus the keys the server should use. Never send this to a browser. */
export function withKeys(row: Row | null | undefined, env: Env = process.env): Row {
  const out: Row = { ...(row || {}) };
  for (const f of Object.keys(FIELDS)) out[f] = envVal(env, f) || String(out[f] || "").trim();
  return out;
}

/** What a browser may see: every plain setting, and where each key is ("server", "old" or ""). */
export function forBrowser(row: Row | null | undefined, env: Env = process.env): Row {
  const out: Row = { ...(row || {}) };
  const keys: Row = {};
  for (const f of Object.keys(FIELDS)) {
    keys[f] = envVal(env, f) ? "server" : out[f] ? "old" : "";
    delete out[f];
  }
  out.keys = keys;
  return out;
}

/** The row to save: plain settings from the page, never a key from it. An old
 *  key stays only until the server has its own, so saving never disconnects. */
export function forSaving(oldRow: Row | null | undefined, body: Row, env: Env = process.env): Row {
  const out: Row = { ...(oldRow || {}) };
  for (const [k, v] of Object.entries(body || {})) if (!(k in FIELDS) && k !== "keys") out[k] = v;
  for (const f of Object.keys(FIELDS)) if (envVal(env, f)) out[f] = "";
  return out;
}
