# Unity Nexus Hub on Cloudflare, signing in with Nexus

The site was called The Odyssey Hub before. The test database keeps its old technical name (`odyssey-hub-test`), which visitors never see.

One player list for the Hub and the Nexus store, while each site runs on its own.

- **Sign-in:** players sign in with their Nexus store account. The first time, Nexus asks them to press *Allow*. No Hub passwords.
- **The Hub's own data:** profiles, squads and tournament entries live in the Hub's own Cloudflare database (`migrations/`).
- **What is shared:** the Hub tells Nexus each player's in-game name, squad, role, rank, game ID and tournament entries.
  Nexus gives the Hub only the player's Nexus number, a display name and saved game IDs. Never wallets, orders, payments or emails.
- **If Nexus is down:** pages and signed-in players keep working. Only new sign-ins wait.
- **Delete my Hub profile** (on the Members page) removes it here and Nexus's copy too. Their Nexus store account stays.

## Test copy
- Site: `unity-nexus-hub-test` (settings in `wrangler.toml`), database `odyssey-hub-test` (already set up, keeps its old name).
- Online through Cloudflare's GitHub connection (this repository only), production branch `claude/nexus-link`.
  It runs at https://unity-nexus-hub-test.nexusstore.workers.dev and updates itself on every change to the branch.
- It signs in with the Nexus **test** site (`NEXUS_URL` in `wrangler.toml`). Change it to the live shop only when going live.

Code: `src/worker.js` (sign-in, profiles, tournaments, talking to Nexus), `public/` (the pages).
Profile pictures aren't supported yet.

## Look and name
- Shared look: `public/assets/hub.css` (colours, fonts, layout) and `public/assets/hub.js` (top bar, phone menu, footer, icons).
- **To rename the Hub**, edit the three lines in `public/assets/brand.js`. Every page, the menu and the browser tab follow it.
  The squad tournament is now "Unity Championship I" (`src/worker.js`, `tournaments.html`, `src/help-guide.js`). It is stored with entries, so change it there together.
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

## Help bot
- A round chat button at the bottom right of every page (not the admin page): `public/assets/help.js` and `help.css`, added by `hub.js`.
  Server code: `src/help.js`. Database: `migrations/0008_help.sql`.
- **It answers only from the guide**: the built-in list in `src/help-guide.js` (about 50 player questions), or the copy admins edit on
  the dashboard's **Helper** tab, which replaces it (Go back to the built-in guide undoes that).
- Tap-to-ask buttons and "these might help" buttons are answered straight from the guide, no AI. A question typed almost exactly like a
  guide question is too. Other typed questions: the Hub picks the 5 guide entries that fit best and asks a free open AI model in this
  Cloudflare account (Workers AI, `[ai]` in `wrangler.toml`, model in `src/help.js`) to answer from those only, or to say it doesn't know.
- It can't do anything for a player and never handles wallets, orders or payments (those questions point to the Nexus store's help).
- **What it can't answer:** the player can tap Send to the team. That lands in the suggestion box as a "Question for the team"
  (dashboard, Ideas tab). Mark it Done and write the answer as the note: the player sees it on the suggestion box page.
  The question is also kept, without any name, on the Helper tab, so admins can add it to the guide.
- **Limits** (inside Cloudflare's free 10,000 daily AI units, shared by the whole account): each person 10 typed questions per 10 minutes
  and 30 a day; the whole Hub `HELP_DAILY_CAP` a day (300, about 3,000 units). Then it says it has answered all it can for today.

## Appeals from blocked players
- A blocked player who tries to sign in gets no session, but a one-hour appeal key (`src/appeal.js`, `migrations/0009_appeals.sql`).
  The sign-in page then lets them send one appeal at a time (3 in 30 days) and shows the team's reply when they come back.
  The key opens nothing else.
- Admins answer on the dashboard's Today tab (Appeals): Unblock, or Keep the block with a short note for the player.

## Squad Championship I: registration closed
- There's no date yet, so registration is closed (`REG_OPEN` in `src/worker.js` is empty and the form on `tournaments.html` is hidden).
  The home page features the 1v1 tournaments instead. To open it: add the name to `REG_OPEN`, remove `hidden` from the form, and
  update the home page card, the News post and the help bot's championship answers.

## Live site (branch `live`)
- Site: `unity-nexus-hub` at https://unity-nexus-hub.nexusstore.workers.dev, built by Cloudflare from branch `live` (Cloudflare site created Dec 31, production branch set to `live`).
- Database: `unity-nexus-hub` (set up Dec 31 with every file in `migrations/`, in order).
- Settings in this branch's `wrangler.toml`: live Nexus shop address, owner = live Nexus player 2, no practice players.
- To ship a change from the test copy: merge `claude/nexus-link` into `live`, keeping this branch's `wrangler.toml`.
- New database changes go to the test database first, then to `unity-nexus-hub`.
