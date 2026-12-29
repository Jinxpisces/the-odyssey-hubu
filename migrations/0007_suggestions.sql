-- Suggestion box: players send ideas for new features or things to improve. Admins sort them on the dashboard.
CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                    -- feature, improve, other
  title TEXT NOT NULL,
  body TEXT,
  status TEXT NOT NULL DEFAULT 'new',    -- new, planned, done, declined
  reply TEXT,                            -- an admin's short note, shown to the player who sent it
  created_at TEXT NOT NULL,
  updated_at TEXT,
  updated_by INTEGER
);
CREATE INDEX IF NOT EXISTS suggestions_status ON suggestions (status, id);
CREATE INDEX IF NOT EXISTS suggestions_player ON suggestions (player_id, created_at);
