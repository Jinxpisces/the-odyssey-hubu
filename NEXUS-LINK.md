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
- Online through Cloudflare's GitHub connection (this repository only), production branch `claude/nexus-link`.
  It runs at https://odyssey-hub-test.nexusstore.workers.dev and updates itself on every change to the branch.
- It signs in with the Nexus **test** site (`NEXUS_URL` in `wrangler.toml`). Change it to the live shop only when going live.

Code: `src/worker.js` (sign-in, profiles, tournaments, talking to Nexus), `public/` (the pages).
Profile pictures aren't supported yet.

## Look and name
- Shared look: `public/assets/hub.css` (colours, fonts, layout) and `public/assets/hub.js` (top bar, phone menu, footer, icons).
- **To rename the Hub**, edit the three lines in `public/assets/brand.js`. Every page, the menu and the browser tab follow it.
  The tournament name "Odyssey Championship I" is stored with entries, so it is left as it is (`src/worker.js` and `tournaments.html`).
- The font (Inter, free SIL Open Font License) is served from `public/fonts`.
- After changing hub.css, hub.js or brand.js, bump the `?v=` number in every page's links so phones load the new file.

## Admin dashboard
- Page: `/admin` (`public/admin.html`, code in `src/admin.js`). It opens only for the owner and the admins; everyone else gets
  "page not found", and every admin action checks again on the server.
- **Owner:** `OWNER_ID` in `wrangler.toml` (their Hub player number = Nexus player number). Only the owner adds or removes admins
  (Players > open a player > Make admin), blocks an admin, reads and closes reports about admins, and settles matches admins play in.
  Nobody can block the owner. Admins are kept in the `hub_admins` table (`migrations/0006_admins.sql`).
- **Today:** disputed 1v1 matches (screenshots, chat, pick the winner), matches past their play-by time, open player reports, new sign-ups.
- **Tournaments:** start a 1v1 cup, close sign-ups, draw the bracket, delete.
- **Players:** search, reports, block and unblock. Blocked players are signed out, can't sign in to the Hub, leave cups still taking
  sign-ups and drop off the members list and ladder. Their Nexus store account isn't touched.
- **Numbers:** players, squads, events and matches this week. Purchases stay in Nexus admin (the page links there, Wallets tab).
- Players report their 1v1 opponent from the match card. Only admins see reports.
- Database change: `migrations/0004_admin.sql`.
- **Suggestion box:** `/suggest.html` (code in `src/suggest.js`, table in `migrations/0007_suggestions.sql`). Signed-in players send
  up to 3 ideas a day (new feature, improve something, something else) and see the status of their own. Admins sort them on the
  dashboard's Ideas tab (planned, done, not planned) and can leave a short note the player sees.
