-- 1v1 tournaments ("cups"). Players sign up until the closing time, the organiser draws the bracket,
-- and winners move on by themselves when both players agree on the result.
CREATE TABLE IF NOT EXISTS cups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  rules TEXT,
  closes_at TEXT NOT NULL,           -- sign-ups stop at this time
  round_hours INTEGER NOT NULL DEFAULT 24,  -- time each match has once both players are known
  seeding TEXT NOT NULL DEFAULT 'random',   -- 'random' or 'rank'
  max_players INTEGER NOT NULL DEFAULT 64,
  status TEXT NOT NULL DEFAULT 'open',      -- open, drawn, done
  rounds INTEGER,
  winner_id INTEGER,
  created_at TEXT NOT NULL,
  drawn_at TEXT,
  done_at TEXT
);

CREATE TABLE IF NOT EXISTS cup_players (
  cup_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,        -- Hub player (Nexus number); below zero = practice player on the test copy
  label TEXT,                        -- name of a practice player
  seed INTEGER,
  created_at TEXT NOT NULL,
  PRIMARY KEY (cup_id, player_id)
);
CREATE INDEX IF NOT EXISTS cup_players_player ON cup_players (player_id);

CREATE TABLE IF NOT EXISTS cup_matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cup_id INTEGER NOT NULL,
  round INTEGER NOT NULL,            -- 1 = first round
  slot INTEGER NOT NULL,             -- position in the round, from 0
  p1_id INTEGER,
  p2_id INTEGER,
  winner_id INTEGER,
  status TEXT NOT NULL DEFAULT 'waiting',   -- waiting (players not known yet), ready, disputed, done
  p1_report INTEGER,                 -- who player 1 says won
  p2_report INTEGER,                 -- who player 2 says won
  room_code TEXT,                    -- MLBB custom room ID, shared by the players
  play_by TEXT,
  done_at TEXT,
  decided_by TEXT,                   -- players, organiser or bye
  UNIQUE (cup_id, round, slot)
);
CREATE INDEX IF NOT EXISTS cup_matches_p1 ON cup_matches (p1_id, status);
CREATE INDEX IF NOT EXISTS cup_matches_p2 ON cup_matches (p2_id, status);
CREATE INDEX IF NOT EXISTS cup_matches_status ON cup_matches (status);

-- Chat between the two players of one match (the organiser can read it for a dispute).
CREATE TABLE IF NOT EXISTS cup_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cup_messages_match ON cup_messages (match_id, id);

-- End-screen screenshot for a disputed match, one per player (small JPEG, made smaller in the browser).
CREATE TABLE IF NOT EXISTS cup_shots (
  match_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (match_id, player_id)
);
