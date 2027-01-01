// Daily easter egg hunt (client: public/assets/eggs.js, hidden page: public/vault.html).
// - Each day (Lagos time) three stars hide on three pages, each in one of two spots, and a new secret word is picked.
//   Both come from the date and a random secret kept in the database, so the public code can't give them away.
// - A page learns only whether it has a star today. The word goes only to a signed-in player who has found all
//   three of today's stars.
// - The first signed-in player to open the vault with today's word is the day's first finder. The Hub records the
//   order itself, so nobody needs to send a screenshot. Admins and the owner can look around but aren't ranked.
import { isAdmin } from "./admin.js";
import { forgetStats } from "./stats.js";

const PAGES = ["training", "rankings", "announcements", "members", "tournaments", "events", "suggest", "1v1"];
const WORDS = ["lord", "turtle", "crystal", "emblem", "blink", "flicker", "minion", "tower", "jungle", "retri", "gank", "buff",
  "savage", "maniac", "legend", "mythic", "lane", "roam", "combo", "ult", "shield", "aegis", "sprint", "execute", "purify",
  "rift", "dawn", "nexus", "unity", "glory", "honor", "rally", "ambush", "comeback", "carry", "tank", "mage", "assassin",
  "marksman", "fighter", "support", "rotation", "objective", "draft", "ban", "pick", "scrim", "victory", "defeat", "mvp"];
const now = () => new Date().toISOString();
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);
export const dayOf = (t = Date.now()) => new Date(t + 3600e3).toISOString().slice(0, 10);   // Lagos is UTC+1 all year

let secret = null;
async function seed(env) {
  if (secret) return secret;
  let r = await env.DB.prepare("SELECT value FROM egg_config WHERE key='seed'").first();
  if (!r) {
    const v = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare("INSERT INTO egg_config (key, value) VALUES ('seed', ?) ON CONFLICT(key) DO NOTHING").bind(v).run();
    r = await env.DB.prepare("SELECT value FROM egg_config WHERE key='seed'").first();
  }
  return (secret = r.value);
}
// Today's stars ({ n, page, spot }) and word.
export async function puzzle(env, day = dayOf()) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode((await seed(env)) + ":" + day)));
  const pool = [...PAGES], stars = [];
  for (let i = 0; i < 3; i++) stars.push({ n: i + 1, page: pool.splice(h[i] % pool.length, 1)[0], spot: h[3 + i] % 2 });
  return { stars, word: WORDS[((h[6] << 8) | h[7]) % WORDS.length] };
}
const starsFound = async (env, id, day) => (await env.DB.prepare("SELECT kind FROM egg_days WHERE day=? AND player_id=? AND kind LIKE 'star:%'").bind(day, id).all()).results.map(x => x.kind.slice(5));

export async function eggApi({ req, env, url, body: b, me }) {
  const p = url.pathname, m = req.method, day = dayOf();
  // Does this page have a star today? Anyone can ask; the answer is only about the page that asks.
  if (p === "/api/egg/spot" && m === "GET") {
    const page = String(url.searchParams.get("page") || ""), z = await puzzle(env, day), s = z.stars.find(x => x.page === page);
    const found = s && me ? (await starsFound(env, me.id, day)).includes(page) : false;
    return json({ ok: true, day, star: s ? { spot: s.spot, found } : null });
  }
  if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);

  if (p === "/api/egg/star" && m === "POST") {
    const page = String(b.page || ""), z = await puzzle(env, day);
    if (!z.stars.some(x => x.page === page)) return bad("No star here today.", 404);
    await env.DB.prepare("INSERT INTO egg_days (day, player_id, kind, at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING").bind(day, me.id, "star:" + page, now()).run();
    const found = (await starsFound(env, me.id, day)).filter(x => z.stars.some(s => s.page === x)).length;
    return json({ ok: true, found, ...(found >= 3 ? { word: z.word } : {}) });
  }
  // Is this today's word? Only for a player who has found all three stars today.
  if (p === "/api/egg/word" && m === "GET") {
    const z = await puzzle(env, day), w = String(url.searchParams.get("w") || "").trim().toLowerCase();
    const three = (await starsFound(env, me.id, day)).filter(x => z.stars.some(s => s.page === x)).length >= 3;
    return json({ ok: true, match: three && w === z.word });
  }
  if (p === "/api/egg/vault" && m === "POST") {
    const z = await puzzle(env, day), w = String(b.w || "").trim().toLowerCase();
    const three = (await starsFound(env, me.id, day)).filter(x => z.stars.some(s => s.page === x)).length >= 3;
    if (!three || w !== z.word) return json({ ok: false, shut: true, error: "The vault stays shut. Find today's three stars first." }, 403);
    const staff = isAdmin(env, me);
    if (!staff) {
      const r = await env.DB.prepare("INSERT INTO egg_days (day, player_id, kind, at) VALUES (?,?,'vault',?) ON CONFLICT DO NOTHING RETURNING at").bind(day, me.id, now()).first();
      if (r) forgetStats();
    }
    const list = (await env.DB.prepare("SELECT e.player_id, e.at, p.ign, p.name FROM egg_days e LEFT JOIN players p ON p.id=e.player_id WHERE e.kind='vault' AND e.day=? ORDER BY e.at LIMIT 50").bind(day).all()).results;
    const place = staff ? null : list.findIndex(x => x.player_id === me.id) + 1 || null;
    const first = list[0] ? { name: list[0].ign || list[0].name || "A player", you: list[0].player_id === me.id, at: list[0].at } : null;
    return json({ ok: true, staff, place, first, finders: list.length });
  }
  // Admins: today's finders, in order.
  if (p === "/api/egg/today" && m === "GET") {
    if (!isAdmin(env, me)) return bad("Not found", 404);
    const list = (await env.DB.prepare("SELECT e.at, p.ign, p.name FROM egg_days e LEFT JOIN players p ON p.id=e.player_id WHERE e.kind='vault' AND e.day=? ORDER BY e.at LIMIT 20").bind(day).all()).results;
    return json({ ok: true, day, finders: list.map(x => ({ name: x.ign || x.name || "Former player", at: x.at })) });
  }
  return bad("Not found", 404);
}
export const eggForget = (env, id) => [env.DB.prepare("DELETE FROM egg_days WHERE player_id=?").bind(id)];
