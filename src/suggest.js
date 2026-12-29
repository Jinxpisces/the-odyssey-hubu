// Suggestion box (page: public/suggest.html; admins sort them on the dashboard, Ideas tab).
// - Signed-in players send an idea: a new feature, something to improve, or something else. Up to 3 a day each.
// - Each player sees only their own suggestions, with the status and any note from an admin.
// - Admins (src/admin.js) list them and mark each as planned, done or declined.
import { isAdmin } from "./admin.js";

export const KINDS = { feature: "New feature", improve: "Improve something", other: "Something else", question: "Question for the team" };
const STATUSES = ["new", "planned", "done", "declined"];
const PER_DAY = 3;
const now = () => new Date().toISOString();
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const clipText = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bad = (error, s = 400) => json({ ok: false, error }, s);
const view = x => ({ key: x.id, kind: x.kind, title: x.title, body: x.body || "", status: x.status, reply: x.reply || "", at: x.created_at, updated: x.updated_at });

export async function suggestApi({ req, env, url, body: b, me }) {
  const p = url.pathname, m = req.method;

  if (p === "/api/suggestions" || p === "/api/suggestions/mine") {
    if (!me) return json({ ok: false, signed_out: true, error: "Sign in with Nexus first." }, 401);
    if (p === "/api/suggestions/mine" && m === "GET") {
      const r = await env.DB.prepare("SELECT * FROM suggestions WHERE player_id=? ORDER BY id DESC LIMIT 30").bind(me.id).all();
      return json({ ok: true, kinds: KINDS, suggestions: r.results.map(view) });
    }
    if (p !== "/api/suggestions" || m !== "POST") return bad("Not found", 404);
    const kind = KINDS[b.kind] ? b.kind : null, title = clip(b.title, 80), text = clipText(b.body, 800);
    if (!kind) return bad("Pick what kind of idea it is.");
    if (title.length < 4) return bad("Give your idea a short title.");
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE player_id=? AND created_at > ?").bind(me.id, new Date(Date.now() - 86400e3).toISOString()).first();
    if (n.n >= PER_DAY) return bad(`You can send ${PER_DAY} ideas a day. Try again tomorrow.`, 429);
    const dup = await env.DB.prepare("SELECT id FROM suggestions WHERE player_id=? AND title=? AND status IN ('new','planned')").bind(me.id, title).first();
    if (dup) return bad("You've already sent this one. It's in the box.");
    await env.DB.prepare("INSERT INTO suggestions (player_id, kind, title, body, created_at) VALUES (?,?,?,?,?)").bind(me.id, kind, title, text || null, now()).run();
    return json({ ok: true });
  }

  // ---- Admins ----
  if (!p.startsWith("/api/admin/suggestions")) return null;
  if (!isAdmin(env, me)) return bad("Not found", 404);
  if (p === "/api/admin/suggestions" && m === "GET") {
    const st = url.searchParams.get("status");
    const where = STATUSES.includes(st) ? "WHERE s.status=?" : "", args = where ? [st] : [];
    const [list, counts] = await env.DB.batch([
      env.DB.prepare(`SELECT s.*, p.ign, p.name FROM suggestions s LEFT JOIN players p ON p.id=s.player_id ${where} ORDER BY s.id DESC LIMIT 50`).bind(...args),
      env.DB.prepare("SELECT status, COUNT(*) AS n FROM suggestions GROUP BY status"),
    ]);
    return json({ ok: true, kinds: KINDS, counts: Object.fromEntries(counts.results.map(x => [x.status, x.n])),
      suggestions: list.results.map(x => ({ ...view(x), by: { id: x.player_id, name: x.ign || x.name || "Former player" } })) });
  }
  if (p === "/api/admin/suggestions/set" && m === "POST") {
    const status = STATUSES.includes(b.status) ? b.status : null;
    if (!status) return bad("Pick a status.");
    const r = await env.DB.prepare("UPDATE suggestions SET status=?, reply=?, updated_at=?, updated_by=? WHERE id=? RETURNING id")
      .bind(status, clipText(b.reply, 300) || null, now(), me.id, Number(b.key) || 0).first();
    return r ? json({ ok: true }) : bad("That suggestion isn't there any more.", 404);
  }
  return bad("Not found", 404);
}

// When a player deletes their Hub profile, their suggestions go too.
export const suggestForget = (env, id) => [env.DB.prepare("DELETE FROM suggestions WHERE player_id=?").bind(id)];
