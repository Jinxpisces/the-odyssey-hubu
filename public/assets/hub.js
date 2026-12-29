// Shared parts of every Hub page: the top bar, the phone menu, the footer, icons and the site name.
// The name comes from /assets/brand.js, so a rename is one edit there.
(function () {
  const B = window.HUB_BRAND || { name: "The Odyssey Hub", word: "Odyssey", tagline: "MLBB Gaming Community" };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));

  // Line icons (drawn for the Hub, no game art).
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8"/><path d="M18 14.8c2 .7 3.2 2.4 3.6 5.2"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 01-8 0V4z"/><path d="M16 5h3a3 3 0 01-3 4"/><path d="M8 5H5a3 3 0 003 4"/><path d="M12 13v4"/><path d="M8 20h8l-1-3H9l-1 3z"/>',
    chart: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16z"/><path d="M10 20a2 2 0 004 0"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    sword: '<path d="M14.5 3H21v6.5L10 20.5 3.5 14 14.5 3z"/><path d="M6 17l-3 3"/><path d="M8 13l3 3"/>',
    brain: '<path d="M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 0V4.8A2.6 2.6 0 009 4z"/><path d="M15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 0"/>',
    draft: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>',
    team: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M7 20c.5-3.4 2.4-5.5 5-5.5s4.5 2.1 5 5.5"/><path d="M1.5 18.5c.4-2.4 1.8-3.8 3.6-3.8"/><path d="M22.5 18.5c-.4-2.4-1.8-3.8-3.6-3.8"/>',
    up: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    arrow: '<path d="M9 5l7 7-7 7"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'
  };
  const icon = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  const EMBLEM = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgb(255 214 120)"/><stop offset="1" stop-color="rgb(214 140 28)"/></linearGradient></defs>' +
    '<path d="M20 2l15.6 9v18L20 38 4.4 29V11z" fill="rgb(15 21 40)" stroke="url(#hg)" stroke-width="2"/>' +
    '<path d="M20 8l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="url(#hg)"/><path d="M20 15l1.6 3.4L25 20l-3.4 1.6L20 25l-1.6-3.4L15 20l3.4-1.6z" fill="rgb(62 224 255)"/></svg>';

  const pages = [
    ["index.html", "Home", "home"], ["members.html", "Members", "users"], ["tournaments.html", "Tournaments", "trophy", "Events"],
    ["rankings.html", "Rankings", "chart"], ["announcements.html", "News", "bell"], ["training.html", "Training", "target"]
  ];
  // Cloudflare serves /members.html as /members, so compare names without ".html".
  const base = f => f.toLowerCase().replace(/\.html$/, "") || "index";
  const here = base(location.pathname.split("/").pop() || "index");
  const cur = f => here === base(f) ? ' aria-current="page"' : "";
  const wordmark = () => {
    const i = B.name.indexOf(B.word);
    return i < 0 ? esc(B.name) : esc(B.name.slice(0, i)) + '<span class="w">' + esc(B.word) + "</span>" + esc(B.name.slice(i + B.word.length));
  };

  // Top bar
  const top = document.querySelector("[data-hub-top]");
  if (top) {
    top.className = "top";
    top.innerHTML = `<div class="wrap"><a class="logo" href="/index.html" aria-label="${esc(B.name)}, home">${EMBLEM}<span>${wordmark()}</span></a>
      <nav class="navlinks" aria-label="Main">${pages.map(p => `<a href="/${p[0]}"${cur(p[0])}>${p[1]}</a>`).join("")}</nav>
      <a class="btn" id="hubTopBtn" href="/login.html">Sign in</a></div>`;
    // Phone menu (five most used pages)
    const tabs = document.createElement("nav");
    tabs.className = "tabs"; tabs.setAttribute("aria-label", "Main");
    tabs.innerHTML = pages.slice(0, 5).map(p => `<a href="/${p[0]}"${cur(p[0])}>${icon(p[2])}<span>${p[3] || p[1]}</span></a>`).join("");
    document.body.appendChild(tabs);
    // Signed in? Swap the button for "My profile".
    fetch("/api/me").then(r => r.json()).then(d => {
      const b = document.getElementById("hubTopBtn"); if (!b || !d || !d.signed_in) return;
      b.textContent = "My profile"; b.href = "/members.html#join"; b.classList.add("ghost");
      window.dispatchEvent(new CustomEvent("hub:me", { detail: d }));
    }).catch(() => {});
  }

  // Footer
  const foot = document.querySelector("[data-hub-foot]");
  if (foot) foot.innerHTML = `<div class="wrap"><span class="logo" style="font-size:14px"><span>${wordmark()}</span></span><small>${esc(B.tagline)} · Sign in with your Nexus account</small>
    <small><a href="/training.html">Training</a> · <a href="/announcements.html">News</a></small></div>`;

  // Fill in the name wherever a page asks for it, and the tab title.
  document.querySelectorAll("[data-brand]").forEach(el => { const k = el.getAttribute("data-brand"); el.innerHTML = k === "mark" ? wordmark() : esc(B[k] || ""); });
  document.querySelectorAll("[data-icon]").forEach(el => { el.outerHTML = icon(el.getAttribute("data-icon"), el.className || "ico"); });
  const t = document.body.getAttribute("data-title");
  document.title = t ? `${t} · ${B.name}` : B.name;

  window.Hub = { brand: B, esc, icon };
})();
