-- Unity Nexus Hub's own database (the site was called The Odyssey Hub before). Players are Nexus players: id = their Nexus player number.
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY,            -- Nexus player number
  name TEXT NOT NULL,                -- display name from Nexus
  ign TEXT,
  squad_id INTEGER,
  main_role TEXT,
  mlbb_rank TEXT,
  main_heroes TEXT,
  game_uid TEXT,
  game_zid TEXT,
  nexus_key TEXT,                    -- the key Nexus gave for this player (to send their profile to Nexus)
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS players_squad ON players (squad_id);

CREATE TABLE IF NOT EXISTS squads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  squad_tag TEXT NOT NULL UNIQUE,
  squad_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_player ON sessions (player_id);

CREATE TABLE IF NOT EXISTS tournament_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tournament TEXT NOT NULL,
  captain_id INTEGER NOT NULL,
  squad_tag TEXT NOT NULL,
  squad_name TEXT NOT NULL,
  captain_ign TEXT NOT NULL,
  players TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (tournament, squad_tag)
);
CREATE INDEX IF NOT EXISTS entries_captain ON tournament_entries (captain_id);
