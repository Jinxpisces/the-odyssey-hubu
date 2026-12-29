-- Fun events: riddle nights and quick contests, separate from tournaments. Additive only.
-- The organiser schedules questions. Each one opens at a set time; the first player with the right answer wins it.
-- Free to enter: nothing here moves diamonds, wallet credit or money. A prize is only a label the organiser writes.
CREATE TABLE IF NOT EXISTS fun_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  type TEXT NOT NULL,                -- Riddle Night, Guess the Hero, Hero Trivia, Emoji Builds, Screenshot Hunt, Mixed
  about TEXT,
  prize TEXT,                        -- label only, e.g. "50 diamonds for each round"
  shown INTEGER NOT NULL DEFAULT 1,  -- 0 = only the organiser sees it
  gap_min INTEGER NOT NULL DEFAULT 10,   -- minutes between questions
  open_min INTEGER NOT NULL DEFAULT 10,  -- minutes each question stays open
  starts_at TEXT,                    -- planned start: question 1 opens then, the rest follow every gap_min
  ends_at TEXT,                      -- last question closes
  created_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fun_events_ends ON fun_events (shown, ends_at);

CREATE TABLE IF NOT EXISTS fun_rounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  n INTEGER NOT NULL,                -- order in the event, from 1
  kind TEXT NOT NULL DEFAULT 'answer',   -- answer (type it in) or shot (post a screenshot, organiser picks)
  prompt TEXT NOT NULL,              -- hidden from players until opens_at
  answers TEXT,                      -- JSON list of accepted answers; hidden until closes_at
  prize TEXT,
  has_image INTEGER NOT NULL DEFAULT 0,
  opens_at TEXT NOT NULL,
  closes_at TEXT NOT NULL,
  winner_id INTEGER,                 -- first right answer (server time), or the organiser's pick for a screenshot
  won_at TEXT,
  solved INTEGER NOT NULL DEFAULT 0, -- how many players got it right
  entries INTEGER NOT NULL DEFAULT 0,    -- screenshots posted
  tries INTEGER NOT NULL DEFAULT 0,      -- answers typed in (right and wrong)
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fun_rounds_event ON fun_rounds (event_id, n);
CREATE INDEX IF NOT EXISTS fun_rounds_winner ON fun_rounds (winner_id);

-- Question picture (small JPEG, made smaller in the organiser's browser). Kept apart so lists stay light.
CREATE TABLE IF NOT EXISTS fun_images (
  round_id INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fun_guesses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  round_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  guess TEXT NOT NULL,
  correct INTEGER NOT NULL DEFAULT 0,
  place INTEGER,                     -- 1 = first to get it right
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fun_guesses_round_player ON fun_guesses (round_id, player_id);
CREATE INDEX IF NOT EXISTS fun_guesses_player ON fun_guesses (player_id);
-- One right answer per player per question, even if they press twice.
CREATE UNIQUE INDEX IF NOT EXISTS fun_guesses_one_right ON fun_guesses (round_id, player_id) WHERE correct = 1;

-- Screenshot hunt: one picture per player per question. The organiser looks in time order and picks the winner.
CREATE TABLE IF NOT EXISTS fun_shots (
  round_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (round_id, player_id)
);
CREATE INDEX IF NOT EXISTS fun_shots_player ON fun_shots (player_id);
