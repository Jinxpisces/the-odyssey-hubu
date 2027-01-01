-- Daily easter egg hunt (src/eggs.js). Replaces the one-time hunt's eggs table, which is no longer used.
-- egg_days: what a signed-in player found on one day (Lagos time). kind is 'star:<page>' or 'vault'.
-- The order of 'vault' rows in a day gives that day's finders; the first is the day's first finder.
CREATE TABLE IF NOT EXISTS egg_days (
  day TEXT NOT NULL,
  player_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (day, player_id, kind)
);
CREATE INDEX IF NOT EXISTS egg_days_vault ON egg_days (kind, day, at);
-- A random secret made on first use. With the date it picks each day's stars and word, so the site's public code
-- can't be used to work them out.
CREATE TABLE IF NOT EXISTS egg_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
DROP TABLE IF EXISTS eggs;
