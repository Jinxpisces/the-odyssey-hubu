// Unity Nexus Hub (was The Odyssey Hub): community site on Cloudflare with its own small database.
// - Players sign in with their Nexus account (one player list for both sites). No Hub passwords.
// - Profiles, squads and tournament entries live here. The Hub sends Nexus each player's profile, squad, game ID and
//   tournaments, and never gets wallets, orders, payments or emails.
// - If Nexus is down, pages and signed-in players keep working. Only new sign-ins wait.
// - 1v1 tournaments live in src/cups.js. The admin dashboard (reports, blocking, numbers) lives in src/admin.js.
// - Fun events (riddle nights, first right answer wins) live in src/fun.js. The suggestion box lives in src/suggest.js.
// - The help bot (chat helper on every page, answers from a written guide) lives in src/help.js.
// - Appeals from blocked players live in src/appeal.js.
import { cupsApi, cupsForget } from "./cups.js";
import { adminApi, isAdmin } from "./admin.js";
import { funApi, funForget } from "./fun.js";
import { suggestApi, suggestForget } from "./suggest.js";
import { helpApi, helpForget } from "./help.js";
import { appealApi, appealCookie, appealForget } from "./appeal.js";
import { withStats } from "./stats.js";
import { looksLikeId, shownIgn } from "./names.js";
import { eggApi, eggForget } from "./eggs.js";

const SESSION_DAYS = 30;
const COOKIE = "hb_s";
const LCOOKIE = "hb_login";              // waiting sign-in (state + secret), 10 minutes
const TOURNAMENTS = ["Unity Championship I"];
// Squad tournaments taking registrations right now. Championship I has no date yet, so its registration is closed.
const REG_OPEN = new Set([]);
const ROLES = ["Gold Lane", "Mid Lane", "Jungle", "EXP Lane", "Roamer"];
const RANKS = ["Warrior", "Elite", "Master", "Grandmaster", "Epic", "Legend", "Mythic", "Mythical Honor", "Mythical Glory", "Mythical Immortal"];


const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const randHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64url = a => btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const now = () => new Date().toISOString();
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const nexusUrl = env => String(env.NEXUS_URL || "").replace(/\/$/, "");

function readCookie(req, name) {
  for (const part of (req.headers.get("cookie") || "").split(/;\s*/)) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); }
  return null;
}
const back = (url, path, cookies = []) => { const r = new Response(null, { status: 302, headers: { location: url.origin + path } }); for (const c of cookies) r.headers.append("set-cookie", c); return r; };

async function currentPlayer(req, env) {
  const t = readCookie(req, COOKIE);
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return null;
  const p = await env.DB.prepare("SELECT p.*, (SELECT 1 FROM hub_admins a WHERE a.player_id=p.id) AS hub_admin FROM sessions s JOIN players p ON p.id=s.player_id WHERE s.token_hash=? AND s.expires > ?").bind(await sha256("sess:" + t), now()).first();
  return p && !p.blocked_at ? p : null;   // a blocked player counts as signed out
}

// Ask Nexus (never blocks the Hub if Nexus is slow or down).
async function nexus(env, path, body, key) {
  try {
    const r = await fetch(nexusUrl(env) + path, { method: "POST", headers: { "content-type": "application/json", ...(key ? { authorization: "Bearer " + key } : {}) }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(8000) });
    return await r.json();
  } catch { return { ok: false, down: true }; }
}

// Send Nexus this player's profile, squad, game ID and tournament entries.
async function syncToNexus(env, id) {
  const p = await env.DB.prepare("SELECT p.*, s.squad_tag, s.squad_name FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.id=?").bind(id).first();
  if (!p || !p.nexus_key) return;
  const t = await env.DB.prepare("SELECT tournament, created_at FROM tournament_entries WHERE captain_id=? ORDER BY id DESC LIMIT 50").bind(id).all();
  const d = await nexus(env, "/api/hub/sync", { ign: p.ign, squad_tag: p.squad_tag, squad_name: p.squad_name, role: p.main_role, rank: p.mlbb_rank, game_uid: p.game_uid, game_zid: p.game_zid, tournaments: t.results.map(x => ({ name: x.tournament, at: x.created_at })) }, p.nexus_key);
  if (d && d.ok && d.player) await env.DB.prepare("UPDATE players SET name=? WHERE id=?").bind(clip(d.player.name, 40) || p.name, id).run();
}

// The Nexus account name stays out: other players only ever see the IGN a player chose.
const publicPlayer = p => ({ id: p.id, ign: shownIgn(p.ign, p.ign_ok), main_role: p.main_role, mlbb_rank: p.mlbb_rank, main_heroes: p.main_heroes, squad_tag: p.squad_tag || null, squad_name: p.squad_name || null });

async function auth(req, env, url) {
  // Start: off to Nexus with a one-time challenge. The secret behind it stays in a cookie here.
  if (url.pathname === "/auth/nexus/start") {
    if (!nexusUrl(env)) return back(url, "/login.html?err=off");
    const state = randHex(16), verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const q = new URLSearchParams({ state, back: url.origin + "/auth/nexus/callback", challenge: await sha256(verifier) });
    const r = new Response(null, { status: 302, headers: { location: nexusUrl(env) + "/hub/link?" + q } });
    r.headers.append("set-cookie", `${LCOOKIE}=${state}.${verifier}; Path=/auth/nexus; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
    return r;
  }
  // Back from Nexus: swap the code for the player, start a Hub session.
  if (url.pathname === "/auth/nexus/callback") {
    const clear = `${LCOOKIE}=; Path=/auth/nexus; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
    const [state, verifier] = String(readCookie(req, LCOOKIE) || "").split(".");
    if (url.searchParams.get("cancelled")) return back(url, "/login.html?err=cancelled", [clear]);
    const code = url.searchParams.get("code") || "";
    if (!state || !verifier || url.searchParams.get("state") !== state || !/^[0-9a-f]{64}$/.test(code)) return back(url, "/login.html?err=expired", [clear]);
    const d = await nexus(env, "/api/hub/token", { code, verifier });
    if (!d.ok || !d.player || !/^[0-9a-f]{64}$/.test(d.key || "")) return back(url, "/login.html?err=" + (d.down ? "down" : "failed"), [clear]);
    // The game ID is never copied from Nexus: a buyer's saved IDs can belong to friends they topped up.
    // Players type their own ID on their card. An ID copied by the old sign-in is cleared here if they never saved a card.
    const id = Number(d.player.nexus_id), t = now();
    const row = await env.DB.prepare(`INSERT INTO players (id, name, nexus_key, created_at, updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, nexus_key=excluded.nexus_key, updated_at=excluded.updated_at,
        game_uid = CASE WHEN players.ign IS NULL THEN NULL ELSE players.game_uid END,
        game_zid = CASE WHEN players.ign IS NULL THEN NULL ELSE players.game_zid END RETURNING blocked_at`)
      .bind(id, clip(d.player.name, 40) || "Player", d.key, t, t).first();
    // Blocked: no session, but a one-hour appeal key so they can ask the team to look again (src/appeal.js).
    if (row && row.blocked_at) return back(url, "/login.html?err=blocked", [clear, await appealCookie(env, id)]);
    const tok = randHex(32);
    await env.DB.prepare("INSERT INTO sessions (token_hash, player_id, created_at, expires) VALUES (?,?,?,?)").bind(await sha256("sess:" + tok), id, t, new Date(Date.now() + SESSION_DAYS * 86400e3).toISOString()).run();
    if (Math.random() < 0.1) await env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(t).run();
    return back(url, "/members.html", [clear, `${COOKIE}=${tok}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`]);
  }
  return null;
}

async function api(req, env, url, ctx) {
  const p = url.pathname, m = req.method;
  // Changes only from the Hub's own pages.
  if (m === "POST" && req.headers.get("origin") !== url.origin) return json({ ok: false, error: "Open the Hub's own page." }, 403);
  const b = m === "POST" ? await req.json().catch(() => ({})) : {};
  if (p === "/api/ladder" || p === "/api/cups" || p.startsWith("/api/cups/")) return cupsApi({ req, env, url, ctx, body: b, me: await currentPlayer(req, env) });
  if (p === "/api/fun" || p.startsWith("/api/fun/")) return funApi({ req, env, url, body: b, me: await currentPlayer(req, env) });
  if (p.startsWith("/api/suggestions") || p.startsWith("/api/admin/suggestions")) return suggestApi({ req, env, url, body: b, me: await currentPlayer(req, env) });
  if (p === "/api/appeal" || p === "/api/admin/appeals" || p.startsWith("/api/admin/appeals/")) return appealApi({ req, env, url, body: b, me: await currentPlayer(req, env) });
  if (p.startsWith("/api/help/") || p === "/api/admin/help" || p.startsWith("/api/admin/help/")) return helpApi({ req, env, url, ctx, body: b, me: await currentPlayer(req, env) });
  if (p.startsWith("/api/egg/")) return eggApi({ req, env, url, body: b, me: await currentPlayer(req, env) });
  if (p === "/api/report" || p.startsWith("/api/admin/")) return adminApi({ req, env, url, body: b, me: await currentPlayer(req, env) });

  if (p === "/api/members" && m === "GET") {
    const r = await env.DB.prepare("SELECT p.*, s.squad_tag, s.squad_name FROM players p LEFT JOIN squads s ON s.id=p.squad_id WHERE p.ign IS NOT NULL AND p.blocked_at IS NULL ORDER BY p.created_at DESC LIMIT 300").all();
    const extra = await withStats(env, r.results);
    return json({ ok: true, members: r.results.map((x, i) => ({ ...publicPlayer(x), ...extra[i] })) });
  }
  if (p === "/api/tournaments" && m === "GET") {
    const r = await env.DB.prepare("SELECT tournament, squad_tag, squad_name, created_at FROM tournament_entries ORDER BY id DESC LIMIT 200").all();
    return json({ ok: true, tournaments: TOURNAMENTS, entries: r.results });
  }

  const me = await currentPlayer(req, env);
  if (p === "/api/me" && m === "GET") {
    if (!me) return json({ ok: true, signed_in: false, nexus: nexusUrl(env) });
    const s = me.squad_id ? await env.DB.prepare("SELECT squad_tag, squad_name FROM squads WHERE id=?").bind(me.squad_id).first() : null;
    return json({ ok: true, signed_in: true, nexus: nexusUrl(env), ...(isAdmin(env, me) ? { menu: [{ href: "/admin", label: "Admin dashboard", icon: "shield" }] } : {}), me: { ...publicPlayer({ ...me, ...(s || {}) }), ...(await withStats(env, [me]))[0], ign: me.ign, name: me.name, ign_hidden: looksLikeId(me.ign) && !me.ign_ok, game_uid: me.game_uid, game_zid: me.game_zid } });
  }
  if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);

  if (p === "/api/logout" && m === "POST") {
    const t = readCookie(req, COOKIE);
    if (t) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha256("sess:" + t)).run();
    const r = json({ ok: true }); r.headers.append("set-cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); return r;
  }

  if (p === "/api/profile" && m === "POST") {
    const ign = clip(b.ign, 40), tag = clip(b.squad_tag, 8).toUpperCase(), squad = clip(b.squad_name, 60);
    const role = ROLES.includes(b.main_role) ? b.main_role : null, rank = RANKS.includes(b.mlbb_rank) ? b.mlbb_rank : null;
    const uid = clip(b.game_uid, 12), zid = clip(b.game_zid, 6);
    if (!ign || !role || !rank) return json({ ok: false, error: "IGN, Main Role and Rank are needed." }, 400);
    // An IGN that looks like a game ID is allowed, but only after the player sees a warning and chooses to keep it.
    const idLike = looksLikeId(ign), ownId = !!uid && ign.replace(/\D/g, "").startsWith(uid.replace(/\D/g, ""));
    if (idLike && !b.keep_ign && !(me.ign_ok && ign === me.ign)) return json({ ok: false, id_warning: true, own_id: ownId,
      error: ownId ? "Your IGN is the same as your game ID, and everyone can see your IGN. Pick another name to show, or keep it anyway."
        : "Your IGN looks like a game ID, and everyone can see your IGN. Pick another name to show, or keep it anyway." }, 400);
    // The squad is optional: fill in both Squad Tag and Squad Name, or leave both empty to play solo.
    if (!!tag !== !!squad) return json({ ok: false, error: "Fill in both Squad Tag and Squad Name, or leave both empty if you're not in a squad." }, 400);
    if (tag && !/^[A-Z0-9]{1,8}$/.test(tag)) return json({ ok: false, error: "Squad Tag: letters and numbers only, up to 8." }, 400);
    if (!!uid !== !!zid || (uid && (!/^\d{4,12}$/.test(uid) || !/^\d{1,6}$/.test(zid)))) return json({ ok: false, error: "Fill in both the MLBB User ID and the Zone ID (numbers only), or leave both empty." }, 400);
    let s = null;
    if (tag) {
      s = await env.DB.prepare("SELECT id, squad_name FROM squads WHERE squad_tag=?").bind(tag).first();
      if (s && s.squad_name !== squad) return json({ ok: false, error: "That Squad Tag already belongs to a different Squad Name." }, 409);
      if (!s) s = await env.DB.prepare("INSERT INTO squads (squad_tag, squad_name, created_at) VALUES (?,?,?) RETURNING id").bind(tag, squad, now()).first();
    }
    await env.DB.prepare("UPDATE players SET ign=?, ign_ok=?, squad_id=?, main_role=?, mlbb_rank=?, main_heroes=?, game_uid=?, game_zid=?, updated_at=? WHERE id=?")
      .bind(ign, idLike ? 1 : null, s ? s.id : null, role, rank, clip(b.main_heroes, 80) || null, uid || null, zid || null, now(), me.id).run();
    ctx.waitUntil(syncToNexus(env, me.id).catch(() => {}));
    return json({ ok: true });
  }

  if (p === "/api/tournaments/register" && m === "POST") {
    const t = TOURNAMENTS.includes(b.tournament) ? b.tournament : null;
    if (t && !REG_OPEN.has(t)) return json({ ok: false, error: `Registration for ${t} is closed for now. It opens once a date is set.` }, 409);
    const tag = clip(b.squad_tag, 8).toUpperCase(), squad = clip(b.squad_name, 60), cap = clip(b.captain_ign, 40);
    if (!t || !tag || !squad || !cap) return json({ ok: false, error: "Squad Tag, Squad Name and Captain IGN are needed." }, 400);
    const r = await env.DB.prepare("INSERT INTO tournament_entries (tournament, captain_id, squad_tag, squad_name, captain_ign, players, created_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(tournament, squad_tag) DO NOTHING RETURNING id")
      .bind(t, me.id, tag, squad, cap, clip(b.players, 400) || null, now()).first();
    if (!r) return json({ ok: false, error: `That squad is already registered for ${t}.` }, 409);
    ctx.waitUntil(syncToNexus(env, me.id).catch(() => {}));
    return json({ ok: true });
  }

  // Delete my Hub profile: everything here, and Nexus's copy of it.
  if (p === "/api/me/delete" && m === "POST") {
    if (me.nexus_key) await nexus(env, "/api/hub/unlink", {}, me.nexus_key);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM tournament_entries WHERE captain_id=?").bind(me.id),
      ...cupsForget(env, me.id),
      ...funForget(env, me.id),
      ...suggestForget(env, me.id),
      ...helpForget(env, me.id),
      ...appealForget(env, me.id),
      env.DB.prepare("DELETE FROM hub_admins WHERE player_id=?").bind(me.id),
      ...eggForget(env, me.id),
      env.DB.prepare("DELETE FROM sessions WHERE player_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM players WHERE id=?").bind(me.id),
    ]);
    const r = json({ ok: true }); r.headers.append("set-cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`); return r;
  }
  return json({ ok: false, error: "Not found" }, 404);
}

// The admin page and its own files open only for admins (wrangler.toml sends these paths here first).
const ADMIN_PAGE = new Set(["/admin", "/admin/", "/admin.html", "/assets/admin.css", "/assets/fun-admin.js", "/assets/help-admin.js", "/assets/appeal-admin.js", "/assets/admin-ui.js"]);
const SEC = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    let res;
    try {
      if (url.pathname.startsWith("/auth/nexus/")) res = await auth(req, env, url);
      // The admin page opens only for admins. Everyone else gets the normal "page not found".
      else if (ADMIN_PAGE.has(url.pathname)) {
        if (!isAdmin(env, await currentPlayer(req, env))) {
          const nf = await env.ASSETS.fetch(new Request(new URL("/__not-found__", url.origin)));
          res = new Response(nf.body, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
        } else {
          const a = await env.ASSETS.fetch(req);
          res = new Response(a.body, a); res.headers.set("cache-control", "private, no-store");
        }
      }
      else if (url.pathname.startsWith("/api/")) res = await api(req, env, url, ctx);
    } catch (e) { console.error(e); res = json({ ok: false, error: "Server error" }, 500); }
    if (!res) res = await env.ASSETS.fetch(req);
    const r = new Response(res.body, res);
    for (const [k, v] of Object.entries(SEC)) r.headers.set(k, v);
    return r;
  },
};
