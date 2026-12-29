-- Admin dashboard: player reports and blocking. Additive only.
-- Blocked players can't sign in, drop out of the members list and the ladder, and leave cups that still take sign-ups.
ALTER TABLE players ADD COLUMN blocked_at TEXT;
ALTER TABLE players ADD COLUMN blocked_reason TEXT;
ALTER TABLE players ADD COLUMN blocked_by INTEGER;
-- Newest sign-ups (all players, with or without a card) for the dashboard.
CREATE INDEX IF NOT EXISTS players_created ON players (created_at);

-- A player reports their 1v1 opponent (from the match). Admins read and close reports.
CREATE TABLE IF NOT EXISTS player_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,        -- who was reported
  by_id INTEGER NOT NULL,            -- who reported
  match_id INTEGER,                  -- the 1v1 match it came from
  reason TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'open',   -- open, closed
  created_at TEXT NOT NULL,
  closed_at TEXT,
  closed_by INTEGER
);
CREATE INDEX IF NOT EXISTS player_reports_open ON player_reports (status, created_at);
CREATE INDEX IF NOT EXISTS player_reports_player ON player_reports (player_id, status);
CREATE INDEX IF NOT EXISTS player_reports_by ON player_reports (by_id, created_at);
