// Player stats and badges for player cards. Worked out from 1v1 results, fun events and sign-up order:
// there is no table of their own, so nothing can get out of step.
// - 1v1 wins and losses count real matches only: free passes (byes) and practice players don't count.
// - One small copy per server for 30 seconds, so the members list stays cheap to read.

// A badge: key, name, icon (from the Hub's icon set) and what earns it. Order here is the order on the card.
export const BADGES = [
  { key: "admin", name: "Admin", icon: "shield", about: "Hub admin: runs tournaments and helps players", staff: true },
  { key: "champion", name: "Champion", icon: "crown", about: "Won a 1v1 tournament" },
  { key: "finalist", name: "Finalist", icon: "target", about: "Played in a 1v1 final" },
  { key: "tenwins", name: "10 wins", icon: "up", about: "Won 10 1v1 matches" },
  { key: "firstwin", name: "First win", icon: "sword", about: "Won a 1v1 match" },
  { key: "quickmind", name: "Quick mind", icon: "brain", about: "First right answer at a fun event" },
  { key: "regular", name: "Regular", icon: "calendar", about: "Signed up for 5 1v1 tournaments" },
  { key: "pathfinder", name: "Pathfinder", icon: "spark", about: "First to the hidden vault on a day" },
  { key: "seeker", name: "Seeker", icon: "compass", about: "Found the day's hidden stars and opened the vault" },
  { key: "founder", name: "Founding member", icon: "star", about: "Joined the Hub before February 1, 2027" },
];
const FOUNDING_UNTIL = "2027-01-31T23:00:00.000Z";   // midnight starting Feb 1, Lagos time: anyone whose Hub account (first Nexus sign-in) is older gets Founding member
const TTL = 30e3;
let copy = null;

async function load(env) {
  if (copy && Date.now() - copy.at < TTL) return copy.map;
  const real = "status='done' AND decided_by<>'bye' AND p1_id>0 AND p2_id>0";
  // Records from a profile that was deleted stay in the history but count for nobody (the same Nexus account may sign up again).
  const [w, l, t, f, fun, cups, first, eggs, firsts, adm] = await env.DB.batch([
    env.DB.prepare(`SELECT winner_id AS id, COUNT(*) AS n FROM cup_matches WHERE ${real} AND NOT EXISTS (SELECT 1 FROM cup_players g WHERE g.cup_id=cup_matches.cup_id AND g.player_id=cup_matches.winner_id AND g.left_at IS NOT NULL) GROUP BY winner_id`),
    env.DB.prepare(`SELECT CASE WHEN winner_id=p1_id THEN p2_id ELSE p1_id END AS id, COUNT(*) AS n FROM cup_matches WHERE ${real} AND NOT EXISTS (SELECT 1 FROM cup_players g WHERE g.cup_id=cup_matches.cup_id AND g.player_id=(CASE WHEN cup_matches.winner_id=cup_matches.p1_id THEN cup_matches.p2_id ELSE cup_matches.p1_id END) AND g.left_at IS NOT NULL) GROUP BY 1`),
    env.DB.prepare("SELECT winner_id AS id, COUNT(*) AS n FROM cups WHERE status='done' AND winner_id>0 AND NOT EXISTS (SELECT 1 FROM cup_players g WHERE g.cup_id=cups.id AND g.player_id=cups.winner_id AND g.left_at IS NOT NULL) GROUP BY winner_id"),
    env.DB.prepare(`SELECT id, COUNT(*) AS n FROM (SELECT m.p1_id AS id, m.cup_id AS cid FROM cup_matches m JOIN cups c ON c.id=m.cup_id WHERE m.round=c.rounds AND m.p1_id>0 AND m.p2_id>0
      UNION ALL SELECT m.p2_id, m.cup_id FROM cup_matches m JOIN cups c ON c.id=m.cup_id WHERE m.round=c.rounds AND m.p1_id>0 AND m.p2_id>0) f0 WHERE NOT EXISTS (SELECT 1 FROM cup_players g WHERE g.cup_id=f0.cid AND g.player_id=f0.id AND g.left_at IS NOT NULL) GROUP BY id`),
    env.DB.prepare("SELECT winner_id AS id, COUNT(*) AS n FROM fun_rounds WHERE winner_id IS NOT NULL AND winner_left IS NULL GROUP BY winner_id"),
    env.DB.prepare("SELECT player_id AS id, COUNT(*) AS n FROM cup_players WHERE player_id>0 AND left_at IS NULL GROUP BY player_id"),
    env.DB.prepare("SELECT id FROM players WHERE created_at < ?").bind(FOUNDING_UNTIL),
    env.DB.prepare("SELECT player_id AS id, COUNT(*) AS n FROM egg_days WHERE kind='vault' AND left_at IS NULL GROUP BY player_id"),
    env.DB.prepare("SELECT e.player_id AS id, COUNT(*) AS n FROM egg_days e WHERE e.kind='vault' AND e.left_at IS NULL AND e.at = (SELECT MIN(x.at) FROM egg_days x WHERE x.kind='vault' AND x.day=e.day) GROUP BY e.player_id"),
    env.DB.prepare("SELECT player_id AS id FROM hub_admins"),
  ]);
  const map = new Map(), get = id => { if (!map.has(id)) map.set(id, { wins: 0, losses: 0, titles: 0, finals: 0, fun: 0, cups: 0 }); return map.get(id); };
  for (const [rows, k] of [[w, "wins"], [l, "losses"], [t, "titles"], [f, "finals"], [fun, "fun"], [cups, "cups"]]) for (const x of rows.results) get(x.id)[k] = x.n;
  map.founders = new Set(first.results.map(x => x.id));
  map.seekers = new Set(eggs.results.map(x => x.id));
  map.pathfinders = new Map(firsts.results.map(x => [x.id, x.n]));
  // Admin badge: admins the owner added. The owner's own card gets no staff badge (their choice, Jan 2).
  const owner = Number(env.OWNER_ID || String(env.ADMIN_IDS || "").split(",")[0]) || null;
  map.admins = new Set(adm.results.map(x => x.id).filter(id => id !== owner));
  copy = { at: Date.now(), map };
  return map;
}
export const forgetStats = () => { copy = null; };

function badgesOf(p, s, founders, seekers, pathfinders, admins) {
  const has = {
    admin: admins.has(p.id) && !p.blocked_at,
    champion: s.titles > 0, finalist: s.finals > 0 && s.titles === 0, tenwins: s.wins >= 10, firstwin: s.wins >= 1 && s.wins < 10,
    quickmind: s.fun > 0, regular: s.cups >= 5, founder: founders.has(p.id), seeker: seekers.has(p.id), pathfinder: pathfinders.has(p.id),
  };
  return BADGES.filter(b => has[b.key]).map(b => ({ key: b.key, staff: !!b.staff, name: b.key === "champion" && s.titles > 1 ? `Champion ×${s.titles}` : b.key === "pathfinder" && pathfinders.get(p.id) > 1 ? `Pathfinder ×${pathfinders.get(p.id)}` : b.name, icon: b.icon, about: b.about }));
}

// Add { stats, badges } to each player row (rows need id).
export async function withStats(env, rows) {
  const map = await load(env);
  return rows.map(p => { const s = map.get(p.id) || { wins: 0, losses: 0, titles: 0, finals: 0, fun: 0, cups: 0 };
    return { stats: { wins: s.wins, losses: s.losses, titles: s.titles, fun: s.fun, cups: s.cups }, badges: badgesOf(p, s, map.founders, map.seekers, map.pathfinders, map.admins) }; });
}
