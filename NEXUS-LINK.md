# Linking The Odyssey Hub with the Nexus store

One player list for both sites, while each keeps running on its own.

- **Nexus keeps the player list.** The Hub keeps its own login, profiles and squads in Supabase.
- **Players choose to link.** On their Hub profile they press *Link my Nexus account*, sign in to Nexus and press *Allow*.
- **What is shared:** the Hub sends Nexus the player's in-game name, squad, role, rank, game ID and tournament entries.
  Nexus sends back only their Nexus player number, a display name and their saved game IDs. Never wallets, orders, payments or emails.
- **If Nexus is down,** the Hub works as usual. Only linking waits.

## Setting it up (test first)
1. Supabase > SQL Editor: run `supabase/odyssey-nexus.sql` once. It only adds columns, one table and row rules.
2. Put this branch on Cloudflare as the copy `odyssey-hub-test` (settings in `wrangler.toml`):
   Cloudflare dashboard > Workers & Pages > Create > Import a repository > the-odyssey-hubu, branch `claude/nexus-link`.
   It goes online at https://odyssey-hub-test.nexusstore.workers.dev, and updates itself on every change to the branch.
3. The Nexus test site already accepts that address (`HUB_ORIGINS` in its `wrangler.test.toml`).
4. `nexus.js` points at the Nexus **test** site. Change `NEXUS_URL` to the live shop only when going live.

Files: `nexus.js` (the link), `nexus-callback.html` (where Nexus sends players back), `members.html` (game ID, link and unlink),
`tournaments.html` (the registration form now saves).
