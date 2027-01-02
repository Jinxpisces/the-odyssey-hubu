// Shared parts of every Hub page: the top bar, the phone menu, the footer, icons and the site name.
// The name comes from /assets/brand.js, so a rename is one edit there.
(function () {
  const B = window.HUB_BRAND || { name: "Unity Nexus Hub", word: "Unity", tagline: "Play · Connect · Grow", about: "A social lifestyle community" };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));

  // Line icons (drawn for the Hub, no game art).
  const P = {
    pad: '<path d="M7 8h10a5 5 0 014.7 6.6l-.9 2.6a2.4 2.4 0 01-4 .8L14.5 16h-5l-2.3 2a2.4 2.4 0 01-4-.8l-.9-2.6A5 5 0 017 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".6"/><circle cx="17.5" cy="13.5" r=".6"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9.5h8M8 12.5h5"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5L3 8z"/><path d="M5 21h14"/>',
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
    theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
    arrow: '<path d="M9 5l7 7-7 7"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><path d="M12 9.5v5"/>',
    spark: '<path d="M12 2.5l1.8 6.2 6.2 1.8-6.2 1.8L12 18.5l-1.8-6.2-6.2-1.8 6.2-1.8z"/><path d="M19 17l.7 2.3L22 20l-2.3.7L19 23l-.7-2.3L16 20l2.3-.7z"/>',
    claw: '<path d="M5 20C6 13 9 7 15 3"/><path d="M10 21c1-5 3.5-9.5 8-13"/><path d="M15 21.5c.6-3 2-5.6 4.5-7.5"/>',
    guard: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M12 7v10"/><path d="M8 11h8"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/>',
    gem: '<path d="M6 4h12l4 5-10 11L2 9l4-5z"/><path d="M2 9h20"/><path d="M9 4l3 16 3-16"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4"/><path d="M8.2 13.2l7.6 4.4"/>',
    power: '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1011.4 0"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    warn: '<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><path d="M12 18v.5"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'
  };
  const icon = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  // The logo mark (same drawing as /assets/logo.svg): U and N in classic thick-and-thin lettering with small serifs.
  // The site logo: the UN mark on a small tile that switches, every few seconds, between the dark, white and gold versions.
  const EMBLEM = '<span class="mk" aria-hidden="true">' +
    '<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="rgb(20 20 23)"/><g transform="translate(9 9) scale(.82)"><g transform="translate(8.5 4)"><g fill="none" stroke="rgb(245 245 247)" stroke-linecap="butt"><path d="M14 22V58a14 14 0 0 0 28 0" stroke-width="9"/><path d="M42 58V22" stroke-width="3.5"/><path d="M70 76V16" stroke-width="3.5"/><path d="M7 22H21M36 22H48M64 16H76" stroke-width="3"/></g><path d="M40.3 22H50L71.8 76H62Z" fill="rgb(245 245 247)"/></g></g></svg>' +
    '<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="rgb(255 255 255)"/><g transform="translate(9 9) scale(.82)"><g transform="translate(8.5 4)"><g fill="none" stroke="rgb(0 0 0)" stroke-linecap="butt"><path d="M14 22V58a14 14 0 0 0 28 0" stroke-width="9"/><path d="M42 58V22" stroke-width="3.5"/><path d="M70 76V16" stroke-width="3.5"/><path d="M7 22H21M36 22H48M64 16H76" stroke-width="3"/></g><path d="M40.3 22H50L71.8 76H62Z" fill="rgb(0 0 0)"/></g></g></svg>' +
    '<svg viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="rgb(232 182 82)"/><g transform="translate(9 9) scale(.82)"><g transform="translate(8.5 4)"><g fill="none" stroke="rgb(11 11 14)" stroke-linecap="butt"><path d="M14 22V58a14 14 0 0 0 28 0" stroke-width="9"/><path d="M42 58V22" stroke-width="3.5"/><path d="M70 76V16" stroke-width="3.5"/><path d="M7 22H21M36 22H48M64 16H76" stroke-width="3"/></g><path d="M40.3 22H50L71.8 76H62Z" fill="rgb(11 11 14)"/></g></g></svg>' +
    '</span>';

  const pages = [
    ["index.html", "Home", "home"], ["members.html", "Members", "users"], ["tournaments.html", "Tournaments", "trophy", "Events"],
    ["rankings.html", "Rankings", "chart"], ["announcements.html", "News", "bell"], ["training.html", "Training", "target"]
  ];
  // Cloudflare serves /members.html as /members, so compare names without ".html".
  const base = f => f.toLowerCase().replace(/\.html$/, "") || "index";
  const here = base(location.pathname.split("/").pop() || "index");
  // The 1v1 and Fun events pages belong under Tournaments (Events) in the menus.
  const cur = f => (here === "1v1" || here === "events" ? "tournaments" : here) === base(f) ? ' aria-current="page"' : "";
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
      <button class="iconbtn" id="hubTheme" type="button"><span class="ti ti-new" aria-hidden="true"></span><span class="ti ti-classic" aria-hidden="true"></span></button>
      <button class="iconbtn" id="hubFind" type="button" aria-label="Search the Hub">${icon("search")}</button>
      <a class="btn" id="hubTopBtn" href="/login.html">Sign in</a></div>`;
    // Phone menu (five most used pages)
    const tabs = document.createElement("nav");
    tabs.className = "tabs"; tabs.setAttribute("aria-label", "Main");
    tabs.innerHTML = pages.slice(0, 5).map(p => `<a href="/${p[0]}"${cur(p[0])}>${icon(p[2])}<span>${p[3] || p[1]}</span></a>`).join("");
    document.body.appendChild(tabs);
    // Logo intro: once per visit, the UN draws itself in the middle of the screen, then slides into the top bar.
    // Skipped for people who ask their phone for less motion. A tap skips it too.
    try {
      const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!calm && !sessionStorage.getItem("unhIntro")) {
        sessionStorage.setItem("unhIntro", "1");
        const mark = top.querySelector(".logo .mk");
        const ink = "rgb(245 245 247)";
        const ov = document.createElement("div");
        ov.className = "intro"; ov.setAttribute("aria-hidden", "true");
        ov.innerHTML = '<svg class="intro-mark" viewBox="0 0 100 100"><g transform="translate(8.5 4)"><g fill="none" stroke="' + ink + '" stroke-linecap="butt"><path class="d1" pathLength="1" d="M14 22V58a14 14 0 0 0 28 0" stroke-width="9"/><path class="d2" pathLength="1" d="M42 58V22" stroke-width="3.5"/><path class="d4" pathLength="1" d="M70 76V16" stroke-width="3.5"/><path class="d5" d="M7 22H21M36 22H48M64 16H76" stroke-width="3"/></g><path class="d3" d="M40.3 22H50L71.8 76H62Z" fill="' + ink + '"/></g></svg>' +
          '<div class="intro-name">' + esc(B.name) + '</div><div class="intro-tag">' + esc(B.tagline) + '</div>';
        document.body.appendChild(ov);
        if (mark) mark.style.opacity = "0";
        let done = false;
        const finish = () => {
          if (done) return; done = true;
          const big = ov.querySelector(".intro-mark");
          if (mark && big) {
            const a = big.getBoundingClientRect(), b = mark.getBoundingClientRect();
            const k = b.width / a.width;
            big.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${k})`;
          }
          ov.classList.add("out");
          setTimeout(() => { if (mark) mark.style.opacity = ""; ov.remove(); }, 620);
        };
        ov.addEventListener("click", finish);
        setTimeout(finish, 1500);
      }
    } catch (e) { /* the intro is only decoration */ }
    // Signed in? Swap the button for "My profile".
    fetch("/api/me").then(r => r.json()).then(d => {
      const b = document.getElementById("hubTopBtn"); if (!b || !d || !d.signed_in) return;
      b.innerHTML = '<span class="my">My </span>profile'; b.href = "/members.html#join"; b.classList.add("ghost"); top.classList.add("signed");
      // Extra top-bar links, only when the server sends some for this account.
      for (const x of (Array.isArray(d.menu) ? d.menu : [])) {
        if (!/^\/[a-z0-9-]*(#[a-z]*)?$/.test(String(x.href || ""))) continue;
        extra.push([x.href.slice(1), x.label, x.icon]);
        const a = document.createElement("a");
        a.className = "iconbtn xbtn"; a.href = x.href; a.setAttribute("aria-label", x.label); a.title = x.label;
        if (here === base(x.href.slice(1))) a.setAttribute("aria-current", "page");
        a.innerHTML = icon(x.icon); b.before(a);
      }
      window.dispatchEvent(new CustomEvent("hub:me", { detail: d }));
    }).catch(() => {});
  }

  // Quick search: pages and players in one box. Opens from the search button, "/" or Ctrl+K.
  const pal = document.createElement("div");
  pal.className = "palette"; pal.setAttribute("role", "dialog"); pal.setAttribute("aria-modal", "true"); pal.setAttribute("aria-label", "Search the Hub");
  pal.innerHTML = `<div class="pal"><div class="pal-in">${icon("search")}<label class="sr" for="palQ">Search pages and players</label>
    <input id="palQ" type="search" autocomplete="off" placeholder="Search pages and players"><button class="iconbtn" type="button" id="palX" aria-label="Close">${icon("close")}</button></div>
    <div class="pal-list" id="palList" role="listbox"></div></div>`;
  document.body.appendChild(pal);
  let players = null, sel = 0, items = [], extra = [], eggWord = null, eggT = null;
  const q = pal.querySelector("#palQ"), list = pal.querySelector("#palList");
  function render() {
    const t = q.value.trim().toLowerCase();
    const pg = [...pages, ["1v1.html", "1v1 tournaments", "sword", "1v1"], ["events.html", "Fun events", "spark", "Riddles quiz trivia"], ["suggest.html", "Suggestion box", "draft", "Ideas feedback feature"], ...extra].filter(p => !t || p[1].toLowerCase().includes(t) || (p[3] || "").toLowerCase().includes(t)).map(p => ({ href: "/" + p[0], label: p[1], ic: p[2], note: "Page" }));
    const pl = t && players ? players.filter(x => finds(t, [x.ign, x.squad_tag, x.squad_name])).slice(0, 6)
      .map(x => ({ href: "/members.html?q=" + encodeURIComponent(x.ign || ""), label: (x.squad_tag ? "[" + x.squad_tag + "] " : "") + (x.ign || ""), ic: "users", note: x.main_role || "Player" })) : [];
    // Easter egg (public/assets/eggs.js): today's secret word shows the way to the vault.
    if (eggWord && t === eggWord) pg.unshift({ href: "/vault?w=" + encodeURIComponent(eggWord), label: "Something stirs…", ic: "star", note: "?" });
    items = [...pg, ...pl]; if (sel >= items.length) sel = 0;
    const row = (it, i) => `<a class="pal-item" role="option" href="${esc(it.href)}" aria-selected="${i === sel}"><span class="ib">${icon(it.ic)}</span><span>${esc(it.label)}</span><small>${esc(it.note)}</small></a>`;
    list.innerHTML = (pg.length ? `<div class="pal-group">Pages</div>` + pg.map((it, i) => row(it, i)).join("") : "") +
      (pl.length ? `<div class="pal-group">Players</div>` + pl.map((it, i) => row(it, i + pg.length)).join("") : "") ||
      `<div class="pal-empty">Nothing found for "${esc(q.value)}"</div>`;
  }
  function openPal() {
    pal.classList.add("open"); q.value = ""; sel = 0; render(); setTimeout(() => q.focus(), 0);
    if (!players) fetch("/api/members").then(r => r.json()).then(d => { players = d && d.ok ? d.members : []; render(); }).catch(() => { players = []; });
  }
  const closePal = () => pal.classList.remove("open");
  q.addEventListener("input", () => {
    sel = 0; render(); clearTimeout(eggT);
    const t = q.value.trim().toLowerCase();
    if (window.HubEggs && t) eggT = setTimeout(() => window.HubEggs.check(t).then(ok => { if (ok && q.value.trim().toLowerCase() === t) { eggWord = t; render(); } }), 350);
  });
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!items.length) return; sel = (sel + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; render(); }
    else if (e.key === "Enter" && items[sel]) { e.preventDefault(); location.href = items[sel].href; }
  });
  pal.addEventListener("click", e => { if (e.target === pal || e.target.closest("#palX")) closePal(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && pal.classList.contains("open")) closePal();
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) { e.preventDefault(); openPal(); }
  });
  const fb = document.getElementById("hubFind"); if (fb) fb.onclick = openPal;

  // Footer
  const foot = document.querySelector("[data-hub-foot]");
  if (foot) foot.innerHTML = `<div class="wrap"><span class="logo" style="font-size:14px"><span>${wordmark()}</span></span><small>${esc(B.tagline)} · ${esc(B.about || "")}</small>
    <small><a href="/training.html">Training</a> · <a href="/announcements.html">News</a> · <a href="/suggest.html">Suggestion box</a> · <a href="/privacy.html">Privacy</a></small>
    <small class="credit">Theme icons by <a href="https://www.flaticon.com/free-icon/dark-mode_12657259" target="_blank" rel="noopener">dickprayuda</a> and <a href="https://www.flaticon.com/free-icon/color-palette_16878842" target="_blank" rel="noopener">muhammad atho'</a> from Flaticon</small>
    </div>`;
  // Theme icon in the top bar: switches between the new look and the classic one from before Jan 2. Saved on this phone.
  const themeBtn = document.getElementById("hubTheme");
  if (themeBtn) {
    const root = document.documentElement;
    const label = () => { const classic = root.getAttribute("data-look") === "classic";
      const t = classic ? "Theme: Classic. Tap for the new look" : "Theme: New. Tap for the classic look";
      themeBtn.setAttribute("aria-label", t); themeBtn.title = t; };
    label();
    themeBtn.addEventListener("click", () => {
      const classic = root.getAttribute("data-look") !== "classic";
      if (classic) root.setAttribute("data-look", "classic"); else root.removeAttribute("data-look");
      try { localStorage.setItem("unhLook", classic ? "classic" : "new"); } catch (err) {}
      label();
    });
  }

  // Easter eggs (public/assets/eggs.js): a hidden hunt across the Hub.
  if (!/^\/admin/.test(location.pathname)) { const e = document.createElement("script"); e.src = "/assets/eggs.js?v=3"; e.defer = true; document.body.appendChild(e); }

  // Help bot chat (public/assets/help.js): a button at the bottom right of every page except the admin dashboard.
  if (!/^\/admin/.test(location.pathname)) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/help.css?v=1"; document.head.appendChild(l);
    const s = document.createElement("script"); s.src = "/assets/help.js?v=1"; s.defer = true; document.body.appendChild(s);
  }

  // Fill in the name wherever a page asks for it, and the tab title.
  document.querySelectorAll("[data-brand]").forEach(el => { const k = el.getAttribute("data-brand"); el.innerHTML = k === "mark" ? wordmark() : esc(B[k] || ""); });
  // Social card: becomes a link to the group chat once brand.js has one (https links only).
  const soc = document.getElementById("valSocial");
  if (soc && /^https:\/\/[^\s"'<>]+$/.test(B.groupChat || "")) {
    const a = document.createElement("a");
    a.className = "value link-card"; a.id = "valSocial"; a.href = B.groupChat; a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = soc.innerHTML + '<span class="go">Join the group chat<i data-icon="arrow"></i></span>';
    soc.replaceWith(a);
  }
  document.querySelectorAll("[data-icon]").forEach(el => { el.outerHTML = icon(el.getAttribute("data-icon"), el.className || "ico"); });
  const t = document.body.getAttribute("data-title");
  document.title = t ? `${t} · ${B.name}` : B.name;

  // Player cards. Rank sets the card's colour; role gets its own icon.
  // Game ID shows only on the player's own card (own:true), never in the public list.
  const RANK = { "Warrior": "low", "Elite": "low", "Master": "low", "Grandmaster": "gm", "Epic": "epic", "Legend": "legend", "Mythic": "mythic", "Mythical Honor": "honor", "Mythical Glory": "glory", "Mythical Immortal": "immortal" };
  const ROLE = { "Gold Lane": "coin", "Mid Lane": "spark", "Jungle": "claw", "EXP Lane": "guard", "Roamer": "compass" };
  function card(x, o = {}) {
    x = x || {}; const tier = RANK[x.mlbb_rank] || "none", init = esc(((x.ign || "?").trim()[0] || "?").toUpperCase());
    const tag = x.squad_tag ? `<span class="pc-tag">${esc(x.squad_tag)}</span>` : "";
    const bd = Array.isArray(x.badges) ? x.badges : [];
    if (o.mini) return `<article class="pcard mini t-${tier}"${x.id != null ? ` data-pid="${esc(x.id)}" tabindex="0" role="button" aria-label="Open ${esc(x.ign || "player")}'s card"` : ""}><div class="pc-av"><span>${init}</span></div>${tag}
      <h3 class="pc-ign">${esc(x.ign || "")}</h3><p class="pc-sq">${esc(x.squad_name || "No squad")}</p>
      <div class="pc-mini">${x.main_role ? `<span title="${esc(x.main_role)}">${icon(ROLE[x.main_role] || "star")}${esc(x.main_role)}</span>` : ""}${x.mlbb_rank ? `<span class="rk">${icon("gem")}${esc(x.mlbb_rank)}</span>` : ""}</div>${bd.length ? `<div class="pc-bdg">${bd.slice(0, 4).map(b => `<span title="${esc(b.name)}">${icon(b.icon)}<i class="sr">${esc(b.name)}</i></span>`).join("")}</div>` : ""}</article>`;
    const heroes = String(x.main_heroes || "").split(/[,•|/]+/).map(h => h.trim()).filter(Boolean).slice(0, 4);
    const id = o.own ? (x.game_uid ? `<div class="pc-id">${icon("eye")}<span>ID <b>${esc(x.game_uid)}</b> (${esc(x.game_zid || "")})</span><small>Only you see this</small></div>`
      : `<div class="pc-id">${icon("eye")}<span>No game ID yet</span><small>Only you see this</small></div>`) : "";
    return `<article class="pcard t-${tier}">
      <div class="pc-top"><span class="pc-brand">${wordmark()}</span><span class="pc-label">Player card</span></div>
      <div class="pc-body"><div class="pc-av big"><span>${init}</span></div>
        <div class="pc-name">${tag}<h2 class="pc-ign">${esc(x.ign || "Your IGN")}</h2><p class="pc-sq">${esc(x.squad_name || (x.ign ? "No squad" : "Your squad"))}</p>${o.status ? `<p class="pc-status">${esc(o.status)}</p>` : ""}</div></div>
      <div class="pc-stats">
        <div>${icon(ROLE[x.main_role] || "star")}<b>${esc(x.main_role || "–")}</b><small>Role</small></div>
        <div class="rk">${icon("gem")}<b>${esc(x.mlbb_rank || "–")}</b><small>Rank</small></div>
        <div>${icon("trophy")}<b class="num">${o.events != null ? esc(o.events) : x.stats ? esc(x.stats.cups) : "–"}</b><small>Events</small></div>
      </div>
      ${x.stats ? `<div class="pc-rec"><div><b class="num">${esc(x.stats.wins)}<span>–</span>${esc(x.stats.losses)}</b><small>1v1 wins–losses</small></div><div><b class="num">${esc(x.stats.titles)}</b><small>Titles</small></div><div><b class="num">${esc(x.stats.fun)}</b><small>Fun event wins</small></div></div>` : ""}
      ${bd.length ? `<div class="pc-badges"><small>Badges</small><div>${bd.map(b => `<span${b.staff ? ' class="staff"' : ""} title="${esc(b.about)}">${icon(b.icon)}${esc(b.name)}</span>`).join("")}</div></div>`
        : o.own && x.stats ? `<div class="pc-badges"><small>Badges</small><p>Win a 1v1 match or a fun event to earn your first badge.</p></div>` : ""}
      ${heroes.length ? `<div class="pc-heroes"><small>Main heroes</small><div>${heroes.map(h => `<span>${esc(h)}</span>`).join("")}</div></div>` : ""}
      ${id}</article>`;
  }

  // Tap a small card to see the full card (stats and badges) in a pop-up.
  function openCard(x) {
    let d = document.getElementById("pview");
    if (!d) {
      d = document.createElement("dialog"); d.id = "pview"; d.className = "pview"; d.setAttribute("aria-label", "Player card");
      d.addEventListener("click", e => { if (e.target === d || e.target.closest(".pv-close")) d.close(); });
      document.body.appendChild(d);
    }
    d.innerHTML = card(x) + '<button class="btn ghost small pv-close" type="button">Close</button>';
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }
  function bindCards(el, list) {
    if (!el) return;
    const pick = e => { const c = e.target.closest(".pcard.mini[data-pid]"); return c ? (list() || []).find(p => String(p.id) === c.dataset.pid) : null; };
    el.addEventListener("click", e => { const x = pick(e); if (x) openCard(x); });
    el.addEventListener("keydown", e => { if (e.key !== "Enter" && e.key !== " ") return; const x = pick(e); if (x) { e.preventDefault(); openCard(x); } });
  }

  // A record that shows the name a player had at the time: add their name now, linked to their current card.
  const nowName = x => x && x.now ? ` <small class="now-name">now ${x.pid ? `<a href="/members#p${Number(x.pid)}">${esc(x.now)}</a>` : esc(x.now)}</small>` : "";
  // Search that sees through decorated names: small capitals (ᴊɪɴx), Greek-style letters (αxɛℓ), wide letters and marks
  // all fold down to plain letters, so typing "jinx", "axel" or "ateeq" finds them.
  const LOOK = { "ᴀ":"a","ʙ":"b","ᴄ":"c","ᴅ":"d","ᴇ":"e","ꜰ":"f","ɢ":"g","ʜ":"h","ɪ":"i","ᴊ":"j","ᴋ":"k","ʟ":"l","ᴍ":"m","ɴ":"n","ᴏ":"o","ᴘ":"p","ǫ":"q","ʀ":"r","ꜱ":"s","ᴛ":"t","ᴜ":"u","ᴠ":"v","ᴡ":"w","ʏ":"y","ᴢ":"z",
    "α":"a","β":"b","ɛ":"e","ε":"e","ɨ":"i","ι":"i","κ":"k","ɖ":"d","ʋ":"u","ν":"v","ο":"o","ρ":"p","τ":"t","υ":"u","ω":"w","χ":"x","ɑ":"a","ɔ":"c","ɡ":"g","ɦ":"h","ɭ":"l","ɱ":"m","ɲ":"n","ɵ":"o","ʂ":"s","ʈ":"t","ʐ":"z","ø":"o","đ":"d","ł":"l","ß":"ss" };
  const fold = s => String(s || "").toLowerCase().replace(/./gu, c => LOOK[c] || c).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/./gu, c => LOOK[c] || c).replace(/[^\p{L}\p{N}]+/gu, "");
  const finds = (q, vals) => { const f = fold(q); return !f || vals.some(v => fold(v).includes(f)); };
  window.Hub = { brand: B, esc, icon, card, openCard, bindCards, nowName, fold, finds };
})();
