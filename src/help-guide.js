// The help bot's built-in guide: the questions players are likely to ask, with answers taken from what the Hub really does.
// The bot answers only from these entries (or from the copy admins edit on the dashboard's Helper tab, which replaces this list).
// - q: the question as a player might ask it. a: the answer, short and plain.
// - tags: extra words players might use for the same thing (helps the bot find the right entry).
// - page: the Hub page the answer points to (shown as a button under the answer).
// - quick: shown as a tap-to-ask button when the chat opens (answered straight from here, no AI used).
// Write "the Hub", not its full name, so a rename needs no change here.

export const HELP_PAGES = {
  "/index.html": "Home",
  "/login.html": "Sign in",
  "/members.html": "Members",
  "/tournaments.html": "Tournaments",
  "/1v1.html": "1v1 tournaments",
  "/events.html": "Fun events",
  "/rankings.html": "Rankings",
  "/training.html": "Training",
  "/announcements.html": "News",
  "/suggest.html": "Suggestion box",
};

export const GUIDE = [
  // ---- Getting started and signing in ----
  { q: "What is the Hub?", a: "The Hub is a community site for Mobile Legends players. You make a player card, rep your squad, join squad and 1v1 tournaments, play fun events and climb the rankings.", tags: "about site what community mlbb", page: "/index.html" },
  { q: "How do I sign in?", a: "Tap Sign in, then Sign in with Nexus. You use your Nexus store account, so there's no separate Hub password. The first time, Nexus asks you to press Allow.", tags: "login log in sign up register account join start", page: "/login.html", quick: 1 },
  { q: "I don't have a Nexus account. What do I do?", a: "Create one for free on the Nexus store, then come back to the Hub and tap Sign in with Nexus.", tags: "no account new create signup register nexus", page: "/login.html" },
  { q: "Can the Hub see my wallet or orders?", a: "No. The Hub never sees your Nexus wallet, orders, payments or email. Nexus only tells the Hub your player number, your display name and any game IDs you saved there.", tags: "safe privacy secure data wallet money see email", page: "/login.html" },
  { q: "Sign-in isn't working. What should I do?", a: "Start again from the Sign in page. A sign-in only waits 10 minutes, so if you took longer, try once more. If the Nexus store is down, new sign-ins wait until it's back, but anyone already signed in can keep using the Hub. If it still fails, send your question to the team.", tags: "login error failed expired problem cant cannot stuck", page: "/login.html" },
  { q: "How long do I stay signed in, and how do I log out?", a: "You stay signed in for 30 days on that phone or computer. To sign out, open My profile on the Members page and tap Log out.", tags: "logout log out sign out session", page: "/members.html" },
  { q: "It says my account is blocked. Why?", a: "The Hub's team can block accounts that break the community's rules. A block only affects the Hub: your Nexus store account isn't touched. If you think it's a mistake, you can send the team an appeal.", tags: "banned blocked ban suspended removed", page: "/login.html" },
  { q: "How do I appeal a block?", a: "Tap Sign in with Nexus as usual. When the Hub says your account is blocked, the sign-in page shows a box to send the team an appeal. Sign in again later to see their reply there.", tags: "appeal unban unblock blocked banned mistake review", page: "/login.html" },
  { q: "Is the Hub free?", a: "Yes. The Hub is free to use, and fun events are free to enter.", tags: "cost price pay money free charge fee", page: "/index.html" },
  { q: "Is there an app?", a: "The Hub is a website. It works in your phone's browser, with the menu at the bottom of the screen.", tags: "app download android iphone install phone", page: "/index.html" },

  // ---- Player card and squad ----
  { q: "How do I make my player card?", a: "Sign in, open Members and tap Create your player card. Fill in your IGN, main role, Squad Tag, Squad Name and MLBB rank, then tap Save player card.", tags: "profile card create make setup ign", page: "/members.html", quick: 1 },
  { q: "What do I need to fill in on my card?", a: "IGN, main role, Squad Tag, Squad Name and MLBB rank are needed. Main heroes and your game ID are optional.", tags: "required fields form needed", page: "/members.html" },
  { q: "How do I join my squad on the Hub?", a: "On your player card, type the same Squad Tag and exactly the same Squad Name your squad uses. Each tag belongs to one squad name, so if the Hub says the tag belongs to a different name, check the spelling with your squad.", tags: "squad team clan tag join teammates", page: "/members.html" },
  { q: "How do I create a new squad?", a: "Type a new Squad Tag and Squad Name on your player card and save it. The squad is made when you save. A tag can have letters and numbers only, up to 8.", tags: "new squad team create tag", page: "/members.html" },
  { q: "How do I change my role, rank or heroes?", a: "Open Members, tap Edit on your card, change what you need and tap Save player card.", tags: "edit update change role rank heroes ign", page: "/members.html" },
  { q: "How do I add my main heroes?", a: "In the Main heroes box on your card, type your heroes separated by commas. Up to 4 show on your card.", tags: "heroes hero main", page: "/members.html" },
  { q: "Why does the card ask for my MLBB User ID and Zone ID?", a: "They're optional. Fill in both (numbers only) or leave both empty. Other players never see your game ID. It's also saved to your Nexus account.", tags: "game id user id zone id uid server", page: "/members.html" },
  { q: "My rank isn't in the list.", a: "The rank on your card is a courtesy: the Hub can't check your in-game rank, so pick the one closest to yours. It colours your card, and some 1v1 cups use it to draw the bracket.", tags: "rank epic grandmaster warrior elite master missing courtesy check verify", page: "/members.html" },
  { q: "Can I add a profile picture?", a: "Not yet. Player cards don't have profile pictures for now. The card's colour follows your rank.", tags: "photo picture avatar image pfp", page: "/members.html" },
  { q: "How do I delete my Hub profile?", a: "Open Members and tap Delete my Hub profile. It removes your card and your Hub activity, and the copy the Nexus store keeps of it. Your Nexus store account itself stays.", tags: "delete remove account profile close", page: "/members.html" },
  { q: "How do I find another player?", a: "Use the search on the Members page, or the search button at the top of any page (you can also press /). You can search by IGN, squad tag or squad name.", tags: "find search player friend lookup", page: "/members.html" },
  { q: "What does the Share button on my card do?", a: "It shares a link to the Members page, or copies it if your phone can't share.", tags: "share link card", page: "/members.html" },

  // ---- Squad tournament ----
  { q: "How do I register my squad for the championship?", a: "Squad registration for Odyssey Championship I is closed for now, because there's no date yet. When it opens, the squad captain registers on the Tournaments page. 1v1 tournaments are on now.", tags: "squad tournament championship register entry odyssey championship 5v5 closed open", page: "/1v1.html" },
  { q: "How does the squad championship work?", a: "It's a knockout for up to 16 squads, and matches are best of 3.", tags: "format rules bo3 best of 3 knockout championship", page: "/tournaments.html" },
  { q: "When does the squad championship start?", a: "There's no date yet, so registration is closed for now. It will open once a date is set. 1v1 tournaments are on now.", tags: "date time schedule start when championship", page: "/tournaments.html" },
  { q: "It says my squad is already registered.", a: "Each squad can register once for a tournament, so your squad is already in. If something in the entry needs changing, send your question to the team.", tags: "already registered duplicate entry change", page: "/tournaments.html" },

  // ---- 1v1 tournaments ----
  { q: "What tournament is on right now?", a: "1v1 tournaments are on now. Open Tournaments, then 1v1 tournaments, to sign up for a cup. Squad Championship I has no date yet, so its registration is closed.", tags: "now current open running happening tournament event", page: "/1v1.html" },
  { q: "How do I join a 1v1 tournament?", a: "Open Tournaments, then 1v1 tournaments, and tap Sign up on a cup before its closing time. You need a player card first.", tags: "1v1 solo cup join sign up enter duel", page: "/1v1.html", quick: 1 },
  { q: "How do I leave a 1v1 cup?", a: "On the 1v1 tournaments page, tap Leave this cup. You can leave until sign-ups close.", tags: "leave quit withdraw cancel cup", page: "/1v1.html" },
  { q: "Why can't I sign up for a cup?", a: "Sign-ups end at the cup's closing time, and each cup has a most-players limit. If it says closed or full, wait for the next cup. If it asks for your player card, make that first on Members.", tags: "full closed cant sign up cup", page: "/1v1.html" },
  { q: "How is the 1v1 bracket drawn?", a: "After sign-ups close, the organiser draws the bracket, either at random or by MLBB rank. When the numbers don't fit, some players get a free pass to the next round.", tags: "draw bracket seed bye free pass random", page: "/1v1.html" },
  { q: "Where do I see my 1v1 opponent?", a: "Once the bracket is drawn, your match shows on the 1v1 tournaments page under Your match, with your opponent's name. It also shows under your card on Members.", tags: "opponent match next who play", page: "/1v1.html", quick: 1 },
  { q: "How do we play our 1v1 match?", a: "Use the chat on your match card to agree a time. One of you makes an MLBB custom room and shares its room ID in the Room ID box, then you play.", tags: "room id custom room play match arrange", page: "/1v1.html" },
  { q: "What happens when the play-by time runs out?", a: "Each match has a play-by time. If it runs out before you finish, the organiser settles the match.", tags: "late deadline time ran out no show play by", page: "/1v1.html" },
  { q: "How do I report my 1v1 result?", a: "After you play, tap I won or I lost on your match card. When you both agree, or one of you says they lost, the bracket moves on.", tags: "result report score won lost win", page: "/1v1.html", quick: 1 },
  { q: "My opponent and I don't agree on who won.", a: "Then the match shows as disputed. Each of you adds a screenshot of the end screen, and the organiser decides.", tags: "dispute disagree wrong result lie cheat screenshot", page: "/1v1.html" },
  { q: "I tapped the wrong result. Can I change it?", a: "While you're waiting for your opponent, your card shows Actually, I won or Actually, I lost to change it. Saying I lost finishes the match straight away, so if you tapped that by mistake, send your question to the team.", tags: "mistake wrong button change result undo", page: "/1v1.html" },
  { q: "Who can see my 1v1 match chat?", a: "Only you and your opponent. The organiser can read it if you disagree on the result. You can send up to 8 messages a minute.", tags: "chat message private who sees", page: "/1v1.html" },
  { q: "How do I report a player?", a: "On your match card, tap Report, pick a reason (like cheating, rude chat or didn't show up) and send it. Only the Hub's team sees reports, and the player isn't told who sent it.", tags: "report cheater toxic abuse rude complain", page: "/1v1.html" },
  { q: "How does the 1v1 ladder work?", a: "The 1v1 ladder on the Rankings page counts real results from 1v1 tournaments. Free passes and practice matches don't count.", tags: "ladder ranking leaderboard points 1v1", page: "/rankings.html" },
  { q: "Are the squad standings on Rankings real?", a: "Not yet. The squad standings show example numbers until squad tournament results are recorded. The 1v1 ladder above them is real.", tags: "squad standings points example rankings", page: "/rankings.html" },

  // ---- Fun events ----
  { q: "What are fun events?", a: "Riddle nights, Guess the Hero, Hero Trivia, Emoji Builds and Screenshot Hunts. Each question opens at a set time and the first right answer wins. They're free to enter.", tags: "fun event riddle quiz trivia guess hero emoji", page: "/events.html", quick: 1 },
  { q: "How do I answer in a fun event?", a: "Sign in and make your player card, then open Fun events while a question is open, type your answer and tap Send. Capitals and spaces don't matter, and one small typo in a long answer is fine.", tags: "answer play guess how event", page: "/events.html" },
  { q: "How does the Hub know who answered first?", a: "The Hub's own clock decides, so your phone's clock doesn't matter.", tags: "first fastest fair clock time", page: "/events.html" },
  { q: "My answer was wrong. Can I try again?", a: "Yes, you can keep trying until the question closes, up to 8 tries a minute and 60 per question. If someone already won, you can still answer for fun and get your place.", tags: "wrong try again tries attempts", page: "/events.html" },
  { q: "How does a Screenshot Hunt work?", a: "Post one screenshot that fits the question. The organiser looks at them in the order they came in and picks the winner. Changing your picture moves it to the back of the line.", tags: "screenshot hunt picture post upload", page: "/events.html" },
  { q: "How do I get my fun event prize?", a: "The prize shows on the event. The organiser sends it after the event. If yours hasn't come, send your question to the team.", tags: "prize reward diamonds win claim", page: "/events.html" },
  { q: "Where can I see the answers and winners?", a: "When a question closes, its answer shows. Finished events and their winners are under Past events on the Fun events page, and the most rounds won are under Winners.", tags: "answers winners results past", page: "/events.html" },

  // ---- Suggestions and the team ----
  { q: "How do I suggest an idea for the Hub?", a: "Open the Suggestion box, pick what kind of idea it is, write it and tap Send my idea. You can send up to 3 a day. Only the Hub's team sees them, and you'll see their status and any note from the team.", tags: "idea suggest feature feedback improve", page: "/suggest.html" },
  { q: "How do I talk to the Hub's team?", a: "Tap Send to the team under any answer I couldn't give, or write your question in the Suggestion box. The team's reply shows on the Suggestion box page under Ideas you've sent.", tags: "contact admin human team support help person organiser", page: "/suggest.html", quick: 1 },

  // ---- Nexus store and money ----
  { q: "How do I buy diamonds or top up?", a: "Top-ups are on the Nexus store, not the Hub. The Hub doesn't handle money.", tags: "diamonds top up topup buy purchase weekly pass recharge", page: "" },
  { q: "I have a problem with an order, payment or my wallet.", a: "I can't see or change orders, payments or wallets. Open the Nexus store's Help page or its support chat, and have your order reference ready (it starts with NX-).", tags: "order payment wallet refund missing diamonds not received problem transfer", page: "" },

  // ---- Other pages ----
  { q: "What's on the Training page?", a: "The Training page lists the areas players work on: mechanics, macro, drafting, teamwork, tournament prep and player review.", tags: "training practice improve learn coach", page: "/training.html" },
  { q: "Where do I find Hub news?", a: "The News page has the community's updates, like tournament registration and training nights.", tags: "news updates announcements", page: "/announcements.html" },
];
