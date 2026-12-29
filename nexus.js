// Link with the Nexus store: one player list shared by both sites.
// The Hub keeps its own sign-in, profiles and squads. Linking is the player's choice: they sign in to Nexus once and
// press Allow. After that the Hub sends Nexus the player's game ID, squad and tournament entries, and gets back their
// Nexus number, name and saved game IDs. Nexus never shares wallets, orders, payments or emails.
// If Nexus is down, the Hub works as usual: only linking and the extra info wait.
// Needs window.odyssey (the Supabase client each page creates) and supabase/odyssey-nexus.sql run once.

// TEST: the Nexus test site. Change to the live shop's address only when going live.
const NEXUS_URL = "https://nexus-store-test.nexusstore.workers.dev";

const nexus = {
  url: NEXUS_URL,
  async token() {
    const { data: { session } } = await odyssey.auth.getSession();
    return session ? session.access_token : null;
  },
  async call(path, body) {
    const t = await nexus.token();
    if (!t) return { ok: false, error: "Log in to The Odyssey Hub first." };
    try {
      const r = await fetch(NEXUS_URL + path, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + t }, body: JSON.stringify(body || {}) });
      return await r.json();
    } catch (e) {
      return { ok: false, down: true, error: "The Nexus store can't be reached right now. Your Hub profile is fine; try linking later." };
    }
  },
  // Send the player to Nexus to sign in and press Allow. They come back to nexus-callback.html.
  startLink() {
    const a = new Uint8Array(18); crypto.getRandomValues(a);
    const state = btoa(String.fromCharCode(...a)).replace(/[+/=]/g, c => ({ "+": "-", "/": "_", "=": "" }[c]));
    sessionStorage.setItem("nexus_state", state);
    const back = new URL("nexus-callback.html", location.href); back.search = ""; back.hash = "";
    location.href = NEXUS_URL + "/hub/link?" + new URLSearchParams({ state, back: back.toString() });
  },
  // What the Hub tells Nexus about a linked player.
  async profileForSync(userId) {
    const { data: p } = await odyssey.from("profiles").select("ign,main_role,mlbb_rank,game_uid,game_zid,squads(squad_tag,squad_name)").eq("id", userId).maybeSingle();
    const { data: t } = await odyssey.from("tournament_entries").select("tournament,created_at").eq("captain_id", userId).order("created_at", { ascending: false }).limit(50);
    return {
      ign: p && p.ign, role: p && p.main_role, rank: p && p.mlbb_rank, game_uid: p && p.game_uid, game_zid: p && p.game_zid,
      squad_tag: p && p.squads && p.squads.squad_tag, squad_name: p && p.squads && p.squads.squad_name,
      tournaments: (t || []).map(x => ({ name: x.tournament, at: x.created_at })),
    };
  },
  // Keep Nexus's copy up to date (only for linked players). Never blocks the Hub: errors are ignored.
  async sync() {
    const { data: { session } } = await odyssey.auth.getSession();
    if (!session) return null;
    const { data: me } = await odyssey.from("profiles").select("nexus_id").eq("id", session.user.id).maybeSingle();
    if (!me || !me.nexus_id) return null;
    const d = await nexus.call("/api/hub/sync", await nexus.profileForSync(session.user.id));
    if (d && d.ok && d.player) await odyssey.from("profiles").update({ nexus_id: d.player.nexus_id, nexus_name: d.player.name }).eq("id", session.user.id);
    if (d && d.not_linked) await odyssey.from("profiles").update({ nexus_id: null, nexus_name: null }).eq("id", session.user.id);
    return d;
  },
  async unlink() {
    const { data: { session } } = await odyssey.auth.getSession();
    if (!session) return { ok: false };
    const d = await nexus.call("/api/hub/unlink", {});
    if (d.ok) await odyssey.from("profiles").update({ nexus_id: null, nexus_name: null }).eq("id", session.user.id);
    return d;
  },
};
