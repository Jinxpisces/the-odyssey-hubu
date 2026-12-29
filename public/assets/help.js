// Help bot chat: the round button at the bottom right of every page (added by hub.js).
// Answers come from the Hub's guide (src/help.js). Tap-to-ask questions are answered here from the guide, without AI.
// What it can't answer, the player can send to the team: it lands in the suggestion box, and the reply shows there.
(function () {
  if (window.__hubHelp) return; window.__hubHelp = 1;
  const B = window.HUB_BRAND || { name: "The Hub" };
  const KEY = "hh_chat_v1", MAX = 40;
  const SVG = {
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 016.5 3h11A2.5 2.5 0 0120 5.5v8a2.5 2.5 0 01-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 014 14.5z"/><path d="M9.2 8.2a2.8 2.8 0 015.3 1.2c0 1.6-2.5 1.9-2.5 3.1"/><path d="M12 14.6h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13"/><path d="M13 6l6 6-6 6"/></svg>',
  };
  const post = async (u, b) => { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  let msgs = []; try { msgs = JSON.parse(sessionStorage.getItem(KEY) || "[]"); } catch { msgs = []; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-MAX))); } catch {} };
  let quick = null, busy = false;

  const btn = document.createElement("button");
  btn.className = "hh-btn"; btn.type = "button"; btn.setAttribute("aria-label", "Help: ask a question"); btn.setAttribute("aria-expanded", "false"); btn.title = "Ask a question";
  btn.innerHTML = SVG.chat;
  const box = document.createElement("div");
  box.className = "hh"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Help");
  box.innerHTML = `<div class="hh-head"><span class="hh-dot">${SVG.chat}</span><div class="grow"><b>Help</b><small>Questions about ${esc(B.name)}</small></div>
      <button class="hh-x" type="button" aria-label="Close">${SVG.close}</button></div>
    <div class="hh-list" aria-live="polite"></div>
    <form class="hh-form" autocomplete="off"><label class="sr" for="hhQ">Your question</label><input id="hhQ" maxlength="300" placeholder="Ask a question"><button class="hh-send" type="submit" aria-label="Send">${SVG.send}</button></form>
    <p class="hh-note">I answer from the Hub's guide and can't do things for you. Questions I can't answer are kept without your name, so the team can add them.</p>`;
  document.body.append(btn, box);
  const list = box.querySelector(".hh-list"), form = box.querySelector("form"), input = box.querySelector("input"), sendBtn = box.querySelector(".hh-send");

  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m])); }
  const safePage = p => /^\/[a-z0-9-]+\.html$/.test(String(p || "")) ? p : "";

  function bubble(m, i) {
    const el = document.createElement("div");
    el.className = "hh-m " + (m.who === "me" ? "me" : "bot"); el.textContent = m.text;
    const out = [el];
    if (m.who !== "bot") return out;
    const acts = document.createElement("div"); acts.className = "hh-acts";
    if (safePage(m.page) && location.pathname !== m.page) acts.insertAdjacentHTML("beforeend", `<a class="hh-chip go" href="${esc(m.page)}">Open ${esc(m.page_label || "the page")}</a>`);
    for (const r of m.related || []) acts.insertAdjacentHTML("beforeend", `<button class="hh-chip" type="button" data-id="${esc(r.id)}">${esc(r.q)}</button>`);
    if (m.team && m.q) acts.insertAdjacentHTML("beforeend", m.sent ? `<a class="hh-chip go" href="/suggest.html">See it in the Suggestion box</a>`
      : `<button class="hh-chip team" type="button" data-team="${i}">Send to the team</button>`);
    if (m.quick) for (const q of quick || []) acts.insertAdjacentHTML("beforeend", `<button class="hh-chip" type="button" data-id="${esc(q.id)}">${esc(q.q)}</button>`);
    if (acts.children.length) out.push(acts);
    return out;
  }
  function render() {
    list.innerHTML = "";
    msgs.forEach((m, i) => list.append(...bubble(m, i)));
    if (busy) { const w = document.createElement("div"); w.className = "hh-m bot wait"; w.innerHTML = "<i></i><i></i><i></i><span class=sr>Thinking</span>"; list.append(w); }
    list.scrollTop = list.scrollHeight;
  }
  function add(m) { msgs.push(m); if (msgs.length > MAX) msgs = msgs.slice(-MAX); save(); render(); }

  async function loadQuick() {
    if (quick) return quick;
    try { const c = JSON.parse(sessionStorage.getItem("hh_quick_v1") || "null"); if (c && Date.now() - c.at < 10 * 60e3) return (quick = c.list); } catch {}
    const d = await fetch("/api/help/guide").then(r => r.json()).catch(() => null);
    quick = d && d.ok ? d.quick : [];
    try { sessionStorage.setItem("hh_quick_v1", JSON.stringify({ at: Date.now(), list: quick })); } catch {}
    return quick;
  }
  async function open() {
    box.classList.add("open"); btn.setAttribute("aria-expanded", "true");
    await loadQuick();
    if (!msgs.length) add({ who: "bot", text: "Hi! I can answer questions about the Hub: signing in, player cards, squads, tournaments, fun events and more. Tap a question or type your own.", quick: 1 });
    else render();
    setTimeout(() => input.focus(), 50);
  }
  function close() { box.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); btn.focus(); }
  btn.onclick = open;
  box.querySelector(".hh-x").onclick = close;
  document.addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("open")) close(); });

  const lastQ = () => { for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].who === "me") return msgs[i].text; return ""; };
  async function ask(q) {
    if (busy) return;
    const prev = lastQ();
    add({ who: "me", text: q });
    busy = true; sendBtn.disabled = true; render();
    const d = await post("/api/help/ask", { q, prev });
    busy = false; sendBtn.disabled = false;
    if (!d || !d.ok) { add({ who: "bot", text: (d && d.error) || "That didn't work. Try again in a moment." }); return; }
    add({ who: "bot", text: d.answer, page: d.page, page_label: d.page_label, related: d.related || [], team: !d.found && !d.small, q });
  }
  async function pick(id) {
    if (busy) return;
    const k = (quick || []).find(x => String(x.id) === String(id));
    if (k) { add({ who: "me", text: k.q }); add({ who: "bot", text: k.a, page: k.page, page_label: k.page_label }); return; }
    busy = true; render();
    const d = await post("/api/help/ask", { id });
    busy = false;
    if (!d || !d.ok) { render(); return; }
    add({ who: "me", text: d.q }); add({ who: "bot", text: d.answer, page: d.page, page_label: d.page_label });
  }
  async function team(i, b) {
    const m = msgs[i]; if (!m || m.sent) return;
    b.disabled = true;
    const d = await post("/api/help/team", { q: m.q });
    if (d && d.signed_out) { add({ who: "bot", text: "Sign in with Nexus first, so the team can answer you. Then tap Send to the team again.", page: "/login.html", page_label: "Sign in" }); b.disabled = false; return; }
    if (!d || !d.ok) { add({ who: "bot", text: (d && d.error) || "That didn't go through. Try again." }); b.disabled = false; return; }
    m.sent = 1; save();
    add({ who: "bot", text: "Sent to the Hub's team. Their reply will show on the Suggestion box page, under Ideas you've sent.", page: "/suggest.html", page_label: "Suggestion box" });
  }
  list.addEventListener("click", e => {
    const t = e.target.closest("[data-team]"); if (t) { team(+t.dataset.team, t); return; }
    const c = e.target.closest("[data-id]"); if (c) pick(c.dataset.id);
  });
  form.addEventListener("submit", e => { e.preventDefault(); const q = input.value.trim(); if (!q || busy) return; input.value = ""; ask(q); });
})();
