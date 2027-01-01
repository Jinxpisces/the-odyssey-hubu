// Admin dashboard for the Hub (page: public/admin.html, served only to admins by src/worker.js).
// - Today: disputed 1v1 matches, matches past their play-by time, open player reports, new sign-ups.
// - Tournaments: the page uses the organiser tools in src/cups.js (create, draw, decide, delete); this file adds
//   "close sign-ups now" and the chat of one match.
// - Players: search, reports, block and unblock.
// - Numbers: players, squads and events this week.
// Who runs the Hub:
// - The owner: OWNER_ID in wrangler.toml (their Hub player number, which is their Nexus player number). Only the owner
//   adds or removes admins, blocks an admin, reads and closes reports about admins, and settles matches admins play in.
//   Nobody can block the owner.
// - Admins: players the owner added from the dashboard (table hub_admins). They run tournaments and look after players,
//   but can't act on the owner or on each other.
// Reads stay light: no polling, each list has a limit, counts are one pass over small tables.
// Purchases stay in Nexus: the page links to Nexus admin instead of copying store data here.

export const REPORT_REASONS = ["Cheating", "Rude or abusive chat", "Didn't show up", "Wrong result", "Other"];
const WEEK = 7 * 86400e3;
const now = () => new Date().toISOString();
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);

export const ownerId = env => Number(env.OWNER_ID || String(env.ADMIN_IDS || "").split(",")[0]) || null;
export const isOwner = (env, me) => !!me && !me.blocked_at && me.id === ownerId(env);
// me comes from currentPlayer (src/worker.js), which also reads whether the player is in hub_admins.
export const isAdmin = (env, me) => !!me && !me.blocked_at && (me.id === ownerId(env) || me.hub_admin === 1);
// Every admin's number, the owner included (a small table, read only when an action needs it).
export async function adminSet(env) {
  const r = await env.DB.prepare("SELECT player_id FROM hub_admins").all();
  const s = new Set(r.results.map(x => x.player_id)); const o = ownerId(env); if (o) s.add(o);
  return s;
}
const roleOf = (env, set, id) => id === ownerId(env) ? "owner" : set.has(id) ? "admin" : null;
// Admins don't see each other: only the owner sees who the other admins are. For anyone else, another admin is
// left out of player lists, can't be opened, and shows as "another admin" where they acted (a block, an appeal answer).
export const hidesAdmin = (env, me, set, id) => !isOwner(env, me) && id !== me.id && id !== ownerId(env) && set.has(id);
export const staffLabel = (env, me, set, id, name) => hidesAdmin(env, me, set, id) ? "another admin" : id === me.id ? "you" : name;

const roundName = (r, rounds) => { const left = rounds - r; return left === 0 ? "Final" : left === 1 ? "Semi-final" : left === 2 ? "Quarter-final" : "Round " + r; };
const nexusAdmin = env => { const u = String(env.NEXUS_URL || "").replace(/\/$/, ""); return u ? u + "/admin?tab=wallets" : null; };

// Names for the players of these matches: IGN, else Nexus name, else the practice label.
async function matchNames(env, ms) {
  const ids = [...new Set(ms.flatMap(m => [m.p1_id, m.p2_id]).filter(x => x != null && x > 0))];
  const out = new Map();
  if (ids.length) {
    const r = await env.DB.prepare(`SELECT p.id, p.ign, p.name, s.squad_tag FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
    for (const x of r.results) out.set(x.id, x);
  }
  const prac = ms.filter(m => m.p1_id < 0 || m.p2_id < 0);
  if (prac.length) {
    const cups = [...new Set(prac.map(m => m.cup_id))];
    const r = await env.DB.prepare(`SELECT cup_id, player_id, label FROM cup_players WHERE player_id<0 AND cup_id IN (${cups.map(() => "?").join(",")})`).bind(...cups).all();
    for (const x of r.results) out.set(x.cup_id + ":" + x.player_id, { name: x.label, practice: true });
  }
  return (m, pid) => {
    if (pid == null) return null;
    const x = pid < 0 ? out.get(m.cup_id + ":" + pid) : out.get(pid);
    return { id: pid > 0 ? pid : null, name: (x && (x.ign || x.name)) || "Former player", tag: (x && x.squad_tag) || null, practice: pid < 0 };
  };
}

function matchRow(m, nm, shots) {
  const said = id => id == null ? null : id === m.p1_id ? "a" : "b";
  return {
    key: m.id, cup: m.cup_name, round: roundName(m.round, m.rounds), status: m.status, play_by: m.play_by, room: m.room_code || "",
    a: nm(m, m.p1_id), b: nm(m, m.p2_id), a_says: said(m.p1_report), b_says: said(m.p2_report),
    shots: { a: shots.has(m.id + ":" + m.p1_id), b: shots.has(m.id + ":" + m.p2_id) },
  };
}

async function reportRows(env, rs) {
  const ids = [...new Set(rs.flatMap(r => [r.player_id, r.by_id]))];
  const names = new Map();
  if (ids.length) {
    const r = await env.DB.prepare(`SELECT id, ign, name, blocked_at FROM players WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
    for (const x of r.results) names.set(x.id, x);
  }
  const nm = id => { const x = names.get(id); return { id, name: x ? x.ign || x.name : "Former player", blocked: !!(x && x.blocked_at) }; };
  return rs.map(r => ({ key: r.id, player: nm(r.player_id), by: nm(r.by_id), match: r.match_id, reason: r.reason, note: r.note || "", status: r.status, at: r.created_at, closed_at: r.closed_at }));
}

export async function adminApi({ req, env, url, body: b, me }) {
  const p = url.pathname, m = req.method;

  // ---- Players: report their 1v1 opponent ----
  if (p === "/api/report" && m === "POST") {
    if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);
    const x = await env.DB.prepare("SELECT * FROM cup_matches WHERE id=?").bind(Number(b.match) || 0).first();
    if (!x || (x.p1_id !== me.id && x.p2_id !== me.id)) return bad("That match isn't yours.", 404);
    const them = x.p1_id === me.id ? x.p2_id : x.p1_id;
    if (!(them > 0)) return bad("Practice players can't be reported.");
    const reason = REPORT_REASONS.includes(b.reason) ? b.reason : null;
    if (!reason) return bad("Pick a reason.");
    const note = String(b.note ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, 500);
    const r = await env.DB.batch([
      env.DB.prepare("SELECT COUNT(*) AS n FROM player_reports WHERE by_id=? AND match_id=? AND status='open'").bind(me.id, x.id),
      env.DB.prepare("SELECT COUNT(*) AS n FROM player_reports WHERE by_id=? AND created_at > ?").bind(me.id, new Date(Date.now() - 86400e3).toISOString()),
    ]);
    if (r[0].results[0].n) return bad("You've already reported this match. An admin will look at it.");
    if (r[1].results[0].n >= 5) return bad("You've sent a lot of reports today. Try again tomorrow.", 429);
    await env.DB.prepare("INSERT INTO player_reports (player_id, by_id, match_id, reason, note, created_at) VALUES (?,?,?,?,?,?)").bind(them, me.id, x.id, reason, note || null, now()).run();
    return json({ ok: true });
  }

  // ---- Everything else is for admins only ----
  if (!p.startsWith("/api/admin/")) return null;
  if (!isAdmin(env, me)) return bad("Not found", 404);
  const owner = isOwner(env, me), oid = ownerId(env) || 0;
  // Reports about the owner or an admin are for the owner's eyes only.
  const notAboutAdmins = owner ? "1=1" : "(player_id <> ? AND player_id NOT IN (SELECT player_id FROM hub_admins))";
  const naArgs = owner ? [] : [oid];

  if (p === "/api/admin/overview" && m === "GET") {
    const t = now(), week = new Date(Date.now() - WEEK).toISOString();
    const [pl, sq, cups, played, entries, reportsOpen, newest, queue, openReports, ideas] = await env.DB.batch([
      env.DB.prepare("SELECT COUNT(*) AS n, COUNT(ign) AS cards, SUM(created_at >= ?) AS week, SUM(blocked_at IS NOT NULL) AS blocked FROM players").bind(week),
      env.DB.prepare("SELECT COUNT(*) AS n, SUM(created_at >= ?) AS week FROM squads").bind(week),
      env.DB.prepare("SELECT SUM(status='open') AS open, SUM(status='drawn') AS playing, SUM(created_at >= ? OR (done_at IS NOT NULL AND done_at >= ?) OR status<>'done') AS week FROM cups").bind(week, week),
      env.DB.prepare("SELECT COUNT(*) AS n FROM cup_matches WHERE status='done' AND decided_by<>'bye' AND done_at >= ?").bind(week),
      env.DB.prepare("SELECT COUNT(*) AS n FROM tournament_entries WHERE created_at >= ?").bind(week),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM player_reports WHERE status='open' AND ${notAboutAdmins}`).bind(...naArgs),
      env.DB.prepare("SELECT p.id, p.name, p.ign, p.created_at, p.blocked_at, s.squad_tag FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.created_at >= ? ORDER BY p.created_at DESC LIMIT 10").bind(week),
      env.DB.prepare(`SELECT m.*, c.name AS cup_name, c.rounds FROM cup_matches m JOIN cups c ON c.id=m.cup_id
        WHERE m.status='disputed' OR (m.status='ready' AND m.play_by < ?) ORDER BY m.status='disputed' DESC, m.play_by LIMIT 30`).bind(t),
      env.DB.prepare(`SELECT * FROM player_reports WHERE status='open' AND ${notAboutAdmins} ORDER BY created_at DESC LIMIT 20`).bind(...naArgs),
      env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE status='new'"),
    ]);
    const ms = queue.results;
    const nm = await matchNames(env, ms);
    const shots = new Set();
    const disputed = ms.filter(x => x.status === "disputed");
    if (disputed.length) {
      const s = await env.DB.prepare(`SELECT match_id, player_id FROM cup_shots WHERE match_id IN (${disputed.map(() => "?").join(",")})`).bind(...disputed.map(x => x.id)).all();
      for (const x of s.results) shots.add(x.match_id + ":" + x.player_id);
    }
    const P = pl.results[0], S = sq.results[0], C = cups.results[0], admins = await adminSet(env);
    return json({
      ok: true, at: t, owner, ideas_new: ideas.results[0].n, nexus_admin: nexusAdmin(env), test_copy: String(env.HUB_TEST || "") === "1",
      disputes: disputed.map(x => matchRow(x, nm, shots)),
      late: ms.filter(x => x.status === "ready").map(x => matchRow(x, nm, shots)),
      reports: await reportRows(env, openReports.results), reports_open: reportsOpen.results[0].n,
      signups: newest.results.filter(x => !hidesAdmin(env, me, admins, x.id)).map(x => ({ id: x.id, name: x.name, ign: x.ign, tag: x.squad_tag, at: x.created_at, blocked: !!x.blocked_at })),
      numbers: {
        players: P.n || 0, cards: P.cards || 0, players_week: P.week || 0, blocked: P.blocked || 0,
        squads: S.n || 0, squads_week: S.week || 0,
        cups_week: C.week || 0, cups_open: C.open || 0, cups_playing: C.playing || 0,
        matches_week: played.results[0].n || 0, entries_week: entries.results[0].n || 0,
      },
    });
  }

  // Chat of one match, for settling a dispute or a late match.
  if (p === "/api/admin/match" && m === "GET") {
    const x = await env.DB.prepare("SELECT m.*, c.name AS cup_name, c.rounds FROM cup_matches m JOIN cups c ON c.id=m.cup_id WHERE m.id=?").bind(Number(url.searchParams.get("id")) || 0).first();
    if (!x) return bad("That match isn't there any more.", 404);
    const r = await env.DB.prepare("SELECT * FROM (SELECT id, player_id, body, created_at FROM cup_messages WHERE match_id=? ORDER BY id DESC LIMIT 60) ORDER BY id").bind(x.id).all();
    return json({ ok: true, chat: r.results.map(c => ({ from: c.player_id === x.p1_id ? "a" : c.player_id === x.p2_id ? "b" : "x", text: c.body, at: c.created_at })) });
  }

  // Players: newest first, or search by IGN, Nexus name, squad tag or Nexus number.
  if (p === "/api/admin/players" && m === "GET") {
    const q = clip(url.searchParams.get("q"), 40), f = url.searchParams.get("show");
    const where = [], args = [];
    if (q) {
      const like = "%" + q.replace(/[\\%_]/g, c => "\\" + c) + "%";
      where.push("(p.ign LIKE ? ESCAPE '\\' OR p.name LIKE ? ESCAPE '\\' OR s.squad_tag LIKE ? ESCAPE '\\' OR s.squad_name LIKE ? ESCAPE '\\' OR p.id = ?)");
      args.push(like, like, like, like, /^\d{1,12}$/.test(q.replace(/^#/, "")) ? Number(q.replace(/^#/, "")) : -1);
    }
    if (f === "blocked") where.push("p.blocked_at IS NOT NULL");
    if (f === "reported") where.push("p.id IN (SELECT player_id FROM player_reports WHERE status='open')");
    if (f === "admins") { where.push("(p.id IN (SELECT player_id FROM hub_admins) OR p.id = ?)"); args.push(oid); }
    if (!owner) { where.push("(p.id NOT IN (SELECT player_id FROM hub_admins) OR p.id = ?)"); args.push(me.id); }
    const r = await env.DB.prepare(`SELECT p.id, p.name, p.ign, p.main_role, p.mlbb_rank, p.created_at, p.blocked_at, s.squad_tag, s.squad_name,
        (SELECT COUNT(*) FROM player_reports r WHERE r.player_id=p.id AND r.status='open') AS reports
      FROM players p LEFT JOIN squads s ON s.id=p.squad_id ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY p.created_at DESC LIMIT 40`).bind(...args).all();
    const admins = await adminSet(env);
    return json({ ok: true, owner, players: r.results.map(x => { const staff = roleOf(env, admins, x.id);
      return { id: x.id, name: x.name, ign: x.ign, role: x.main_role, rank: x.mlbb_rank, tag: x.squad_tag, squad: x.squad_name,
        joined: x.created_at, blocked: !!x.blocked_at, reports: staff && !owner ? 0 : x.reports, staff }; }) });
  }

  // One player: card, block state, reports, recent 1v1 matches.
  if (p === "/api/admin/player" && m === "GET") {
    const id = Number(url.searchParams.get("id")) || 0;
    const x = await env.DB.prepare("SELECT p.*, s.squad_tag, s.squad_name FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.id=?").bind(id).first();
    if (!x || hidesAdmin(env, me, await adminSet(env), x.id)) return bad("That player isn't on the Hub any more.", 404);
    const [rep, ms, cups] = await env.DB.batch([
      env.DB.prepare("SELECT * FROM player_reports WHERE player_id=? OR by_id=? ORDER BY id DESC LIMIT 30").bind(id, id),
      env.DB.prepare(`SELECT m.*, c.name AS cup_name, c.rounds FROM cup_matches m JOIN cups c ON c.id=m.cup_id
        WHERE (m.p1_id=? OR m.p2_id=?) AND m.status<>'waiting' ORDER BY m.id DESC LIMIT 10`).bind(id, id),
      env.DB.prepare("SELECT COUNT(*) AS n FROM cup_players WHERE player_id=?").bind(id),
    ]);
    const nm = await matchNames(env, ms.results);
    const by = x.blocked_by ? await env.DB.prepare("SELECT ign, name FROM players WHERE id=?").bind(x.blocked_by).first() : null;
    const admins = await adminSet(env), staff = roleOf(env, admins, id);
    const reports = (await reportRows(env, rep.results)).filter(r => owner || !(r.player.id === oid || admins.has(r.player.id)));
    return json({ ok: true, you_owner: owner, player: { staff,
      id: x.id, name: x.name, ign: x.ign, role: x.main_role, rank: x.mlbb_rank, heroes: x.main_heroes, tag: x.squad_tag, squad: x.squad_name,
      joined: x.created_at, updated: x.updated_at, cups: cups.results[0].n,
      blocked: x.blocked_at ? { at: x.blocked_at, reason: x.blocked_reason || "", by: by ? staffLabel(env, me, admins, x.blocked_by, by.ign || by.name) : null } : null,
    },
      reports_about: reports.filter(r => r.player.id === id), reports_by: reports.filter(r => r.by.id === id).length,
      matches: ms.results.map(r => { const a = nm(r, r.p1_id), b = nm(r, r.p2_id), mine = r.p1_id === id ? a : b, them = r.p1_id === id ? b : a;
        return { key: r.id, cup: r.cup_name, round: roundName(r.round, r.rounds), status: r.status, opponent: them ? them.name : null,
          result: r.status !== "done" ? null : r.winner_id === id ? (r.decided_by === "bye" ? "Free pass" : "Won") : "Lost", by: r.decided_by, at: r.done_at || r.play_by }; }),
      nexus_admin: nexusAdmin(env) });
  }

  if (m !== "POST") return bad("Not found", 404);

  if (p === "/api/admin/block" || p === "/api/admin/unblock") {
    const id = Number(b.player) || 0;
    const x = await env.DB.prepare("SELECT id, blocked_at FROM players WHERE id=?").bind(id).first();
    if (!x) return bad("That player isn't on the Hub any more.", 404);
    if (p === "/api/admin/unblock") {
      await env.DB.prepare("UPDATE players SET blocked_at=NULL, blocked_reason=NULL, blocked_by=NULL WHERE id=?").bind(id).run();
      return json({ ok: true });
    }
    if (id === me.id) return bad("You can't block yourself.");
    if (id === oid) return bad("The Hub's owner can't be blocked.");
    const isStaff = (await adminSet(env)).has(id);
    if (isStaff && !owner) return bad("That player isn't on the Hub any more.", 404);   // admins don't see each other
    if (x.blocked_at) return bad("This player is already blocked.");
    const reason = clip(b.reason, 200);
    if (!reason) return bad("Write a short reason, so other admins know why.");
    // Sign them out everywhere and take them out of cups that still take sign-ups. Matches already drawn stay:
    // they show under late matches, where an admin can give the win to the other player.
    await env.DB.batch([
      env.DB.prepare("UPDATE players SET blocked_at=?, blocked_reason=?, blocked_by=? WHERE id=?").bind(now(), reason, me.id, id),
      env.DB.prepare("DELETE FROM sessions WHERE player_id=?").bind(id),
      env.DB.prepare("DELETE FROM cup_players WHERE player_id=? AND cup_id IN (SELECT id FROM cups WHERE status='open')").bind(id),
      env.DB.prepare("DELETE FROM hub_admins WHERE player_id=?").bind(id),   // a blocked admin stops being an admin
    ]);
    return json({ ok: true });
  }

  if (p === "/api/admin/report/close") {
    const rp = await env.DB.prepare("SELECT player_id FROM player_reports WHERE id=?").bind(Number(b.report) || 0).first();
    if (!rp) return bad("That report isn't there any more.", 404);
    if (!owner && (await adminSet(env)).has(rp.player_id)) return bad("Only the owner can close a report about an admin.", 403);
    const r = await env.DB.prepare("UPDATE player_reports SET status='closed', closed_at=?, closed_by=? WHERE id=? AND status='open' RETURNING id").bind(now(), me.id, Number(b.report) || 0).first();
    return r ? json({ ok: true }) : bad("That report is already closed.");
  }

  // Owner only: add or remove admins.
  if (p === "/api/admin/admins/add" || p === "/api/admin/admins/remove") {
    if (!owner) return bad("Only the owner can change who the admins are.", 403);
    const id = Number(b.player) || 0;
    if (id === oid) return bad("You're the owner already.");
    if (p === "/api/admin/admins/remove") {
      await env.DB.prepare("DELETE FROM hub_admins WHERE player_id=?").bind(id).run();
      return json({ ok: true });
    }
    const x = await env.DB.prepare("SELECT id, blocked_at FROM players WHERE id=?").bind(id).first();
    if (!x) return bad("That player isn't on the Hub any more.", 404);
    if (x.blocked_at) return bad("Unblock this player first.");
    await env.DB.prepare("INSERT INTO hub_admins (player_id, added_by, added_at) VALUES (?,?,?) ON CONFLICT(player_id) DO NOTHING").bind(id, me.id, now()).run();
    return json({ ok: true });
  }

  // Stop sign-ups now, without drawing yet.
  if (p === "/api/admin/cup/close") {
    const r = await env.DB.prepare("UPDATE cups SET closes_at=? WHERE id=? AND status='open' AND closes_at > ? RETURNING id").bind(now(), Number(b.cup) || 0, now()).first();
    return r ? json({ ok: true }) : bad("Sign-ups for this cup are already closed.");
  }

  return bad("Not found", 404);
}
