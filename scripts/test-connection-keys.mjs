// node --experimental-strip-types scripts/test-connection-keys.mjs
import { withKeys, forBrowser, forSaving } from "../app/lib/connectionKeys.ts";
let bad = 0; const ok = (n, c) => { console.log((c ? "ok   " : "FAIL ") + n); if (!c) bad++; };
const row = { slackBotToken: "old-s", discordBotToken: "old-d", discordWebhookUrl: "old-w", slackChannel: "#a", enabledEvents: ["xc_awarded"] };
const E = { SLACK_BOT_TOKEN: "new-s", DISCORD_BOT_TOKEN: "new-d" };
ok("old keys work while the server has none", withKeys(row, {}).slackBotToken === "old-s");
ok("server keys win, the rest falls back", withKeys(row, E).slackBotToken === "new-s" && withKeys(row, E).discordWebhookUrl === "old-w");
ok("no row still gets server keys", withKeys(null, E).discordBotToken === "new-d");
const b = forBrowser(row, E);
ok("a browser never gets a key", !/old-|new-/.test(JSON.stringify(b)));
ok("a browser sees where each key is", b.keys.slackBotToken === "server" && b.keys.discordWebhookUrl === "old" && b.keys.slackWebhookUrl === "");
ok("a browser keeps the plain settings", b.slackChannel === "#a" && b.enabledEvents.length === 1);
const s = forSaving(row, { ...b, slackChannel: "#b", slackBotToken: "typed" }, {});
ok("saving ignores a typed key and keeps the old one for now", s.slackBotToken === "old-s" && s.slackChannel === "#b" && !("keys" in s));
const t = forSaving(row, { slackChannel: "#b" }, E);
ok("saving clears an old key once the server has its own", t.slackBotToken === "" && t.discordBotToken === "" && t.discordWebhookUrl === "old-w");
console.log(bad ? bad + " FAILED" : "ALL PASS"); process.exit(bad ? 1 : 0);
