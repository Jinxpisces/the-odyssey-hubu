// Daily easter egg hunt (client: public/assets/eggs.js, hidden page: public/vault.html).
// - Each day (Lagos time) three stars hide on three pages, each in one of two spots, and a new secret word is picked.
//   Both come from the date and a random secret kept in the database, so the public code can't give them away.
// - A page learns only whether it has a star today. The word goes only to a signed-in player who has found all
//   three of today's stars.
// - The first signed-in player to open the vault with today's word is the day's first finder. The Hub records the
//   order itself, so nobody needs to send a screenshot. Anyone signed in can play, admins and the owner included.
import { isAdmin } from "./admin.js";
import { forgetStats } from "./stats.js";
import { shownIgn } from "./names.js";

const PAGES = ["training", "rankings", "announcements", "members", "tournaments", "events", "suggest", "1v1"];
const WORDS = ["lord", "turtle", "crystal", "emblem", "blink", "flicker", "minion", "tower", "jungle", "retri", "gank", "buff",
  "savage", "maniac", "legend", "mythic", "lane", "roam", "combo", "ult", "shield", "aegis", "sprint", "execute", "purify",
  "rift", "dawn", "nexus", "unity", "glory", "honor", "rally", "ambush", "comeback", "carry", "tank", "mage", "assassin",
  "marksman", "fighter", "support", "rotation", "objective", "draft", "ban", "pick", "scrim", "victory", "defeat", "mvp"];
const now = () => new Date().toISOString();
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);
export const dayOf = (t = Date.now()) => new Date(t + 3600e3).toISOString().slice(0, 10);   // Lagos is UTC+1 all year

// Weekly points: each day, 1st to the vault gets 5, 2nd 3, 3rd 2, and every other finder 1.
// A week runs Monday to Sunday, Lagos time. Top scorer: most points, then most first places, then who got there first.
export const POINTS = [5, 3, 2], POINTS_REST = 1;
export function weekOf(day = dayOf()) {
  const d = new Date(day + "T00:00:00Z"), back = (d.getUTCDay() + 6) % 7;
  const start = new Date(d - back * 864e5).toISOString().slice(0, 10), end = new Date(d - back * 864e5 + 6 * 864e5).toISOString().slice(0, 10);
  return { start, end };
}
export async function weekBoard(env, { start, end }, limit = 10) {
  // gone = the player deleted their profile: their points stay on the board under the name they had, with no card.
  const rows = (await env.DB.prepare(`SELECT r.player_id, r.gone, MAX(r.last_then) AS then_name, p.ign, p.ign_ok, p.name,
      SUM(CASE r.place WHEN 1 THEN ${POINTS[0]} WHEN 2 THEN ${POINTS[1]} WHEN 3 THEN ${POINTS[2]} ELSE ${POINTS_REST} END) AS points,
      SUM(r.place = 1) AS firsts, COUNT(*) AS days, MAX(r.at) AS last_at
    FROM (SELECT player_id, day, at, (left_at IS NOT NULL) AS gone,
        FIRST_VALUE(ign_then) OVER (PARTITION BY player_id, (left_at IS NOT NULL) ORDER BY at DESC) AS last_then,
        ROW_NUMBER() OVER (PARTITION BY day ORDER BY at) AS place FROM egg_days WHERE kind='vault' AND day BETWEEN ? AND ?) r
    LEFT JOIN players p ON p.id = r.player_id AND r.gone = 0
    GROUP BY r.player_id, r.gone ORDER BY points DESC, firsts DESC, last_at ASC LIMIT ?`).bind(start, end, limit).all()).results;
  return rows.map((x, i) => {
    const cur = x.gone ? null : shownIgn(x.ign, x.ign_ok) || null, tn = shownIgn(x.then_name, x.ign_ok), then = tn || cur || "Former player";
    return { rank: i + 1, id: x.gone ? null : x.player_id, name: x.gone ? then : cur || then, then, ...(cur && tn && cur !== tn ? { now: cur, pid: x.player_id } : {}),
      points: x.points, firsts: x.firsts, days: x.days };
  });
}
// A finished week's winner reads with the name they had that week, plus their name now if it changed.
const pastWinner = x => x ? { rank: x.rank, name: x.then, ...(x.now ? { now: x.now, pid: x.pid } : {}), points: x.points, firsts: x.firsts, days: x.days } : null;
const finderName = x => x.left_at ? shownIgn(x.ign_then) || "Former player" : shownIgn(x.ign, x.ign_ok) || shownIgn(x.ign_then, x.ign_ok) || "A player";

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
const starsFound = async (env, id, day) => (await env.DB.prepare("SELECT kind FROM egg_days WHERE day=? AND player_id=? AND kind LIKE 'star:%' AND left_at IS NULL").bind(day, id).all()).results.map(x => x.kind.slice(5));

export async function eggApi({ req, env, url, body: b, me }) {
  const p = url.pathname, m = req.method, day = dayOf();
  // Does this page have a star today? Anyone can ask; the answer is only about the page that asks.
  if (p === "/api/egg/spot" && m === "GET") {
    const page = String(url.searchParams.get("page") || ""), z = await puzzle(env, day), s = z.stars.find(x => x.page === page);
    const found = s && me ? (await starsFound(env, me.id, day)).includes(page) : false;
    return json({ ok: true, day, star: s ? { spot: s.spot, found } : null });
  }
  // This week's points board. Anyone can see it, like the Rankings page.
  if (p === "/api/egg/week" && m === "GET") {
    const w = weekOf(day), board = await weekBoard(env, w);
    const mine = me ? board.find(x => x.id === me.id) || null : null;
    let today = null;
    if (me) {
      const z = await puzzle(env, day), kinds = (await env.DB.prepare("SELECT kind FROM egg_days WHERE day=? AND player_id=? AND left_at IS NULL").bind(day, me.id).all()).results.map(x => x.kind);
      today = { stars: kinds.filter(k => k.startsWith("star:") && z.stars.some(s => "star:" + s.page === k)).length, vault: kinds.includes("vault") };
    }
    return json({ ok: true, ...w, points: { first: POINTS[0], second: POINTS[1], third: POINTS[2], rest: POINTS_REST }, board: board.map(({ id, pid, then, now, ...x }) => x), me: mine && { rank: mine.rank, points: mine.points }, today });
  }
  if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);

  if (p === "/api/egg/star" && m === "POST") {
    const page = String(b.page || ""), z = await puzzle(env, day);
    if (!z.stars.some(x => x.page === page)) return bad("No star here today.", 404);
    await env.DB.prepare("INSERT INTO egg_days (day, player_id, kind, at, ign_then) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING").bind(day, me.id, "star:" + page, now(), me.ign || me.name).run();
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
    {
      const r = await env.DB.prepare("INSERT INTO egg_days (day, player_id, kind, at, ign_then) VALUES (?,?,'vault',?,?) ON CONFLICT DO NOTHING RETURNING at").bind(day, me.id, now(), me.ign || me.name).first();
      if (r) forgetStats();
    }
    const list = (await env.DB.prepare("SELECT e.player_id, e.at, e.ign_then, e.left_at, p.ign, p.ign_ok, p.name FROM egg_days e LEFT JOIN players p ON p.id=e.player_id AND e.left_at IS NULL WHERE e.kind='vault' AND e.day=? ORDER BY e.at LIMIT 50").bind(day).all()).results;
    const place = list.findIndex(x => x.player_id === me.id && !x.left_at) + 1 || null;
    const first = list[0] ? { name: finderName(list[0]), you: list[0].player_id === me.id && !list[0].left_at, at: list[0].at } : null;
    const wk = weekOf(day), board = await weekBoard(env, wk, 50), mine = board.find(x => x.id === me.id);
    return json({ ok: true, place, first, finders: list.length, earned: place ? (POINTS[place - 1] || POINTS_REST) : 0,
      week: { ...wk, top: board.slice(0, 5).map(({ id, pid, then, now, ...x }) => x), me: mine ? { rank: mine.rank, points: mine.points } : null } });
  }
  // Admins: today's finders, in order.
  if (p === "/api/egg/today" && m === "GET") {
    if (!isAdmin(env, me)) return bad("Not found", 404);
    const list = (await env.DB.prepare("SELECT e.at, e.ign_then, e.left_at, p.ign, p.ign_ok, p.name FROM egg_days e LEFT JOIN players p ON p.id=e.player_id AND e.left_at IS NULL WHERE e.kind='vault' AND e.day=? ORDER BY e.at LIMIT 20").bind(day).all()).results;
    const w = weekOf(day), last = weekOf(new Date(new Date(w.start + "T00:00:00Z") - 864e5).toISOString().slice(0, 10));
    const [board, prev] = await Promise.all([weekBoard(env, w), weekBoard(env, last, 1)]);
    return json({ ok: true, day, finders: list.map(x => ({ name: finderName(x), at: x.at })),
      week: { ...w, board: board.map(({ id, pid, then, now, ...x }) => x) }, last_week: { ...last, winner: pastWinner(prev[0]) } });
  }
  return bad("Not found", 404);
}
// Deleting a profile keeps their hunt finds in the history under their name, so past boards and badges stay as they were.
export const eggForget = (env, id) => [env.DB.prepare("UPDATE egg_days SET ign_then=COALESCE(ign_then, (SELECT COALESCE(ign, name) FROM players WHERE id=?)), left_at=? WHERE player_id=? AND left_at IS NULL").bind(id, new Date().toISOString(), id)];
