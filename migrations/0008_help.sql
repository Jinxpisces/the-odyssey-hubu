-- Help bot: the chat helper on every page (code in src/help.js, built-in guide in src/help-guide.js).
-- help_guide: the admins' edited copy of the guide. While it's empty, the built-in guide is used.
CREATE TABLE IF NOT EXISTS help_guide (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sort INTEGER NOT NULL,
  q TEXT NOT NULL,
  a TEXT NOT NULL,
  tags TEXT,
  page TEXT,
  quick INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  updated_by INTEGER
);
-- Questions the helper couldn't answer, so the team can add them to the guide. No player is stored with them.
CREATE TABLE IF NOT EXISTS help_misses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  created_at TEXT NOT NULL
);
-- AI answers used per day (UTC, like Cloudflare's free allowance), for the daily cap.
CREATE TABLE IF NOT EXISTS help_usage (
  day TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);
-- One row per AI answer, for each person's limit. who = "p:<player number>" or a one-way code of the network address.
CREATE TABLE IF NOT EXISTS help_log (
  who TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS help_log_who ON help_log (who, at);
CREATE INDEX IF NOT EXISTS help_log_at ON help_log (at);
