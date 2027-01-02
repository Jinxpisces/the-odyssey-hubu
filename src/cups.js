// 1v1 tournaments ("cups") on the Hub.
// - The organiser makes a cup with a closing time. Signed-in players with a player card sign up until then.
// - The organiser presses one button to draw the bracket (at random, or by MLBB rank).
// - Each player sees their match, their opponent and a chat that only the two of them (and the organiser) can read,
//   to agree a time and share the MLBB custom room ID.
// - Both players say who won. If they agree (or one says they lost), the winner moves on by themselves.
//   If they disagree, each can add an end-screen screenshot and the organiser decides.
// - No stakes between players: nothing here moves diamonds, wallet credit or money.
// Player numbers never leave this file: pages get names and "you" flags only.

const RANKS = ["Legend", "Mythic", "Mythical Honor", "Mythical Glory", "Mythical Immortal"];
const SHOT_MAX = 900000;          // characters of a base64 JPEG (about 650 KB)
const now = () => new Date().toISOString();
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const clipText = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);

import { isAdmin, isOwner, adminSet } from "./admin.js";
import { shownIgn } from "./names.js";   // the owner and the admins they added
const testCopy = env => String(env.HUB_TEST || "") === "1";

function roundName(r, rounds) {
  const left = rounds - r;
  return left === 0 ? "Final" : left === 1 ? "Semi-final" : left === 2 ? "Quarter-final" : "Round " + r;
}

// Standard bracket order, so the top seeds meet last and free passes (byes) go to the top seeds.
function seedOrder(size) {
  let a = [1];
  while (a.length < size) { const n = a.length * 2 + 1, b = []; for (const s of a) b.push(s, n - s); a = b; }
  return a;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Names for everyone in these cups: IGN for real players, label for practice players.
async function nameMap(env, cupIds) {
  const m = new Map();
  if (!cupIds.length) return m;
  const q = cupIds.map(() => "?").join(",");
  const r = await env.DB.prepare(`SELECT cp.cup_id, cp.player_id, cp.label, cp.seed, cp.created_at, cp.ign_then, cp.left_at, p.ign, p.ign_ok, p.name, p.mlbb_rank, s.squad_tag
    FROM cup_players cp LEFT JOIN players p ON p.id=cp.player_id LEFT JOIN squads s ON s.id=p.squad_id WHERE cp.cup_id IN (${q})`).bind(...cupIds).all();
  for (const x of r.results) m.set(x.cup_id + ":" + x.player_id, x);
  return m;
}
const who = (names, cupId, pid, meId) => {
  if (pid == null) return null;
  const x = names.get(cupId + ":" + pid) || {};
  if (x.label) return { name: x.label, tag: null, you: false, practice: pid < 0 };
  // Name at the time of sign-up. A player who deleted their profile keeps that name here, with no link to a card.
  if (x.left_at) return { name: shownIgn(x.ign_then) || "Former player", tag: null, you: false, practice: false, gone: true };
  const cur = shownIgn(x.ign, x.ign_ok) || null, then = shownIgn(x.ign_then, x.ign_ok) || cur;
  return { name: then || "Player", tag: x.squad_tag || null, you: pid === meId, practice: pid < 0,
    ...(cur && then && cur !== then ? { now: cur, pid } : {}) };
};

// Finish a match and move the winner on. Only one caller can finish a match.
async function finish(env, m, winnerId, by) {
  const t = now();
  const done = await env.DB.prepare("UPDATE cup_matches SET winner_id=?, status='done', done_at=?, decided_by=? WHERE id=? AND status IN ('ready','disputed') RETURNING id")
    .bind(winnerId, t, by, m.id).first();
  if (!done) return false;
  const cup = await env.DB.prepare("SELECT * FROM cups WHERE id=?").bind(m.cup_id).first();
  if (m.round >= cup.rounds) {
    await env.DB.prepare("UPDATE cups SET status='done', winner_id=?, done_at=? WHERE id=?").bind(winnerId, t, cup.id).run();
    return true;
  }
  await advance(env, cup, m.round, m.slot, winnerId, t);
  return true;
}
async function advance(env, cup, round, slot, winnerId, t) {
  const col = slot % 2 === 0 ? "p1_id" : "p2_id";
  const next = await env.DB.prepare(`UPDATE cup_matches SET ${col}=? WHERE cup_id=? AND round=? AND slot=? RETURNING *`).bind(winnerId, cup.id, round + 1, Math.floor(slot / 2)).first();
  if (next && next.p1_id != null && next.p2_id != null && next.status === "waiting")
    await env.DB.prepare("UPDATE cup_matches SET status='ready', play_by=? WHERE id=?").bind(new Date(Date.parse(t) + cup.round_hours * 3600e3).toISOString(), next.id).run();
}

// Draw the bracket: seed the players, make every match, give free passes, open round 1.
async function draw(env, cup, seeding) {
  const ps = (await env.DB.prepare("SELECT cp.player_id, p.mlbb_rank FROM cup_players cp LEFT JOIN players p ON p.id=cp.player_id WHERE cp.cup_id=?").bind(cup.id).all()).results;
  if (ps.length < 2) return "At least 2 players need to sign up first.";
  shuffle(ps);
  if (seeding === "rank") ps.sort((a, b) => RANKS.indexOf(b.mlbb_rank) - RANKS.indexOf(a.mlbb_rank));
  let size = 2; while (size < ps.length) size *= 2;
  const rounds = Math.log2(size), order = seedOrder(size), t = now();
  const playBy = new Date(Date.now() + cup.round_hours * 3600e3).toISOString();
  const go = await env.DB.prepare("UPDATE cups SET status='drawn', rounds=?, seeding=?, drawn_at=? WHERE id=? AND status='open' RETURNING id").bind(rounds, seeding, t, cup.id).first();
  if (!go) return "This cup has already been drawn.";
  const st = ps.map((p, i) => env.DB.prepare("UPDATE cup_players SET seed=? WHERE cup_id=? AND player_id=?").bind(i + 1, cup.id, p.player_id));
  const byes = [];
  for (let r = 1; r <= rounds; r++) {
    for (let s = 0; s < size / 2 ** r; s++) {
      if (r === 1) {
        const a = ps[order[s * 2] - 1], b = ps[order[s * 2 + 1] - 1];
        const p1 = a ? a.player_id : null, p2 = b ? b.player_id : null;
        if (p1 != null && p2 != null) st.push(env.DB.prepare("INSERT INTO cup_matches (cup_id, round, slot, p1_id, p2_id, status, play_by) VALUES (?,?,?,?,?,'ready',?)").bind(cup.id, 1, s, p1, p2, playBy));
        else { st.push(env.DB.prepare("INSERT INTO cup_matches (cup_id, round, slot, p1_id, p2_id, winner_id, status, done_at, decided_by) VALUES (?,?,?,?,?,?,'done',?,'bye')").bind(cup.id, 1, s, p1, p2, p1 ?? p2, t)); byes.push({ s, w: p1 ?? p2 }); }
      } else st.push(env.DB.prepare("INSERT INTO cup_matches (cup_id, round, slot) VALUES (?,?,?)").bind(cup.id, r, s));
    }
  }
  await env.DB.batch(st);
  for (const b of byes) await advance(env, cup, 1, b.s, b.w, t);
  return null;
}

// One match as a player (or the organiser) sees it.
async function matchView(env, m, meId, names, cup, opts = {}) {
  const a = who(names, m.cup_id, m.p1_id, meId), b = who(names, m.cup_id, m.p2_id, meId);
  const side = m.p1_id === meId ? "a" : m.p2_id === meId ? "b" : null;
  const said = id => id == null ? null : id === m.p1_id ? "a" : "b";
  const v = { key: m.id, cup: cup.name, rules: cup.rules || "", round: roundName(m.round, cup.rounds), status: m.status, play_by: m.play_by, room: m.room_code || "",
    a, b, side, a_says: said(m.p1_report), b_says: said(m.p2_report), winner: m.winner_id == null ? null : said(m.winner_id) };
  if (opts.chat) {
    const after = Number(opts.after) || 0;
    const r = after
      ? await env.DB.prepare("SELECT id, player_id, body, created_at FROM cup_messages WHERE match_id=? AND id>? ORDER BY id LIMIT 50").bind(m.id, after).all()
      : await env.DB.prepare("SELECT * FROM (SELECT id, player_id, body, created_at FROM cup_messages WHERE match_id=? ORDER BY id DESC LIMIT 50) ORDER BY id").bind(m.id).all();
    v.chat = r.results.map(x => ({ n: x.id, from: x.player_id === m.p1_id ? "a" : x.player_id === m.p2_id ? "b" : "x", text: x.body, at: x.created_at }));
    if (m.status === "disputed" || opts.organiser) {
      const s = await env.DB.prepare("SELECT player_id FROM cup_shots WHERE match_id=?").bind(m.id).all();
      v.shots = { a: s.results.some(x => x.player_id === m.p1_id), b: s.results.some(x => x.player_id === m.p2_id) };
    }
  }
  return v;
}

async function loadMatch(env, key) {
  const id = Number(key);
  if (!Number.isInteger(id) || id <= 0) return null;
  return await env.DB.prepare("SELECT * FROM cup_matches WHERE id=?").bind(id).first();
}

export async function cupsApi({ req, env, url, ctx, body: b, me }) {
  const p = url.pathname, m = req.method, meId = me ? me.id : null, admin = isAdmin(env, me);

  // All cups with their sign-ups and brackets.
  if (p === "/api/cups" && m === "GET") {
    const cups = (await env.DB.prepare("SELECT * FROM cups ORDER BY id DESC LIMIT 20").all()).results;
    const names = await nameMap(env, cups.map(c => c.id));
    const ids = cups.filter(c => c.status !== "open").map(c => c.id);
    const ms = ids.length ? (await env.DB.prepare(`SELECT * FROM cup_matches WHERE cup_id IN (${ids.map(() => "?").join(",")}) ORDER BY round, slot`).bind(...ids).all()).results : [];
    const out = cups.map(c => {
      const entrants = [...names.values()].filter(x => x.cup_id === c.id).sort((x, y) => (x.seed || 0) - (y.seed || 0) || String(x.created_at).localeCompare(y.created_at));
      const v = { key: c.id, name: c.name, rules: c.rules || "", closes_at: c.closes_at, round_hours: c.round_hours, seeding: c.seeding, max: c.max_players, status: c.status,
        count: entrants.length, joined: entrants.some(x => x.player_id === meId),
        entrants: entrants.map(x => who(names, c.id, x.player_id, meId)), champion: c.winner_id == null ? null : who(names, c.id, c.winner_id, meId) };
      if (c.status !== "open") {
        v.rounds = [];
        for (let r = 1; r <= c.rounds; r++) v.rounds.push({ name: roundName(r, c.rounds), matches: ms.filter(x => x.cup_id === c.id && x.round === r).map(x => ({
          a: who(names, c.id, x.p1_id, meId), b: who(names, c.id, x.p2_id, meId), status: x.status, bye: x.decided_by === "bye",
          winner: x.winner_id == null ? null : x.winner_id === x.p1_id ? "a" : "b", key: admin ? x.id : undefined })) });
      }
      return v;
    });
    // Organiser flags go only to organisers, so other players' pages carry no trace of the admin tools.
    return json({ ok: true, signed_in: !!me, has_card: !!(me && me.ign), ...(admin ? { admin: true, manage: "/admin#cups", test_copy: testCopy(env) } : {}), cups: out });
  }

  // 1v1 ladder: every real match result (free passes don't count).
  if (p === "/api/ladder" && m === "GET") {
    const r = await env.DB.prepare(`SELECT x.pid, SUM(x.w) AS wins, SUM(1 - x.w) AS losses, p.ign, s.squad_tag,
        (SELECT COUNT(*) FROM cups c WHERE c.winner_id=x.pid) AS titles
      FROM (SELECT winner_id AS pid, 1 AS w FROM cup_matches WHERE status='done' AND decided_by<>'bye' AND p1_id>0 AND p2_id>0
            UNION ALL SELECT CASE WHEN winner_id=p1_id THEN p2_id ELSE p1_id END, 0 FROM cup_matches WHERE status='done' AND decided_by<>'bye' AND p1_id>0 AND p2_id>0) x
      JOIN players p ON p.id=x.pid LEFT JOIN squads s ON s.id=p.squad_id
      WHERE x.pid > 0 AND p.ign IS NOT NULL AND p.blocked_at IS NULL GROUP BY x.pid ORDER BY wins DESC, losses ASC, p.ign LIMIT 50`).all();
    return json({ ok: true, ladder: r.results.map(x => ({ ign: x.ign, tag: x.squad_tag || null, wins: x.wins, losses: x.losses, titles: x.titles, you: x.pid === meId })) });
  }

  // The rest needs a signed-in player.
  if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);

  // My matches right now, with the chat. ?after=<last message> keeps polling light.
  if (p === "/api/cups/mine" && m === "GET") {
    const live = (await env.DB.prepare("SELECT * FROM cup_matches WHERE (p1_id=? OR p2_id=?) AND status IN ('ready','disputed') ORDER BY id").bind(me.id, me.id).all()).results;
    // Cups where I'm still in but my next opponent isn't known yet.
    const wait = (await env.DB.prepare(`SELECT c.name, m.round, c.rounds FROM cup_matches m JOIN cups c ON c.id=m.cup_id
      WHERE m.status='waiting' AND (m.p1_id=? OR m.p2_id=?) AND c.status='drawn'`).bind(me.id, me.id).all()).results;
    const queue = [];   // the organiser's list of matches that need them is on the admin dashboard now (src/admin.js)
    const cupIds = [...new Set([...live, ...queue].map(x => x.cup_id))];
    const cups = new Map(cupIds.length ? (await env.DB.prepare(`SELECT * FROM cups WHERE id IN (${cupIds.map(() => "?").join(",")})`).bind(...cupIds).all()).results.map(c => [c.id, c]) : []);
    const names = await nameMap(env, cupIds);
    const after = url.searchParams.get("after") || "";
    const aft = Object.fromEntries(after.split(",").filter(Boolean).map(s => s.split(":").map(Number)));
    const matches = [];
    for (const x of live) matches.push(await matchView(env, x, me.id, names, cups.get(x.cup_id), { chat: true, after: aft[x.id] }));
    return json({ ok: true, matches, waiting: wait.map(w => ({ cup: w.name, round: roundName(w.round, w.rounds) })) });
  }

  if (p === "/api/cups/shot" && m === "GET") {
    const x = await loadMatch(env, url.searchParams.get("match"));
    const side = url.searchParams.get("side");
    if (!x || !["a", "b"].includes(side)) return bad("Not found", 404);
    if (!admin && x.p1_id !== me.id && x.p2_id !== me.id) return bad("Not found", 404);
    const s = await env.DB.prepare("SELECT data FROM cup_shots WHERE match_id=? AND player_id=?").bind(x.id, side === "a" ? x.p1_id : x.p2_id).first();
    if (!s) return bad("Not found", 404);
    const bin = Uint8Array.from(atob(s.data), c => c.charCodeAt(0));
    return new Response(bin, { headers: { "content-type": "image/jpeg", "cache-control": "private, no-store", "content-disposition": "inline" } });
  }

  if (m !== "POST") return bad("Not found", 404);

  // ---- Players ----
  if (p === "/api/cups/join" || p === "/api/cups/leave") {
    const c = await env.DB.prepare("SELECT * FROM cups WHERE id=?").bind(Number(b.cup) || 0).first();
    if (!c) return bad("That cup isn't there any more.", 404);
    if (c.status !== "open") return bad("Sign-ups for this cup are closed.");
    if (p === "/api/cups/leave") { await env.DB.prepare("DELETE FROM cup_players WHERE cup_id=? AND player_id=?").bind(c.id, me.id).run(); return json({ ok: true }); }
    if (!me.ign) return bad("Save your player card first, so your opponent knows your IGN.");
    if (Date.now() > Date.parse(c.closes_at)) return bad("Sign-ups for this cup are closed.");
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM cup_players WHERE cup_id=?").bind(c.id).first();
    if (n.n >= c.max_players) return bad("This cup is full.");
    await env.DB.prepare("INSERT INTO cup_players (cup_id, player_id, ign_then, created_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING").bind(c.id, me.id, me.ign || me.name, now()).run();
    return json({ ok: true });
  }

  if (["/api/cups/room", "/api/cups/say", "/api/cups/report", "/api/cups/upload"].includes(p)) {
    const x = await loadMatch(env, b.match);
    if (!x || (x.p1_id !== me.id && x.p2_id !== me.id)) return bad("That match isn't yours.", 404);
    if (!["ready", "disputed"].includes(x.status)) return bad("This match is already finished.");
    const mine = x.p1_id === me.id ? "p1" : "p2", them = mine === "p1" ? x.p2_id : x.p1_id;

    if (p === "/api/cups/room") {
      const code = clip(b.code, 16);
      if (code && !/^[A-Za-z0-9-]{3,16}$/.test(code)) return bad("Room ID: letters and numbers only.");
      await env.DB.prepare("UPDATE cup_matches SET room_code=? WHERE id=?").bind(code || null, x.id).run();
      return json({ ok: true });
    }
    if (p === "/api/cups/say") {
      const text = clipText(b.text, 300);
      if (!text) return bad("Write a message first.");
      const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM cup_messages WHERE match_id=? AND player_id=? AND created_at > ?").bind(x.id, me.id, new Date(Date.now() - 60e3).toISOString()).first();
      if (recent.n >= 8) return bad("Slow down a little, then send again.", 429);
      await env.DB.prepare("INSERT INTO cup_messages (match_id, player_id, body, created_at) VALUES (?,?,?,?)").bind(x.id, me.id, text, now()).run();
      return json({ ok: true });
    }
    if (p === "/api/cups/report") {
      if (!["me", "them"].includes(b.winner)) return bad("Say who won.");
      const w = b.winner === "me" ? me.id : them;
      const r = await env.DB.prepare(`UPDATE cup_matches SET ${mine}_report=? WHERE id=? AND status IN ('ready','disputed') RETURNING *`).bind(w, x.id).first();
      if (!r) return bad("This match is already finished.");
      const other = mine === "p1" ? r.p2_report : r.p1_report;
      // Agreed, or I said I lost: it counts.
      if (b.winner === "them" || (other != null && other === w)) { await finish(env, r, w, "players"); return json({ ok: true, result: "done" }); }
      if (other != null && other !== w) { await env.DB.prepare("UPDATE cup_matches SET status='disputed' WHERE id=? AND status='ready'").bind(x.id).run(); return json({ ok: true, result: "disputed" }); }
      return json({ ok: true, result: "waiting" });
    }
    if (p === "/api/cups/upload") {
      if (x.status !== "disputed") return bad("Screenshots are only needed when you and your opponent disagree.");
      const m2 = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ""));
      if (!m2 || m2[1].length > SHOT_MAX) return bad("That picture didn't work. Try a smaller screenshot.");
      const head = atob(m2[1].slice(0, 8));
      if (head.charCodeAt(0) !== 0xff || head.charCodeAt(1) !== 0xd8) return bad("That picture didn't work. Try a smaller screenshot.");
      await env.DB.prepare("INSERT INTO cup_shots (match_id, player_id, data, created_at) VALUES (?,?,?,?) ON CONFLICT(match_id, player_id) DO UPDATE SET data=excluded.data, created_at=excluded.created_at")
        .bind(x.id, me.id, m2[1], now()).run();
      return json({ ok: true });
    }
  }

  // ---- Organiser ----
  if (!p.startsWith("/api/cups/admin/")) return bad("Not found", 404);
  if (!admin) return bad("Only the organiser can do that.", 403);

  if (p === "/api/cups/admin/create") {
    const name = clip(b.name, 60), rules = clipText(b.rules, 600), closes = Date.parse(b.closes_at || "");
    const hours = Math.round(Number(b.round_hours)), max = Math.round(Number(b.max_players));
    if (!name) return bad("Give the cup a name.");
    if (!Number.isFinite(closes) || closes < Date.now()) return bad("Pick a closing time in the future.");
    if (!(hours >= 1 && hours <= 168)) return bad("Time per round: 1 to 168 hours.");
    if (!(max >= 2 && max <= 128)) return bad("Most players: 2 to 128.");
    await env.DB.prepare("INSERT INTO cups (name, rules, closes_at, round_hours, seeding, max_players, created_at) VALUES (?,?,?,?,?,?,?)")
      .bind(name, rules || null, new Date(closes).toISOString(), hours, b.seeding === "rank" ? "rank" : "random", max, now()).run();
    return json({ ok: true });
  }
  if (p === "/api/cups/admin/draw" || p === "/api/cups/admin/delete" || p === "/api/cups/admin/practice") {
    const c = await env.DB.prepare("SELECT * FROM cups WHERE id=?").bind(Number(b.cup) || 0).first();
    if (!c) return bad("That cup isn't there any more.", 404);
    if (p === "/api/cups/admin/draw") {
      if (c.status !== "open") return bad("This cup has already been drawn.");
      const err = await draw(env, c, b.seeding === "rank" ? "rank" : b.seeding === "random" ? "random" : c.seeding);
      return err ? bad(err) : json({ ok: true });
    }
    if (p === "/api/cups/admin/delete") {
      const ms = "SELECT id FROM cup_matches WHERE cup_id=?";
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM cup_messages WHERE match_id IN (${ms})`).bind(c.id),
        env.DB.prepare(`DELETE FROM cup_shots WHERE match_id IN (${ms})`).bind(c.id),
        env.DB.prepare("DELETE FROM cup_matches WHERE cup_id=?").bind(c.id),
        env.DB.prepare("DELETE FROM cup_players WHERE cup_id=?").bind(c.id),
        env.DB.prepare("DELETE FROM cups WHERE id=?").bind(c.id),
      ]);
      return json({ ok: true });
    }
    // Test copy only: fill an open cup with practice players, so a bracket can be tried with one real player.
    if (!testCopy(env)) return bad("Practice players are only on the test copy.");
    if (c.status !== "open") return bad("Sign-ups for this cup are closed.");
    const n = Math.min(Math.max(Math.round(Number(b.count)) || 3, 1), 15);
    const low = await env.DB.prepare("SELECT MIN(player_id) AS m FROM cup_players WHERE cup_id=?").bind(c.id).first();
    let id = Math.min(low.m || 0, 0), st = [];
    const have = await env.DB.prepare("SELECT COUNT(*) AS n FROM cup_players WHERE cup_id=? AND player_id<0").bind(c.id).first();
    for (let i = 1; i <= n; i++) st.push(env.DB.prepare("INSERT INTO cup_players (cup_id, player_id, label, created_at) VALUES (?,?,?,?)").bind(c.id, --id, "Practice " + (have.n + i), now()));
    await env.DB.batch(st);
    return json({ ok: true });
  }
  if (p === "/api/cups/admin/decide") {
    const x = await loadMatch(env, b.match);
    if (!x) return bad("That match isn't there any more.", 404);
    if (!["ready", "disputed"].includes(x.status)) return bad("This match is already finished.");
    if (!["a", "b"].includes(b.side)) return bad("Pick the winner.");
    // An admin can't settle a match that they or another admin plays in. Only the owner can.
    if (!isOwner(env, me)) { const s = await adminSet(env); if (s.has(x.p1_id) || s.has(x.p2_id)) return bad("Only the owner can settle a match an admin plays in.", 403); }
    await finish(env, x, b.side === "a" ? x.p1_id : x.p2_id, "organiser");
    return json({ ok: true });
  }
  return bad("Not found", 404);
}

// When a player deletes their Hub profile: take them out of cups still taking sign-ups, and remove their chat
// messages and screenshots. Past match results stay, shown as "Former player".
export const cupsForget = (env, id) => [
  env.DB.prepare("DELETE FROM cup_players WHERE player_id=? AND cup_id IN (SELECT id FROM cups WHERE status='open')").bind(id),
  // Tournaments that started stay in the history under the name they played as.
  env.DB.prepare("UPDATE cup_players SET ign_then=COALESCE(ign_then, (SELECT COALESCE(ign, name) FROM players WHERE id=?)), left_at=? WHERE player_id=? AND left_at IS NULL").bind(id, new Date().toISOString(), id),
  env.DB.prepare("DELETE FROM cup_messages WHERE player_id=?").bind(id),
  env.DB.prepare("DELETE FROM cup_shots WHERE player_id=?").bind(id),
];
