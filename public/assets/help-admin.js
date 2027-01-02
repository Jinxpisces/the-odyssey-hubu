// Admin tools for the help bot. Fills the element with id="helpAdmin" (admin dashboard, Helper tab).
// Talks only to /api/admin/help* (src/help.js). This file opens only for admins (src/worker.js).
(function () {
  const root = document.getElementById("helpAdmin");
  if (!root || !window.Hub) return;
  const { esc } = window.Hub;
  const get = async u => { try { const r = await fetch(u); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  const post = async (u, b) => { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  const when = s => s ? new Date(s).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const say = (el, t, k) => { el.style.display = "block"; el.className = "msg" + (k ? " " + k : ""); el.textContent = t; };
  let data = null, entries = [], dirty = false, openIdx = new Set();

  root.innerHTML = `<div class="sechead"><div><span class="kicker">Help bot</span><h2>What the helper knows</h2>
      <p>Players ask in the chat button on every page. It answers only from this guide, and says when it doesn't know.</p></div></div>
    <div class="stats four" id="hStats"></div>
    <section class="adm-sec"><div class="sechead"><div><span class="kicker">Not answered</span><h2>Questions it couldn't answer</h2>
      <p>Kept without names. Add the useful ones to the guide.</p></div></div>
      <div class="entries" id="hMiss"></div>
      <div class="adm-bar"><span></span><button class="textbtn" type="button" id="hMissClear">Clear the list</button></div></section>
    <section class="adm-sec"><div class="sechead"><div><span class="kicker">Guide</span><h2>Questions and answers</h2>
      <p id="hSrc"></p></div></div>
      <div class="search"><label class="sr" for="hq">Search the guide</label><input id="hq" type="search" autocomplete="off" placeholder="Search the guide"></div>
      <div class="entries" id="hList"></div>
      <div class="adm-bar"><button class="btn ghost small" type="button" id="hAdd">Add a question</button>
        <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="textbtn" type="button" id="hReset">Go back to the built-in guide</button><button class="btn small" type="button" id="hSave">Save the guide</button></span></div>
      <div class="msg" id="hMsg" role="status"></div></section>`;
  const $ = id => root.querySelector("#" + id);

  async function load() {
    const d = await get("/api/admin/help");
    if (!d.ok) { $("hList").innerHTML = `<div class="card empty"><p>${esc(d.error || "The guide couldn't load. Try again.")}</p></div>`; return; }
    data = d; entries = d.guide.map(x => ({ q: x.q, a: x.a, tags: x.tags, page: x.page, quick: x.quick })); dirty = false;
    draw();
  }
  function draw() {
    const d = data;
    $("hStats").innerHTML = [
      [`${d.usage.today}<small> / ${d.usage.cap}</small>`, "AI answers today"],
      [entries.length, "Questions in the guide"],
      [entries.filter(e => e.quick).length, "Tap-to-ask buttons"],
      [d.misses.length, "Not answered"],
    ].map(([n, l]) => `<div><b>${n}</b><span>${esc(l)}</span></div>`).join("");
    $("hSrc").textContent = (d.builtin ? "This is the built-in guide. Saving makes it your own copy, which you can always reset." : "This is your edited copy of the guide.")
      + ` Each person can ask ${d.limits.per_10min} typed questions per 10 minutes and ${d.limits.per_day} a day. Tap-to-ask answers don't count.`;
    $("hMiss").innerHTML = d.misses.length ? d.misses.map(m => `<div class="card"><p style="color:rgb(var(--ink))">${esc(m.question)}</p>
        <div class="adm-bar"><small>${esc(when(m.created_at))}</small><span style="display:flex;gap:8px"><button class="textbtn" type="button" data-addq="${m.id}">Add to guide</button><button class="textbtn" type="button" data-drop="${m.id}">Remove</button></span></div></div>`).join("")
      : `<div class="card empty"><p>Nothing here. Every question so far had an answer.</p></div>`;
    drawList();
  }
  const pageOpts = sel => `<option value="">No page</option>` + Object.entries(data.pages).map(([p, l]) => `<option value="${esc(p)}"${p === sel ? " selected" : ""}>${esc(l)}</option>`).join("");
  function drawList() {
    const t = $("hq").value.trim().toLowerCase();
    $("hList").innerHTML = entries.map((e, i) => (t && ![e.q, e.a, e.tags].some(v => String(v || "").toLowerCase().includes(t))) ? "" :
      `<details class="card" data-i="${i}"${openIdx.has(i) ? " open" : ""}><summary style="cursor:pointer;display:flex;gap:8px;align-items:baseline"><b style="flex:1">${esc(e.q || "New question")}</b>${e.quick ? '<span class="chip">Tap button</span>' : ""}</summary>
        <form class="fields" style="margin-top:12px" onsubmit="return false">
          <div class="full"><label>Question</label><input data-f="q" maxlength="160" value="${esc(e.q)}"></div>
          <div class="full"><label>Answer</label><textarea data-f="a" maxlength="700" rows="4">${esc(e.a)}</textarea></div>
          <div class="full"><label>Other words players might use</label><input data-f="tags" maxlength="200" value="${esc(e.tags)}"><div class="hint">Helps the helper find this answer. Separate with spaces.</div></div>
          <div><label>Button under the answer</label><select data-f="page">${pageOpts(e.page)}</select></div>
          <div><label class="chip" style="display:inline-flex;gap:8px;align-items:center;margin-top:26px"><input type="checkbox" data-f="quick"${e.quick ? " checked" : ""}>Show as a tap-to-ask button</label></div>
          <div class="full"><button class="textbtn" type="button" data-del="${i}">Remove this question</button></div>
        </form></details>`).join("") || `<div class="card empty"><p>Nothing matches.</p></div>`;
  }
  root.addEventListener("toggle", e => { const d = e.target.closest && e.target.closest("details[data-i]"); if (d) d.open ? openIdx.add(+d.dataset.i) : openIdx.delete(+d.dataset.i); }, true);
  root.addEventListener("input", e => {
    if (e.target.id === "hq") { drawList(); return; }
    const d = e.target.closest("details[data-i]"), f = e.target.dataset.f; if (!d || !f) return;
    const x = entries[+d.dataset.i]; x[f] = e.target.type === "checkbox" ? e.target.checked : e.target.value; dirty = true;
    if (f === "q" || f === "quick") { d.querySelector("summary b").textContent = x.q || "New question"; }
  });
  root.addEventListener("change", e => { if (e.target.dataset.f === "quick" || e.target.dataset.f === "page") { const d = e.target.closest("details[data-i]"); if (d) { entries[+d.dataset.i][e.target.dataset.f] = e.target.type === "checkbox" ? e.target.checked : e.target.value; dirty = true; } } });
  function addEntry(q) { entries.unshift({ q: q || "", a: "", tags: "", page: "", quick: false }); openIdx = new Set([0, ...[...openIdx].map(i => i + 1)]); dirty = true; $("hq").value = ""; drawList(); const f = $("hList").querySelector("details[data-i='0'] [data-f=" + (q ? "a" : "q") + "]"); if (f) f.focus(); }
  root.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "hAdd") addEntry("");
    else if (b.dataset.addq) { const m = data.misses.find(x => String(x.id) === b.dataset.addq); addEntry(m ? m.question : ""); }
    else if (b.dataset.del != null) { if (!await askConfirm("Remove this question from the guide? It's gone once you save.")) return; entries.splice(+b.dataset.del, 1); openIdx.clear(); dirty = true; drawList(); }
    else if (b.dataset.drop) { await post("/api/admin/help/misses/clear", { id: +b.dataset.drop }); data.misses = data.misses.filter(x => String(x.id) !== b.dataset.drop); draw(); }
    else if (b.id === "hMissClear") { if (!data.misses.length || !await askConfirm("Clear the whole list of unanswered questions?")) return; await post("/api/admin/help/misses/clear", {}); data.misses = []; draw(); }
    else if (b.id === "hSave") {
      b.classList.add("busy");
      const d = await post("/api/admin/help/save", { entries: entries.map(x => ({ ...x, quick: !!x.quick })) });
      b.classList.remove("busy");
      if (!d.ok) { say($("hMsg"), d.error || "That didn't save. Try again.", "err"); return; }
      say($("hMsg"), `Saved ${d.count} questions. The helper uses them within a minute.`, "ok"); await load();
    } else if (b.id === "hReset") {
      if (!await askConfirm("Go back to the built-in guide? Your edited copy will be deleted.")) return;
      const d = await post("/api/admin/help/reset", {});
      if (!d.ok) { say($("hMsg"), d.error || "That didn't work. Try again.", "err"); return; }
      say($("hMsg"), "Back to the built-in guide.", "ok"); await load();
    }
  });
  window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  load();
})();
