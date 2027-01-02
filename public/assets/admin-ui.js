// Admin dashboard extras (public/admin.html): styled confirm boxes, pop-up messages (toasts),
// the bell with its notifications list, and the warning banner on Home. Loads after hub.js.
(() => {
  const { esc, icon } = window.Hub;

  // ---- Pop-up messages: green for done, red for a problem. They leave by themselves after a few seconds.
  let stack = null;
  function toast(text, kind = "ok") {
    if (!stack) { stack = document.createElement("div"); stack.className = "toasts"; stack.setAttribute("aria-live", "polite"); document.body.appendChild(stack); }
    const t = document.createElement("div");
    t.className = "toast " + kind;
    t.innerHTML = `<span class="tic">${icon(kind === "ok" ? "check" : "warn")}</span><span class="tx">${esc(text)}</span><button type="button" class="tclose" aria-label="Close">${icon("close")}</button>`;
    stack.appendChild(t);
    requestAnimationFrame(() => t.classList.add("in"));
    const go = () => { t.classList.remove("in"); setTimeout(() => t.remove(), 220); };
    t.querySelector(".tclose").onclick = go;
    setTimeout(go, kind === "ok" ? 2600 : 5000);
  }

  // ---- Confirm box in place of the browser's own. The first sentence is the question, the rest the detail.
  const DANGER = /^(Delete|Block|Remove|Clear|Stop)\b/;
  const VERB = { Delete: "Delete", Block: "Block", Unblock: "Unblock", Remove: "Remove", Clear: "Clear it", Stop: "Stop sign-ups", Close: "Close now", Open: "Open now", Give: "Give the win", Go: "Go back" };
  function ask(text) {
    const s = String(text), i = s.indexOf("? "), title = i > 0 ? s.slice(0, i + 1) : s, body = i > 0 ? s.slice(i + 2) : "";
    const first = s.split(/\s/)[0], danger = DANGER.test(s);
    return new Promise(done => {
      const d = document.createElement("dialog");
      d.className = "askbox" + (danger ? " danger" : "");
      d.innerHTML = `<div class="ask-ic">${icon(danger ? "trash" : "shield")}</div><h3>${esc(title)}</h3>${body ? `<p>${esc(body)}</p>` : ""}
        <div class="ask-btns"><button type="button" class="btn ghost" data-no>Cancel</button><button type="button" class="btn${danger ? " red" : ""}" data-yes>${esc(VERB[first] || "Confirm")}</button></div>`;
      document.body.appendChild(d);
      const end = v => { d.close(); d.remove(); done(v); };
      d.addEventListener("click", e => { if (e.target.closest("[data-yes]")) end(true); else if (e.target.closest("[data-no]") || e.target === d) end(false); });
      d.addEventListener("cancel", e => { e.preventDefault(); end(false); });
      d.showModal(); d.querySelector(danger ? "[data-no]" : "[data-yes]").focus();
    });
  }

  // ---- A saved change shows a short "Changes saved" message. Errors already show next to the form.
  const quiet = /\/api\/(admin\/overview|egg\/|me\b|fun\/admin\/shot)/;
  const real = window.fetch.bind(window);
  window.fetch = async (u, o) => {
    const r = await real(u, o);
    if (o && o.method === "POST" && !quiet.test(String(u))) r.clone().json().then(d => { if (d && d.ok) toast("Changes saved"); }).catch(() => {});
    return r;
  };

  // ---- Bell with the notifications list. Filled from the Home numbers (admin.html calls adminNotify).
  const bell = document.getElementById("bell"), pane = document.getElementById("notif");
  const close = () => { pane.hidden = true; bell.setAttribute("aria-expanded", "false"); };
  bell.onclick = e => { e.stopPropagation(); const open = pane.hidden; pane.hidden = !open; bell.setAttribute("aria-expanded", String(open)); };
  document.addEventListener("click", e => { if (!pane.hidden && !pane.contains(e.target)) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pane.hidden) { close(); bell.focus(); } });
  pane.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return; close(); document.querySelector(`.todo [data-go="${b.dataset.go}"]`).click(); });

  const ago = s => { const m = Math.round((Date.now() - Date.parse(s)) / 6e4); if (!(m >= 0)) return ""; if (m < 60) return m < 1 ? "just now" : m + "m ago"; const h = Math.round(m / 60); return h < 24 ? h + "h ago" : Math.round(h / 24) + "d ago"; };
  const plain = x => x ? x.name : "a player";
  window.adminNotify = (d, appeals) => {
    const items = [];
    for (const m of d.disputes) items.push({ go: "disputes", ic: "target", t: "Match needs a decision", s: `${plain(m.a)} vs ${plain(m.b)} don't agree on the winner.`, at: m.at || m.play_by });
    for (const m of d.late) items.push({ go: "late", ic: "calendar", t: "Match is late", s: `${plain(m.a)} vs ${plain(m.b)} passed its play-by time.`, at: m.play_by });
    if (d.reports_open) items.push({ go: "reports", ic: "bell", t: d.reports_open === 1 ? "1 player report" : d.reports_open + " player reports", s: "Players reported someone. Open it to act." });
    if (appeals) items.push({ go: "appeals", ic: "shield", t: appeals === 1 ? "1 appeal" : appeals + " appeals", s: "A blocked player asked you to look again." });
    if (d.ideas_new) items.push({ go: "ideas", ic: "spark", t: d.ideas_new === 1 ? "1 new idea" : d.ideas_new + " new ideas", s: "From the suggestion box." });
    const n = items.length;
    const dot = document.getElementById("bellN"); dot.hidden = !n; dot.textContent = n;
    bell.setAttribute("aria-label", n ? `Notifications, ${n} waiting` : "Notifications, nothing waiting");
    pane.innerHTML = `<div class="nf-head"><b>Notifications</b>${n ? `<span class="nf-n">${n}</span>` : ""}</div>` +
      (n ? items.slice(0, 6).map(x => `<button type="button" class="nf-item" data-go="${x.go}"><span class="nf-ic">${icon(x.ic)}</span><span class="nf-tx"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.at ? `<small class="nf-at">${esc(ago(x.at))}</small>` : ""}</button>`).join("")
        : `<p class="nf-empty">You're all caught up. Nothing needs you right now.</p>`) +
      `<button type="button" class="nf-all" data-go="disputes">See everything on Home ${icon("arrow")}</button>`;
    // Warning banner on Home when players are waiting on a decision.
    const w = d.disputes.length + d.late.length, ban = document.getElementById("warnBan");
    if (w && sessionStorage.getItem("unhBan") !== String(w)) {
      ban.hidden = false;
      ban.querySelector(".wb-t").textContent = w === 1 ? "1 match needs your decision." : w + " matches need your decision.";
      ban.querySelector(".wb-s").textContent = "The players can't move on in the bracket until an admin decides.";
    } else ban.hidden = true;
    ban.querySelector("[data-open]").onclick = () => document.querySelector(`.todo [data-go="${d.disputes.length ? "disputes" : "late"}"]`).click();
    ban.querySelector("[data-hide]").onclick = () => { sessionStorage.setItem("unhBan", String(w)); ban.hidden = true; };
  };

  // Greeting with the admin's own name.
  fetch("/api/me").then(r => r.json()).then(d => { if (d && d.me) document.getElementById("hello").textContent = "Welcome back, " + (d.me.ign || d.me.name) + "."; }).catch(() => {});

  window.Hub.toast = toast; window.Hub.ask = ask; window.askConfirm = ask;
})();
