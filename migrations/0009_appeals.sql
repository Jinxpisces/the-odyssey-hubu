-- Appeals: a blocked player can ask the team to look at their block again (code in src/appeal.js).
-- A blocked player can't sign in, so when they try, the Hub gives them a one-hour appeal key instead of a session.
CREATE TABLE IF NOT EXISTS appeal_keys (
  token_hash TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL,
  expires TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS appeals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',   -- open, unblocked, kept
  reply TEXT,                            -- the team's short note, shown to the player on the sign-in page
  created_at TEXT NOT NULL,
  closed_at TEXT,
  closed_by INTEGER
);
CREATE INDEX IF NOT EXISTS appeals_status ON appeals (status, id);
CREATE INDEX IF NOT EXISTS appeals_player ON appeals (player_id, created_at);
