// Daily easter egg hunt, loaded on every page by hub.js (server side: src/eggs.js).
// 1. On the home page, tapping the logo 7 times quickly sets off a gold burst and a hint about the stars.
// 2. Every day three faint stars hide on three pages. The page asks the Hub whether it has one today.
//    A signed-in player who finds all three is told the day's secret word.
// 3. Typing that word into the Hub's search (hub.js asks check() below) shows the way to the vault.
// 4. The vault page records who got there, in order: the first is the day's first finder.
(function () {
  const here = ((location.pathname.split("/").pop() || "index").replace(/\.html$/, "")) || "index";
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function toast(html) {
    const t = document.createElement("div"); t.className = "egg-toast"; t.setAttribute("role", "status"); t.innerHTML = html;
    document.body.appendChild(t); requestAnimationFrame(() => t.classList.add("in"));
    setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 400); }, 5600);
  }
  function burst(x, y) {
    if (calm) return;
    for (let i = 0; i < 18; i++) {
      const d = document.createElement("i"); d.className = "egg-dot";
      const a = (Math.PI * 2 * i) / 18, r = 60 + Math.random() * 50;
      d.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px`;
      document.body.appendChild(d); setTimeout(() => d.remove(), 900);
    }
  }
  const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // 1. Logo taps (home page only, where the logo would just reload the same page)
  if (here === "index") {
    const logo = document.querySelector(".top .logo");
    let n = 0, t0 = 0;
    if (logo) logo.addEventListener("click", e => {
      e.preventDefault(); const t = Date.now(); n = t - t0 < 700 ? n + 1 : 1; t0 = t;
      if (n === 1) window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      if (n >= 7) { n = 0; burst(...mid(logo)); toast("<b>You found the nexus.</b> Every day, three new stars hide on the Hub. First to the vault scores the most, and the week's top scorer wins a prize."); }
    });
  }

  // 2. Today's star on this page, if there is one
  const hero = document.querySelector("main .hero");
  if (hero) fetch("/api/egg/spot?page=" + encodeURIComponent(here)).then(r => r.json()).then(d => {
    if (!d || !d.ok || !d.star) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "egg-star egg-p" + (d.star.spot ? 1 : 0) + (d.star.found ? " lit" : ""); b.setAttribute("aria-label", "A faint star"); b.textContent = "✦";
    hero.style.position = "relative"; hero.appendChild(b);
    b.addEventListener("click", async () => {
      b.classList.add("lit"); burst(...mid(b));
      const r = await fetch("/api/egg/star", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ page: here }) }).then(x => x.json()).catch(() => null);
      if (!r || r.signed_out) { b.classList.remove("lit"); toast("<b>A star!</b> Sign in with Nexus to collect it. New stars hide every day."); return; }
      if (!r.ok) return;
      if (r.word) toast(`<b>All three of today's stars found.</b> Now whisper <b>${esc(r.word)}</b> to the search. Be the first to the vault today.`);
      else toast(`<b>Star ${r.found} of 3 today.</b> ${r.found === 2 ? "One more page is hiding one." : "Two more pages are hiding one."}`);
    });
  }).catch(() => {});

  // 3. For the search: is this today's word? (Only true for a player who found today's three stars.)
  window.HubEggs = {
    check: w => /^[a-z]{2,12}$/.test(w) ? fetch("/api/egg/word?w=" + encodeURIComponent(w)).then(r => r.json()).then(d => !!(d && d.match)).catch(() => false) : Promise.resolve(false),
  };
})();
