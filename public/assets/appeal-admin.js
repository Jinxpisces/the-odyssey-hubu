// Admin tools for appeals from blocked players. Fills the element with id="appealAdmin" (admin dashboard, Today tab).
// Talks only to /api/admin/appeals* (src/appeal.js). This file opens only for admins (src/worker.js).
(function () {
  const root = document.getElementById("appealAdmin");
  if (!root || !window.Hub) return;
  const { esc } = window.Hub;
  const get = async u => { try { const r = await fetch(u); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  const post = async (u, b) => { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  const when = s => s ? new Date(s).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const ST = { unblocked: "Unblocked", kept: "Block kept" };
  root.innerHTML = `<div class="sechead"><div><span class="kicker">Appeals</span><h2>Blocked players asking again <span class="muted" id="apN"></span></h2>
      <p>A blocked player can send one appeal when they try to sign in. They see your note on the sign-in page.</p></div></div>
    <div class="grid adm-two" id="apOpen"></div>
    <details style="margin-top:12px"><summary class="textbtn" style="cursor:pointer">Recently answered</summary><div class="entries" id="apDone" style="margin-top:10px"></div></details>`;
  const $ = id => root.querySelector("#" + id);
  async function load() {
    const d = await get("/api/admin/appeals");
    if (!d.ok) { $("apOpen").innerHTML = `<div class="card empty"><p>${esc(d.error || "Appeals couldn't load.")}</p></div>`; return; }
    $("apN").textContent = d.open.length ? `(${d.open.length})` : "";
    $("apOpen").innerHTML = d.open.map(a => `<div class="card" data-key="${a.key}"><b>${esc(a.player.name)}</b> <small class="muted">· #${a.player.id} · ${esc(when(a.at))}</small>
        ${a.blocked ? `<p style="margin-top:6px">Blocked ${esc(when(a.blocked.at))}${a.blocked.by ? " by " + esc(a.blocked.by) : ""}${a.blocked.reason ? ": " + esc(a.blocked.reason) : ""}</p>` : `<p style="margin-top:6px">No longer blocked.</p>`}
        <p style="margin-top:8px;color:rgb(var(--ink));white-space:pre-wrap">${esc(a.text)}</p>
        <label style="margin-top:10px;display:block">Note to the player</label><textarea rows="2" maxlength="300" placeholder="Needed if you keep the block"></textarea>
        <div class="adm-bar"><button class="btn small" type="button" data-d="unblock">Unblock</button><button class="btn ghost small" type="button" data-d="keep">Keep the block</button></div>
        <div class="msg" role="status"></div></div>`).join("") || `<div class="card empty"><p>No appeals waiting.</p></div>`;
    $("apDone").innerHTML = d.done.map(a => `<div class="entry" style="display:block"><b>${esc(a.player.name)}</b> <small class="muted">· ${esc(ST[a.status] || "")}${a.by ? " by " + esc(a.by) : ""} · ${esc(when(a.at))}</small>${a.reply ? `<p style="margin-top:4px">${esc(a.reply)}</p>` : ""}</div>`).join("") || `<div class="entry"><span class="muted">None yet.</span></div>`;
  }
  root.addEventListener("click", async e => {
    const b = e.target.closest("[data-d]"); if (!b) return;
    const card = b.closest("[data-key]"), msg = card.querySelector(".msg");
    if (b.dataset.d === "unblock" && !await askConfirm("Unblock this player? They can sign in again straight away.")) return;
    b.classList.add("busy");
    const d = await post("/api/admin/appeals/answer", { key: +card.dataset.key, decision: b.dataset.d, reply: card.querySelector("textarea").value });
    b.classList.remove("busy");
    if (!d.ok) { msg.style.display = "block"; msg.className = "msg err"; msg.textContent = d.error || "That didn't work. Try again."; return; }
    load();
  });
  load();
})();
