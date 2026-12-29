-- Indexes so the busiest reads stop going through whole tables (Cloudflare's free plan counts every row read,
-- 5 million a day, shared with the Nexus shop on the same account). Additive only: safe to run again.
CREATE INDEX IF NOT EXISTS players_newest ON players (created_at) WHERE ign IS NOT NULL;  -- members list, newest first
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires);                         -- clearing old sign-ins
