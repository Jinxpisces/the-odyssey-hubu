-- ign_ok = 1: the player was warned that their IGN looks like a game ID and chose to keep it, so it shows to everyone.
-- Until then an IGN like that shows as "New player" to other players.
ALTER TABLE players ADD COLUMN ign_ok INTEGER;
