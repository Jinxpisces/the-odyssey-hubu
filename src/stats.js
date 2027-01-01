// Player stats and badges for player cards. Worked out from 1v1 results, fun events and sign-up dates:
// there is no table of their own, so nothing can get out of step.
// - 1v1 wins and losses count real matches only: free passes (byes) and practice players don't count.
// - One small copy per server for 30 seconds, so the members list stays cheap to read.

// A badge: key, name, icon (from the Hub's icon set) and what earns it. Order here is the order on the card.
export const BADGES = [
  { key: "champion", name: "Champion", icon: "crown", about: "Won a 1v1 tournament" },
  { key: "finalist", name: "Finalist", icon: "target", about: "Played in a 1v1 final" },
  { key: "tenwins", name: "10 wins", icon: "up", about: "Won 10 1v1 matches" },
  { key: "firstwin", name: "First win", icon: "sword", about: "Won a 1v1 match" },
  { key: "quickmind", name: "Quick mind", icon: "brain", about: "First right answer at a fun event" },
  { key: "regular", name: "Regular", icon: "calendar", about: "Signed up for 5 1v1 tournaments" },
  { key: "founder", name: "Founding member", icon: "star", about: "Joined the Hub in its first month" },
];
const FOUNDING_UNTIL = "2027-02-01T00:00:00.000Z";
const TTL = 30e3;
let copy = null;

async function load(env) {
  if (copy && Date.now() - copy.at < TTL) return copy.map;
  const real = "status='done' AND decided_by<>'bye' AND p1_id>0 AND p2_id>0";
  const [w, l, t, f, fun, cups] = await env.DB.batch([
    env.DB.prepare(`SELECT winner_id AS id, COUNT(*) AS n FROM cup_matches WHERE ${real} GROUP BY winner_id`),
    env.DB.prepare(`SELECT CASE WHEN winner_id=p1_id THEN p2_id ELSE p1_id END AS id, COUNT(*) AS n FROM cup_matches WHERE ${real} GROUP BY 1`),
    env.DB.prepare("SELECT winner_id AS id, COUNT(*) AS n FROM cups WHERE status='done' AND winner_id>0 GROUP BY winner_id"),
    env.DB.prepare(`SELECT id, COUNT(*) AS n FROM (SELECT m.p1_id AS id FROM cup_matches m JOIN cups c ON c.id=m.cup_id WHERE m.round=c.rounds AND m.p1_id>0 AND m.p2_id>0
      UNION ALL SELECT m.p2_id FROM cup_matches m JOIN cups c ON c.id=m.cup_id WHERE m.round=c.rounds AND m.p1_id>0 AND m.p2_id>0) GROUP BY id`),
    env.DB.prepare("SELECT winner_id AS id, COUNT(*) AS n FROM fun_rounds WHERE winner_id IS NOT NULL GROUP BY winner_id"),
    env.DB.prepare("SELECT player_id AS id, COUNT(*) AS n FROM cup_players WHERE player_id>0 GROUP BY player_id"),
  ]);
  const map = new Map(), get = id => { if (!map.has(id)) map.set(id, { wins: 0, losses: 0, titles: 0, finals: 0, fun: 0, cups: 0 }); return map.get(id); };
  for (const [rows, k] of [[w, "wins"], [l, "losses"], [t, "titles"], [f, "finals"], [fun, "fun"], [cups, "cups"]]) for (const x of rows.results) get(x.id)[k] = x.n;
  copy = { at: Date.now(), map };
  return map;
}
export const forgetStats = () => { copy = null; };

function badgesOf(p, s) {
  const has = {
    champion: s.titles > 0, finalist: s.finals > 0 && s.titles === 0, tenwins: s.wins >= 10, firstwin: s.wins >= 1 && s.wins < 10,
    quickmind: s.fun > 0, regular: s.cups >= 5, founder: !!p.created_at && p.created_at < FOUNDING_UNTIL,
  };
  return BADGES.filter(b => has[b.key]).map(b => ({ key: b.key, name: b.key === "champion" && s.titles > 1 ? `Champion ×${s.titles}` : b.name, icon: b.icon, about: b.about }));
}

// Add { stats, badges } to each player row (rows need id and created_at).
export async function withStats(env, rows) {
  const map = await load(env);
  return rows.map(p => { const s = map.get(p.id) || { wins: 0, losses: 0, titles: 0, finals: 0, fun: 0, cups: 0 };
    return { stats: { wins: s.wins, losses: s.losses, titles: s.titles, fun: s.fun, cups: s.cups }, badges: badgesOf(p, s) }; });
}
