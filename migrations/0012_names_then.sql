-- Name at the time: each record keeps the IGN the player had when it happened, so past results read as they were.
-- left_at / winner_left: the player deleted their Hub profile. Their results stay in the history under that name,
-- with no link to any card, and they no longer count toward anyone's badges or points.
ALTER TABLE cup_players ADD COLUMN ign_then TEXT;
ALTER TABLE cup_players ADD COLUMN left_at TEXT;
ALTER TABLE egg_days ADD COLUMN ign_then TEXT;
ALTER TABLE egg_days ADD COLUMN left_at TEXT;
ALTER TABLE fun_rounds ADD COLUMN winner_ign TEXT;
ALTER TABLE fun_rounds ADD COLUMN winner_left INTEGER;
-- Records from before this change get each player's name as it is now (older names were never saved).
UPDATE cup_players SET ign_then = (SELECT COALESCE(p.ign, p.name) FROM players p WHERE p.id = cup_players.player_id) WHERE ign_then IS NULL AND label IS NULL;
UPDATE egg_days SET ign_then = (SELECT COALESCE(p.ign, p.name) FROM players p WHERE p.id = egg_days.player_id) WHERE ign_then IS NULL;
UPDATE fun_rounds SET winner_ign = (SELECT COALESCE(p.ign, p.name) FROM players p WHERE p.id = fun_rounds.winner_id) WHERE winner_ign IS NULL AND winner_id > 0;
