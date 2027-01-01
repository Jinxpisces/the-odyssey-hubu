-- Easter eggs (public/assets/eggs.js): hidden things a signed-in player has found.
-- egg is one of: logo, star1, star2, star3, vault. Finding all three stars gives the Seeker badge (src/stats.js).
CREATE TABLE IF NOT EXISTS eggs (
  player_id INTEGER NOT NULL,
  egg TEXT NOT NULL,
  found_at TEXT NOT NULL,
  PRIMARY KEY (player_id, egg)
);
