// Easter eggs: one hidden hunt, loaded on every page by hub.js.
// 1. On the home page, tapping the logo 7 times quickly sets off a gold burst and a hint about the stars.
// 2. Three faint stars hide on the Training, Rankings and News pages. Finding all three gives the Seeker badge
//    (for signed-in players) and tells them the secret word.
// 3. Typing the secret word into the Hub's search (hub.js) shows a way to the hidden page, /vault.
// Stars found while signed out are kept on the phone and sent once the player signs in.
(function () {
  const STARS = { training: 1, rankings: 2, announcements: 3 }, WORD = "lord", KEY = "unhStars";
  const here = ((location.pathname.split("/").pop() || "index").replace(/\.html$/, "")) || "index";
  const local = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a.filter(n => [1, 2, 3].includes(n)) : []; } catch (e) { return []; } };
  const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} };
  const send = egg => fetch("/api/egg", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ egg }) })
    .then(r => r.json()).catch(() => null);
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function toast(html) {
    const t = document.createElement("div"); t.className = "egg-toast"; t.setAttribute("role", "status"); t.innerHTML = html;
    document.body.appendChild(t); requestAnimationFrame(() => t.classList.add("in"));
    setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 400); }, 5200);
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

  // 1. Logo taps (home page only, where the logo would just reload the same page)
  if (here === "index") {
    const logo = document.querySelector(".top .logo");
    let n = 0, t0 = 0;
    if (logo) logo.addEventListener("click", e => {
      e.preventDefault(); const t = Date.now(); n = t - t0 < 700 ? n + 1 : 1; t0 = t;
      if (n === 1) window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      if (n >= 7) { n = 0; burst(...mid(logo)); toast("<b>You found the nexus.</b> Three stars are hiding on the Hub. Look closely."); send("logo"); }
    });
  }

  // 2. Stars
  const s = STARS[here], hero = document.querySelector("main .hero");
  if (s && hero) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "egg-star egg-s" + s + (local().includes(s) ? " lit" : ""); b.setAttribute("aria-label", "A faint star"); b.textContent = "✦";
    hero.style.position = "relative"; hero.appendChild(b);
    b.addEventListener("click", async () => {
      const a = local(); if (!a.includes(s)) { a.push(s); save(a); }
      b.classList.add("lit"); burst(...mid(b));
      const d = await send("star" + s), signed = !!(d && d.ok), count = signed ? d.stars : a.length;
      if (count >= 3) toast(`<b>All three stars found.</b> ${signed ? "The Seeker badge is yours." : "Sign in with Nexus to earn the Seeker badge."} Now whisper <b>${WORD}</b> to the search.`);
      else toast(`<b>Star ${count} of 3.</b> ${signed ? "Keep looking." : "Sign in with Nexus so your stars count toward a secret badge."}`);
    });
  }
  // Stars found while signed out: send them now, in case the player has signed in since.
  const mine = local(); if (mine.length) mine.forEach(n => send("star" + n));

  window.HubEggs = { word: WORD };
})();
