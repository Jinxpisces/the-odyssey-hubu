// Names other players see.
// An IGN that is only numbers and marks (no letters at all), or holds a long run of digits, is almost always a game ID typed in the wrong box.
// Saving one is refused, and an older card like that shows as "New player" everywhere until they change it, so the ID never goes public.
export const looksLikeId = s => {
  const t = String(s || "");
  return (/\d/.test(t) && !/\p{L}/u.test(t))                                   // numbers only, like 12345 or 1809 (6912)
    || (/\d{6,}/.test(t.replace(/[\s\-().:#_/|]/g, "")) && !/\p{L}{2,}/u.test(t))   // a long number with a stray letter
    || /\d{7,}/.test(t.replace(/\s/g, ""));                                        // a game-ID-length number anywhere
};
export const shownIgn = s => s == null ? s : looksLikeId(s) ? "New player" : s;
