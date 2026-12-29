# The Odyssey Hub on Cloudflare, signing in with Nexus

One player list for the Hub and the Nexus store, while each site runs on its own.

- **Sign-in:** players sign in with their Nexus store account. The first time, Nexus asks them to press *Allow*. No Hub passwords.
- **The Hub's own data:** profiles, squads and tournament entries live in the Hub's own Cloudflare database (`migrations/`).
- **What is shared:** the Hub tells Nexus each player's in-game name, squad, role, rank, game ID and tournament entries.
  Nexus gives the Hub only the player's Nexus number, a display name and saved game IDs. Never wallets, orders, payments or emails.
- **If Nexus is down:** pages and signed-in players keep working. Only new sign-ins wait.
- **Delete my Hub profile** (on the Members page) removes it here and Nexus's copy too. Their Nexus store account stays.

## Test copy
- Site: `odyssey-hub-test` (settings in `wrangler.toml`), database `odyssey-hub-test` (already set up).
- Put it online once: Cloudflare dashboard > Workers & Pages > Create > Import a repository > the-odyssey-hubu, branch `claude/nexus-link`.
  It goes to https://odyssey-hub-test.nexusstore.workers.dev and updates itself on every change to the branch.
- It signs in with the Nexus **test** site (`NEXUS_URL` in `wrangler.toml`). Change it to the live shop only when going live.

Code: `src/worker.js` (sign-in, profiles, tournaments, talking to Nexus), `public/` (the pages).
Profile pictures aren't supported yet.
