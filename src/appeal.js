// Appeals: a blocked player asks the team to look at their block again.
// - A blocked player can't sign in. When they try, Nexus still confirms who they are, and the Hub gives them a one-hour
//   appeal key (cookie) instead of a session. With it, the sign-in page lets them send one appeal and see the team's reply.
// - Admins see open appeals on the dashboard (Today tab, /assets/appeal-admin.js) and unblock or keep the block, with a note.
// - The key opens nothing else: no profile, no tournaments, no chat.
import { isAdmin, adminSet, staffLabel } from "./admin.js";

const KCOOKIE = "hb_appeal";
const PER_30_DAYS = 3;
const now = () => new Date().toISOString();
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const clipText = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);
function readCookie(req, name) {
  for (const part of (req.headers.get("cookie") || "").split(/;\s*/)) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); }
  return null;
}

// Called by the sign-in callback when the player is blocked. Returns the Set-Cookie value.
export async function appealCookie(env, playerId) {
  const tok = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM appeal_keys WHERE expires < ?").bind(now()),
    env.DB.prepare("INSERT INTO appeal_keys (token_hash, player_id, expires) VALUES (?,?,?)").bind(await sha256("appeal:" + tok), playerId, new Date(Date.now() + 3600e3).toISOString()),
  ]);
  return `${KCOOKIE}=${tok}; Path=/api/appeal; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`;
}
async function appealPlayer(req, env) {
  const t = readCookie(req, KCOOKIE);
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return null;
  return await env.DB.prepare("SELECT p.id, p.ign, p.name, p.blocked_at FROM appeal_keys k JOIN players p ON p.id=k.player_id WHERE k.token_hash=? AND k.expires > ?")
    .bind(await sha256("appeal:" + t), now()).first();
}
const mine = x => ({ key: x.id, text: x.body, status: x.status, reply: x.reply || "", at: x.created_at, closed: x.closed_at });

export async function appealApi({ req, env, url, body: b, me }) {
  const p = url.pathname, m = req.method;

  if (p === "/api/appeal") {
    const pl = await appealPlayer(req, env);
    if (!pl) return json({ ok: true, can: false });
    const list = (await env.DB.prepare("SELECT * FROM appeals WHERE player_id=? ORDER BY id DESC LIMIT 3").bind(pl.id).all()).results;
    if (!pl.blocked_at) return json({ ok: true, can: false, unblocked: true, appeals: list.map(mine) });
    if (m === "GET") return json({ ok: true, can: !list.some(x => x.status === "open"), name: pl.ign || pl.name, appeals: list.map(mine) });
    if (m !== "POST") return bad("Not found", 404);
    const text = clipText(b.text, 800);
    if (text.length < 10) return bad("Tell the team in a sentence or two why the block should be looked at again.");
    if (list.some(x => x.status === "open")) return bad("Your appeal is already with the team. Their reply shows here.");
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM appeals WHERE player_id=? AND created_at > ?").bind(pl.id, new Date(Date.now() - 30 * 86400e3).toISOString()).first();
    if (n.n >= PER_30_DAYS) return bad(`You can send ${PER_30_DAYS} appeals in 30 days. Try again later.`, 429);
    await env.DB.prepare("INSERT INTO appeals (player_id, body, created_at) VALUES (?,?,?)").bind(pl.id, text, now()).run();
    return json({ ok: true });
  }

  // ---- Admins ----
  if (!isAdmin(env, me)) return bad("Not found", 404);
  if (p === "/api/admin/appeals" && m === "GET") {
    const [open, done] = await env.DB.batch([
      env.DB.prepare(`SELECT a.*, p.ign, p.name, p.blocked_at, p.blocked_reason, p.blocked_by, b.ign AS by_ign, b.name AS by_name FROM appeals a
        LEFT JOIN players p ON p.id=a.player_id LEFT JOIN players b ON b.id=p.blocked_by WHERE a.status='open' ORDER BY a.id LIMIT 30`),
      env.DB.prepare(`SELECT a.*, p.ign, p.name, c.ign AS c_ign, c.name AS c_name FROM appeals a LEFT JOIN players p ON p.id=a.player_id
        LEFT JOIN players c ON c.id=a.closed_by WHERE a.status<>'open' ORDER BY a.closed_at DESC LIMIT 10`),
    ]);
    const admins = await adminSet(env);
    return json({ ok: true,
      open: open.results.map(x => ({ key: x.id, player: { id: x.player_id, name: x.ign || x.name || "Former player" }, text: x.body, at: x.created_at,
        blocked: x.blocked_at ? { at: x.blocked_at, reason: x.blocked_reason || "", by: x.blocked_by ? staffLabel(env, me, admins, x.blocked_by, x.by_ign || x.by_name || null) : null } : null })),
      done: done.results.map(x => ({ key: x.id, player: { id: x.player_id, name: x.ign || x.name || "Former player" }, text: x.body, status: x.status, reply: x.reply || "",
        at: x.closed_at, by: x.closed_by ? staffLabel(env, me, admins, x.closed_by, x.c_ign || x.c_name || null) : null })) });
  }
  if (p === "/api/admin/appeals/answer" && m === "POST") {
    const decision = ["unblock", "keep"].includes(b.decision) ? b.decision : null;
    if (!decision) return bad("Pick unblock or keep the block.");
    const reply = clipText(b.reply, 300);
    if (decision === "keep" && reply.length < 3) return bad("Write a short note for the player, so they know why.");
    const a = await env.DB.prepare("SELECT * FROM appeals WHERE id=? AND status='open'").bind(Number(b.key) || 0).first();
    if (!a) return bad("That appeal has already been answered.", 404);
    const t = now(), st = [env.DB.prepare("UPDATE appeals SET status=?, reply=?, closed_at=?, closed_by=? WHERE id=? AND status='open'").bind(decision === "unblock" ? "unblocked" : "kept", reply || null, t, me.id, a.id)];
    if (decision === "unblock") st.push(env.DB.prepare("UPDATE players SET blocked_at=NULL, blocked_reason=NULL, blocked_by=NULL WHERE id=?").bind(a.player_id));
    await env.DB.batch(st);
    return json({ ok: true });
  }
  return bad("Not found", 404);
}

export const appealForget = (env, id) => [env.DB.prepare("DELETE FROM appeals WHERE player_id=?").bind(id), env.DB.prepare("DELETE FROM appeal_keys WHERE player_id=?").bind(id)];
