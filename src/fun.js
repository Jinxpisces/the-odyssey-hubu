// Fun events on the Hub: riddle nights and quick contests, separate from tournaments (page: public/events.html).
// - The organiser schedules questions. Each one opens at a set time and stays open for a few minutes.
// - Players type answers. The Hub checks them and the first right answer wins, by the Hub's own clock
//   (never the player's phone clock). Others can keep trying for fun until the question closes.
// - Screenshot hunt questions: players post a picture, the organiser looks at them in time order and picks the winner.
// - Questions stay hidden until they open, answers stay hidden until they close.
// - Free to enter. Nothing here moves diamonds, wallet credit or money: a prize is only a label the organiser writes.
// - Organiser tools: /api/fun/admin/* (used by public/assets/fun-admin.js on the admin dashboard).
// Reads stay light: the public list is one small copy per server for a few seconds, guesses use one indexed count.
// Player numbers never leave this file for players: pages get names and "you" flags only.
import { isAdmin } from "./admin.js";
import { shownIgn } from "./names.js";

export const FUN_TYPES = ["Riddle Night", "Guess the Hero", "Hero Trivia", "Emoji Builds", "Screenshot Hunt", "Mixed"];
const TRIES_PER_MIN = 8;          // per player per question
const TRIES_MAX = 60;             // per player per question
const IMG_MAX = 900000;           // characters of a base64 JPEG (about 650 KB)
const now = () => new Date().toISOString();
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const clipText = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);
const testCopy = env => String(env.HUB_TEST || "") === "1";
const addMin = (iso, m) => new Date(Date.parse(iso) + m * 60e3).toISOString();
const qs = a => a.map(() => "?").join(",");

// ---- Checking answers ----
// Same answer whatever the capitals, spaces, accents or a leading "the". One typo is fine in longer answers.
export const answerKey = s => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/&/g, " and ").trim().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9]/g, "");
function oneEditAway(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
export function isRight(guess, answers) {
  const g = answerKey(guess);
  if (!g) return false;
  return answers.some(a => { const k = answerKey(a); return k && (k === g || (k.length >= 6 && !/^\d+$/.test(k) && oneEditAway(k, g))); });
}
const parseAnswers = v => (Array.isArray(v) ? v : String(v ?? "").split(/\n|\|/)).map(x => clip(x, 60)).filter(Boolean).slice(0, 10);
const readAnswers = s => { try { const a = JSON.parse(s || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };

function jpeg(v) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(v || ""));
  if (!m || m[1].length > IMG_MAX) return null;
  const head = atob(m[1].slice(0, 8));
  return head.charCodeAt(0) === 0xff && head.charCodeAt(1) === 0xd8 ? m[1] : null;
}
const imageResponse = (data, cache) => new Response(Uint8Array.from(atob(data), c => c.charCodeAt(0)),
  { headers: { "content-type": "image/jpeg", "cache-control": cache, "content-disposition": "inline" } });

const stateOf = (r, t) => t < r.opens_at ? "soon" : t >= r.closes_at ? "closed" : "open";

// ---- Public list: a short-lived copy per server, cut down for each request by the time now ----
let copy = null;
const forget = () => { copy = null; };
async function loadPublic(env) {
  const t = now();
  if (copy && Date.now() < copy.until) return copy;
  const [live, past, board] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM fun_events WHERE shown=1 AND ends_at > ? ORDER BY starts_at LIMIT 8").bind(t),
    env.DB.prepare("SELECT * FROM fun_events WHERE shown=1 AND ends_at <= ? ORDER BY ends_at DESC LIMIT 6").bind(t),
    env.DB.prepare(`SELECT r.winner_id AS id, COUNT(*) AS wins FROM fun_rounds r JOIN players p ON p.id=r.winner_id
      WHERE r.winner_id > 0 AND r.winner_left IS NULL AND p.blocked_at IS NULL GROUP BY r.winner_id ORDER BY wins DESC, MIN(r.won_at) LIMIT 10`),
  ]);
  const events = [...live.results, ...past.results];
  const rounds = events.length ? (await env.DB.prepare(`SELECT id, event_id, n, kind, prompt, answers, prize, has_image, opens_at, closes_at, winner_id, winner_ign, winner_left, won_at, solved, entries
    FROM fun_rounds WHERE event_id IN (${qs(events)}) ORDER BY event_id, n`).bind(...events.map(e => e.id)).all()).results : [];
  const ids = [...new Set([...rounds.map(r => r.winner_id), ...board.results.map(b => b.id)].filter(x => x > 0))];
  const names = new Map();
  if (ids.length) for (const p of (await env.DB.prepare(`SELECT p.id, p.ign, p.ign_ok, p.name, s.squad_tag FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.id IN (${qs(ids)})`).bind(...ids).all()).results) names.set(p.id, p);
  // Something open or about to open: keep the copy for 5 seconds, so a new winner shows fast. Otherwise 30 seconds.
  const soon = rounds.some(r => r.closes_at > t && Date.parse(r.opens_at) - Date.now() < 120e3);
  copy = { until: Date.now() + (soon ? 5e3 : 30e3), events, rounds, board: board.results, names };
  return copy;
}
// then = the winner's name when they won; gone = they deleted their profile since (name kept, no card).
const person = (names, id, meId, then, gone) => {
  if (id == null) return null;
  if (gone) return { name: shownIgn(then) || "Former player", tag: null, you: false, gone: true };
  const p = names.get(id), cur = p ? shownIgn(p.ign, p.ign_ok) || "Player" : null, was = shownIgn(then, p && p.ign_ok) || cur;
  return { name: was || "Former player", tag: p ? p.squad_tag || null : null, you: id === meId, ...(cur && was && cur !== was ? { now: cur, pid: id } : {}) };
};

function roundView(r, t, names, meId, organiser) {
  const st = stateOf(r, t), v = { key: r.id, n: r.n, kind: r.kind, state: st, opens_at: r.opens_at, closes_at: r.closes_at, prize: r.prize || "" };
  if (st === "soon" && !organiser) return v;
  v.prompt = r.prompt; v.image = !!r.has_image;
  v.solved = r.solved; v.entries = r.entries;
  if (r.winner_id != null) v.winner = { ...person(names, r.winner_id, meId, r.winner_ign, r.winner_left), secs: r.won_at ? Math.max(0, Math.round((Date.parse(r.won_at) - Date.parse(r.opens_at)) / 1000)) : null };
  if (r.kind === "answer" && (st === "closed" || organiser)) v.answer = readAnswers(r.answers)[0] || "";
  return v;
}
function eventView(e, rounds, t, names, meId) {
  const rs = rounds.filter(r => r.event_id === e.id);
  const out = rs.map(r => roundView(r, t, names, meId));
  const state = out.some(r => r.state === "open") ? "live" : out.every(r => r.state === "closed") ? "done" : out.some(r => r.state === "closed") ? "live" : "soon";
  return { key: e.id, title: e.title, type: e.type, about: e.about || "", prize: e.prize || "", state, gap_min: e.gap_min, open_min: e.open_min,
    starts_at: rs.length ? rs[0].opens_at : e.starts_at, ends_at: e.ends_at, rounds: out };
}

// ---- Organiser helpers ----
async function settleTimes(env, eventId) {
  await env.DB.prepare("UPDATE fun_events SET ends_at=(SELECT MAX(closes_at) FROM fun_rounds WHERE event_id=?), updated_at=? WHERE id=?").bind(eventId, now(), eventId).run();
  forget();
}
function eventFields(b, old) {
  const title = clip(b.title ?? old?.title, 60), type = FUN_TYPES.includes(b.type) ? b.type : old?.type || null;
  const gap = Math.round(Number(b.gap_min ?? old?.gap_min)), open = Math.round(Number(b.open_min ?? old?.open_min));
  const start = b.starts_at !== undefined ? Date.parse(b.starts_at || "") : Date.parse(old?.starts_at || "");
  if (!title) return "Give the event a name.";
  if (!type) return "Pick what kind of event it is.";
  if (!(gap >= 1 && gap <= 1440)) return "Time between questions: 1 minute to 24 hours.";
  if (!(open >= 1 && open <= 1440)) return "Time each question stays open: 1 minute to 24 hours.";
  if (!Number.isFinite(start)) return "Pick when the first question opens.";
  return { title, type, about: clipText(b.about ?? old?.about, 500) || null, prize: clip(b.prize ?? old?.prize, 80) || null,
    shown: (b.shown ?? old?.shown ?? 1) ? 1 : 0, gap, open, start: new Date(start).toISOString() };
}

// Admin view of events: everything, answers included. Nexus numbers shown, so prizes can be sent from Nexus.
async function adminEvents(env) {
  const t = now();
  const events = (await env.DB.prepare("SELECT * FROM fun_events ORDER BY (ends_at IS NOT NULL AND ends_at <= ?), COALESCE(starts_at, created_at) DESC LIMIT 30").bind(t).all()).results;
  const rounds = events.length ? (await env.DB.prepare(`SELECT * FROM fun_rounds WHERE event_id IN (${qs(events)}) ORDER BY event_id, n`).bind(...events.map(e => e.id)).all()).results : [];
  const ids = [...new Set(rounds.map(r => r.winner_id).filter(x => x > 0))];
  const names = new Map();
  if (ids.length) for (const p of (await env.DB.prepare(`SELECT p.id, p.ign, p.ign_ok, p.name, s.squad_tag FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.id IN (${qs(ids)})`).bind(...ids).all()).results) names.set(p.id, p);
  return events.map(e => {
    const rs = rounds.filter(r => r.event_id === e.id);
    return { key: e.id, title: e.title, type: e.type, about: e.about || "", prize: e.prize || "", shown: !!e.shown, gap_min: e.gap_min, open_min: e.open_min,
      starts_at: e.starts_at, ends_at: e.ends_at,
      rounds: rs.map(r => ({ ...roundView(r, t, names, null, true), answers: readAnswers(r.answers), tries: r.tries,
        winner: r.winner_id == null ? null : { ...person(names, r.winner_id, null, r.winner_ign, r.winner_left), nexus: r.winner_left ? null : r.winner_id, secs: r.won_at ? Math.max(0, Math.round((Date.parse(r.won_at) - Date.parse(r.opens_at)) / 1000)) : null } })) };
  });
}

export async function funApi({ req, env, url, body: b, me }) {
  const p = url.pathname, m = req.method, meId = me ? me.id : null, admin = isAdmin(env, me), t = now();

  // All fun events people can see: coming up, live now, and the last few with their winners.
  if (p === "/api/fun" && m === "GET") {
    const c = await loadPublic(env);
    const board = c.board.map(x => ({ ...person(c.names, x.id, meId), wins: x.wins }));
    return json({ ok: true, now: t, signed_in: !!me, has_card: !!(me && me.ign), ...(admin ? { admin: true, manage: "/admin#fun" } : {}), events: c.events.map(e => eventView(e, c.rounds, t, c.names, meId)), board });
  }

  // A question's picture, once the question is open (the organiser can see it before).
  if (p === "/api/fun/img" && m === "GET") {
    const r = await env.DB.prepare("SELECT r.opens_at, r.has_image, e.shown FROM fun_rounds r JOIN fun_events e ON e.id=r.event_id WHERE r.id=?").bind(Number(url.searchParams.get("round")) || 0).first();
    if (!r || !r.has_image || (!admin && (!r.shown || t < r.opens_at))) return bad("Not found", 404);
    const i = await env.DB.prepare("SELECT data FROM fun_images WHERE round_id=?").bind(Number(url.searchParams.get("round"))).first();
    return i ? imageResponse(i.data, admin ? "private, no-store" : "private, max-age=600") : bad("Not found", 404);
  }

  if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);

  // How I'm doing on these questions: tries used, got it right, my place.
  if (p === "/api/fun/mine" && m === "GET") {
    const ids = String(url.searchParams.get("rounds") || "").split(",").map(Number).filter(x => Number.isInteger(x) && x > 0).slice(0, 40);
    if (!ids.length) return json({ ok: true, rounds: {} });
    const [g, s] = await env.DB.batch([
      env.DB.prepare(`SELECT round_id, COUNT(*) AS n, MAX(correct) AS ok, MAX(place) AS place FROM fun_guesses WHERE player_id=? AND round_id IN (${qs(ids)}) GROUP BY round_id`).bind(me.id, ...ids),
      env.DB.prepare(`SELECT round_id, created_at FROM fun_shots WHERE player_id=? AND round_id IN (${qs(ids)})`).bind(me.id, ...ids),
    ]);
    const out = {};
    for (const x of g.results) out[x.round_id] = { tries: x.n, left: Math.max(0, TRIES_MAX - x.n), right: !!x.ok, place: x.place || null };
    for (const x of s.results) out[x.round_id] = { ...(out[x.round_id] || {}), posted: x.created_at };
    return json({ ok: true, rounds: out });
  }

  if (p === "/api/fun/guess" || p === "/api/fun/shot") {
    if (m !== "POST") return bad("Not found", 404);
    if (!me.ign) return bad("Make your player card first, so the winner's name can show.");
    if (admin && !testCopy(env)) return bad("Organisers know the answers, so they can't play.");
    const r = await env.DB.prepare("SELECT r.*, e.shown FROM fun_rounds r JOIN fun_events e ON e.id=r.event_id WHERE r.id=?").bind(Number(b.round) || 0).first();
    if (!r || !r.shown) return bad("That question isn't there any more.", 404);
    const st = stateOf(r, t);
    if (st === "soon") return bad("This question hasn't opened yet.");
    if (st === "closed") return bad("This question has closed.");

    if (p === "/api/fun/shot") {
      if (r.kind !== "shot") return bad("This question takes a typed answer.");
      const data = jpeg(b.image);
      if (!data) return bad("That picture didn't work. Try a smaller screenshot.");
      const had = await env.DB.prepare("SELECT created_at FROM fun_shots WHERE round_id=? AND player_id=?").bind(r.id, me.id).first();
      if (had && Date.now() - Date.parse(had.created_at) < 20e3) return bad("Wait a few seconds before you change your picture.", 429);
      await env.DB.batch([
        env.DB.prepare("INSERT INTO fun_shots (round_id, player_id, data, created_at) VALUES (?,?,?,?) ON CONFLICT(round_id, player_id) DO UPDATE SET data=excluded.data, created_at=excluded.created_at").bind(r.id, me.id, data, t),
        ...(had ? [] : [env.DB.prepare("UPDATE fun_rounds SET entries=entries+1 WHERE id=?").bind(r.id)]),
      ]);
      return json({ ok: true, posted: t, replaced: !!had });
    }

    if (r.kind !== "answer") return bad("This question takes a screenshot.");
    const guess = clip(b.guess, 60);
    if (!guess) return bad("Type your answer first.");
    const mine = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(created_at > ?) AS recent, MAX(correct) AS ok FROM fun_guesses WHERE round_id=? AND player_id=?")
      .bind(new Date(Date.now() - 60e3).toISOString(), r.id, me.id).first();
    if (mine.ok) return bad("You already got this one.");
    if ((mine.n || 0) >= TRIES_MAX) return bad("You've used all your tries for this question.");
    if ((mine.recent || 0) >= TRIES_PER_MIN) return bad("That's a lot of tries in one minute. Wait a moment, then try again.", 429);
    const left = TRIES_MAX - (mine.n || 0) - 1;
    if (!isRight(guess, readAnswers(r.answers))) {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO fun_guesses (round_id, player_id, guess, correct, created_at) VALUES (?,?,?,0,?)").bind(r.id, me.id, guess, t),
        env.DB.prepare("UPDATE fun_rounds SET tries=tries+1 WHERE id=?").bind(r.id),
      ]);
      return json({ ok: true, right: false, left });
    }
    // Right. The first one to reach the database wins: winner_id is only set while it's still empty.
    let res;
    try {
      res = await env.DB.batch([
        env.DB.prepare("INSERT INTO fun_guesses (round_id, player_id, guess, correct, created_at) VALUES (?,?,?,1,?) RETURNING id").bind(r.id, me.id, guess, t),
        env.DB.prepare("UPDATE fun_rounds SET tries=tries+1, solved=solved+1, winner_ign=CASE WHEN winner_id IS NULL THEN ? ELSE winner_ign END, winner_id=COALESCE(winner_id, ?), won_at=COALESCE(won_at, ?) WHERE id=? RETURNING winner_id, won_at, solved, opens_at").bind(me.ign || me.name, me.id, t, r.id),
      ]);
    } catch (e) {
      if (/UNIQUE/i.test(String(e && e.message))) return bad("You already got this one.");
      throw e;
    }
    const gid = res[0].results[0].id, w = res[1].results[0];
    await env.DB.prepare("UPDATE fun_guesses SET place=? WHERE id=?").bind(w.solved, gid).run();
    const first = w.winner_id === me.id;
    if (first) forget();
    return json({ ok: true, right: true, first, place: w.solved, secs: Math.max(0, Math.round((Date.parse(t) - Date.parse(w.opens_at)) / 1000)) });
  }

  // ---- Organiser ----
  if (!p.startsWith("/api/fun/admin/")) return bad("Not found", 404);
  if (!admin) return bad("Not found", 404);

  if (p === "/api/fun/admin/events" && m === "GET") return json({ ok: true, now: t, types: FUN_TYPES, test_copy: testCopy(env), events: await adminEvents(env) });

  // Wrong and right answers for one question, newest first (to settle "I typed it right!").
  if (p === "/api/fun/admin/guesses" && m === "GET") {
    const r = await env.DB.prepare(`SELECT g.guess, g.correct, g.place, g.created_at, p.id, p.ign, p.name FROM fun_guesses g LEFT JOIN players p ON p.id=g.player_id
      WHERE g.round_id=? ORDER BY g.id DESC LIMIT 60`).bind(Number(url.searchParams.get("round")) || 0).all();
    return json({ ok: true, guesses: r.results.map(x => ({ who: x.ign || x.name || "Former player", nexus: x.id, guess: x.guess, right: !!x.correct, place: x.place, at: x.created_at })) });
  }
  // Screenshots for one question, first posted first.
  if (p === "/api/fun/admin/shots" && m === "GET") {
    const r = await env.DB.prepare(`SELECT s.player_id, s.created_at, p.ign, p.name FROM fun_shots s LEFT JOIN players p ON p.id=s.player_id
      WHERE s.round_id=? ORDER BY s.created_at LIMIT 60`).bind(Number(url.searchParams.get("round")) || 0).all();
    return json({ ok: true, shots: r.results.map(x => ({ player: x.player_id, who: x.ign || x.name || "Former player", at: x.created_at })) });
  }
  if (p === "/api/fun/admin/shot" && m === "GET") {
    const s = await env.DB.prepare("SELECT data FROM fun_shots WHERE round_id=? AND player_id=?").bind(Number(url.searchParams.get("round")) || 0, Number(url.searchParams.get("player")) || 0).first();
    return s ? imageResponse(s.data, "private, no-store") : bad("Not found", 404);
  }

  if (m !== "POST") return bad("Not found", 404);

  if (p === "/api/fun/admin/event/create") {
    const f = eventFields(b, null);
    if (typeof f === "string") return bad(f);
    if (Date.parse(f.start) < Date.now() - 60e3) return bad("Pick a start time from now on.");
    const r = await env.DB.prepare("INSERT INTO fun_events (title, type, about, prize, shown, gap_min, open_min, starts_at, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING id")
      .bind(f.title, f.type, f.about, f.prize, f.shown, f.gap, f.open, f.start, me.id, t, t).first();
    forget();
    return json({ ok: true, event: r.id });
  }

  if (p.startsWith("/api/fun/admin/event/")) {
    const e = await env.DB.prepare("SELECT * FROM fun_events WHERE id=?").bind(Number(b.event) || 0).first();
    if (!e) return bad("That event isn't there any more.", 404);
    if (p === "/api/fun/admin/event/update") {
      const f = eventFields(b, e);
      if (typeof f === "string") return bad(f);
      const st = [env.DB.prepare("UPDATE fun_events SET title=?, type=?, about=?, prize=?, shown=?, gap_min=?, open_min=?, starts_at=?, updated_at=? WHERE id=?")
        .bind(f.title, f.type, f.about, f.prize, f.shown, f.gap, f.open, f.start, t, e.id)];
      // New start or spacing: move the questions that haven't opened yet. Open and closed ones stay as they are.
      if (b.respace) {
        const rs = (await env.DB.prepare("SELECT id, n FROM fun_rounds WHERE event_id=? AND opens_at > ? ORDER BY n").bind(e.id, t).all()).results;
        for (const r of rs) { const o = addMin(f.start, (r.n - 1) * f.gap); if (o > t) st.push(env.DB.prepare("UPDATE fun_rounds SET opens_at=?, closes_at=? WHERE id=?").bind(o, addMin(o, f.open), r.id)); }
      }
      await env.DB.batch(st);
      await settleTimes(env, e.id);
      return json({ ok: true });
    }
    if (p === "/api/fun/admin/event/delete") {
      const rs = "SELECT id FROM fun_rounds WHERE event_id=?";
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM fun_guesses WHERE round_id IN (${rs})`).bind(e.id),
        env.DB.prepare(`DELETE FROM fun_shots WHERE round_id IN (${rs})`).bind(e.id),
        env.DB.prepare(`DELETE FROM fun_images WHERE round_id IN (${rs})`).bind(e.id),
        env.DB.prepare("DELETE FROM fun_rounds WHERE event_id=?").bind(e.id),
        env.DB.prepare("DELETE FROM fun_events WHERE id=?").bind(e.id),
      ]);
      forget();
      return json({ ok: true });
    }
    // Add a question. It opens on the event's schedule unless the organiser gives its own time.
    if (p === "/api/fun/admin/event/add") {
      const kind = b.kind === "shot" ? "shot" : "answer", prompt = clipText(b.prompt, 500), answers = parseAnswers(b.answers);
      if (!prompt) return bad(kind === "shot" ? "Say what the screenshot should show." : "Write the question.");
      if (kind === "answer" && !answers.length) return bad("Add at least one right answer.");
      let img = null;
      if (b.image) { img = jpeg(b.image); if (!img) return bad("That picture didn't work. Try a smaller one."); }
      const last = await env.DB.prepare("SELECT COUNT(*) AS c, MAX(n) AS n FROM fun_rounds WHERE event_id=?").bind(e.id).first();
      if (last.c >= 30) return bad("An event can have up to 30 questions.");
      const n = (last.n || 0) + 1;
      let opens = b.opens_at ? Date.parse(b.opens_at) : Date.parse(addMin(e.starts_at, (n - 1) * e.gap_min));
      if (!Number.isFinite(opens)) return bad("Pick when this question opens.");
      if (opens < Date.now()) { if (b.opens_at) return bad("Pick an opening time from now on."); opens = Date.now(); }
      const o = new Date(opens).toISOString(), mins = Math.round(Number(b.open_min)) || e.open_min;
      if (!(mins >= 1 && mins <= 1440)) return bad("Time open: 1 minute to 24 hours.");
      const r = await env.DB.prepare("INSERT INTO fun_rounds (event_id, n, kind, prompt, answers, prize, has_image, opens_at, closes_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id")
        .bind(e.id, n, kind, prompt, kind === "answer" ? JSON.stringify(answers) : null, clip(b.prize, 80) || null, img ? 1 : 0, o, addMin(o, mins), t).first();
      if (img) await env.DB.prepare("INSERT INTO fun_images (round_id, data) VALUES (?,?)").bind(r.id, img).run();
      await settleTimes(env, e.id);
      return json({ ok: true, round: r.id });
    }
    return bad("Not found", 404);
  }

  if (p.startsWith("/api/fun/admin/round/")) {
    const r = await env.DB.prepare("SELECT * FROM fun_rounds WHERE id=?").bind(Number(b.round) || 0).first();
    if (!r) return bad("That question isn't there any more.", 404);
    const st = stateOf(r, t);
    if (p === "/api/fun/admin/round/update") {
      const prompt = b.prompt !== undefined ? clipText(b.prompt, 500) : r.prompt;
      const answers = b.answers !== undefined ? parseAnswers(b.answers) : readAnswers(r.answers);
      if (!prompt) return bad("Write the question.");
      if (r.kind === "answer" && !answers.length) return bad("Add at least one right answer.");
      let opens = r.opens_at, closes = r.closes_at;
      if (b.opens_at !== undefined || b.open_min !== undefined) {
        if (st !== "soon") return bad("This question has already opened, so its time can't move. Use Close now to end it.");
        const o = b.opens_at !== undefined ? Date.parse(b.opens_at) : Date.parse(r.opens_at);
        const mins = b.open_min !== undefined ? Math.round(Number(b.open_min)) : Math.round((Date.parse(r.closes_at) - Date.parse(r.opens_at)) / 60e3);
        if (!Number.isFinite(o) || o < Date.now() - 60e3) return bad("Pick an opening time from now on.");
        if (!(mins >= 1 && mins <= 1440)) return bad("Time open: 1 minute to 24 hours.");
        opens = new Date(Math.max(o, Date.now())).toISOString(); closes = addMin(opens, mins);
      }
      const st2 = [env.DB.prepare("UPDATE fun_rounds SET prompt=?, answers=?, prize=?, opens_at=?, closes_at=? WHERE id=?")
        .bind(prompt, r.kind === "answer" ? JSON.stringify(answers) : null, b.prize !== undefined ? clip(b.prize, 80) || null : r.prize, opens, closes, r.id)];
      if (b.remove_image) st2.push(env.DB.prepare("DELETE FROM fun_images WHERE round_id=?").bind(r.id), env.DB.prepare("UPDATE fun_rounds SET has_image=0 WHERE id=?").bind(r.id));
      else if (b.image) {
        const img = jpeg(b.image); if (!img) return bad("That picture didn't work. Try a smaller one.");
        st2.push(env.DB.prepare("INSERT INTO fun_images (round_id, data) VALUES (?,?) ON CONFLICT(round_id) DO UPDATE SET data=excluded.data").bind(r.id, img), env.DB.prepare("UPDATE fun_rounds SET has_image=1 WHERE id=?").bind(r.id));
      }
      await env.DB.batch(st2);
      await settleTimes(env, r.event_id);
      return json({ ok: true });
    }
    if (p === "/api/fun/admin/round/open-now") {
      if (st !== "soon") return bad("This question is already open or closed.");
      const mins = Math.round((Date.parse(r.closes_at) - Date.parse(r.opens_at)) / 60e3);
      await env.DB.prepare("UPDATE fun_rounds SET opens_at=?, closes_at=? WHERE id=?").bind(t, addMin(t, mins), r.id).run();
      await settleTimes(env, r.event_id);
      return json({ ok: true });
    }
    if (p === "/api/fun/admin/round/close-now") {
      if (st !== "open") return bad(st === "soon" ? "This question hasn't opened yet." : "This question has already closed.");
      await env.DB.prepare("UPDATE fun_rounds SET closes_at=? WHERE id=?").bind(t, r.id).run();
      await settleTimes(env, r.event_id);
      return json({ ok: true });
    }
    // Screenshot hunt: the organiser picks the winning picture (or takes the pick back).
    if (p === "/api/fun/admin/round/pick") {
      if (r.kind !== "shot") return bad("Typed answers pick their own winner.");
      if (b.player == null) { await env.DB.prepare("UPDATE fun_rounds SET winner_id=NULL, winner_ign=NULL, winner_left=NULL, won_at=NULL WHERE id=?").bind(r.id).run(); forget(); return json({ ok: true }); }
      const s = await env.DB.prepare("SELECT created_at FROM fun_shots WHERE round_id=? AND player_id=?").bind(r.id, Number(b.player) || 0).first();
      if (!s) return bad("That player hasn't posted a screenshot here.");
      await env.DB.prepare("UPDATE fun_rounds SET winner_id=?, winner_ign=(SELECT COALESCE(ign, name) FROM players WHERE id=?), winner_left=NULL, won_at=? WHERE id=?").bind(Number(b.player), Number(b.player), s.created_at, r.id).run();
      forget();
      return json({ ok: true });
    }
    if (p === "/api/fun/admin/round/delete") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM fun_guesses WHERE round_id=?").bind(r.id),
        env.DB.prepare("DELETE FROM fun_shots WHERE round_id=?").bind(r.id),
        env.DB.prepare("DELETE FROM fun_images WHERE round_id=?").bind(r.id),
        env.DB.prepare("DELETE FROM fun_rounds WHERE id=?").bind(r.id),
        env.DB.prepare("UPDATE fun_rounds SET n=n-1 WHERE event_id=? AND n>?").bind(r.event_id, r.n),
      ]);
      await settleTimes(env, r.event_id);
      return json({ ok: true });
    }
  }
  return bad("Not found", 404);
}

// When a player deletes their Hub profile: remove their answers and screenshots. Past wins stay, as "Former player".
export const funForget = (env, id) => [
  // Rounds they won stay won, under the name they had, with no link to a card.
  env.DB.prepare("UPDATE fun_rounds SET winner_ign=COALESCE(winner_ign, (SELECT COALESCE(ign, name) FROM players WHERE id=?)), winner_left=1 WHERE winner_id=? AND winner_left IS NULL").bind(id, id),
  env.DB.prepare("DELETE FROM fun_guesses WHERE player_id=?").bind(id),
  env.DB.prepare("DELETE FROM fun_shots WHERE player_id=?").bind(id),
];
