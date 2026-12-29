-- Admins besides the owner. The owner is OWNER_ID in wrangler.toml (their Hub player number = Nexus player number).
-- Only the owner adds or removes admins, from the admin dashboard. Additive only.
CREATE TABLE IF NOT EXISTS hub_admins (
  player_id INTEGER PRIMARY KEY,
  added_by INTEGER,
  added_at TEXT NOT NULL
);
