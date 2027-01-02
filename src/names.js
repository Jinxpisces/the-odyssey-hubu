// Names other players see.
// An IGN that is only numbers and marks (no letters at all), or holds a game-ID-length number, may be a game ID.
// Players can still use one: the card form warns them first and offers to pick another name. Once they choose to keep it
// (players.ign_ok = 1) it shows to everyone. Until then other players see "New player", so an ID never goes public by accident.
export const looksLikeId = s => {
  const t = String(s || "");
  return (/\d/.test(t) && !/\p{L}/u.test(t))                                   // numbers only, like 12345 or 1809 (6912)
    || (/\d{6,}/.test(t.replace(/[\s\-().:#_/|]/g, "")) && !/\p{L}{2,}/u.test(t))   // a long number with a stray letter
    || /\d{7,}/.test(t.replace(/\s/g, ""));                                        // a game-ID-length number anywhere
};
export const shownIgn = (s, ok) => s == null ? s : !ok && looksLikeId(s) ? "New player" : s;
