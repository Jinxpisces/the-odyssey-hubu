// Organiser tools for fun events. Fills any element with id="funAdmin" (on the admin dashboard, under Tournaments).
// Talks only to /api/fun/admin/* (src/fun.js). Open the admin page at /admin#fun to jump here.
(function () {
  const root = document.getElementById("funAdmin");
  if (!root || !window.Hub) return;
  const { esc, icon } = window.Hub;
  const get = async u => { try { const r = await fetch(u); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  const post = async (u, b) => { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b || {}) }); return await r.json(); } catch { return { ok: false, error: "Couldn't reach the Hub. Check your connection." }; } };
  const when = s => s ? new Date(s).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const clock = s => new Date(s).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });
  const local = iso => { const d = new Date(iso), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const iso = v => v ? new Date(v).toISOString() : "";
  const say = (el, t, k) => { if (!el) return; el.style.display = "block"; el.className = "msg" + (k ? " " + k : ""); el.textContent = t; };
  const mins = [1, 2, 3, 5, 8, 10, 15, 20, 30, 45, 60, 120, 1440];
  const minOpts = (sel) => mins.map(m => `<option value="${m}"${m === sel ? " selected" : ""}>${m === 1440 ? "1 day" : m >= 60 ? m / 60 + " h" : m + " min"}</option>`).join("") + (mins.includes(sel) ? "" : `<option value="${sel}" selected>${sel} min</option>`);
  // Example text for each kind of event, so it's quick to fill in.
  const HINT = {
    "Riddle Night": ["I have a hook but I'm not a pirate. I pull you in. Who am I?", "Franco"],
    "Guess the Hero": ["Whose skin is this? (picture below)", "Lancelot"],
    "Hero Trivia": ["Which hero's ultimate is called 'Phoenix Fire'?", "Pharsa"],
    "Emoji Builds": ["🏹🌙❄️", "Miya"],
    "Screenshot Hunt": ["First to post a Savage screenshot from a ranked match today", ""],
    "Mixed": ["Write a question", "The answer"],
  };
  let data = null, open = new Set();

  root.innerHTML = `<div class="sechead"><div><span class="kicker">Fun events</span><h2>Riddle nights and quick contests</h2>
      <p>Questions open at their time. The first right answer wins by the Hub's clock. Free to enter; prizes are a label you write and send yourself.</p></div></div>
    <div class="adm-bar"><a class="textlink" href="/events.html">Open the Fun events page<i data-icon="arrow"></i></a><button class="textbtn" type="button" data-fa="reload">Refresh</button></div>
    <div id="faList"><div class="card empty"><p>Loading...</p></div></div>
    <details class="card adm-make fa-new" id="faNew" style="margin-top:12px">
      <summary><span class="kicker">New</span><h2>Plan a fun event</h2></summary>
      <form class="fields" id="faNewForm">
        <div class="full"><label for="faT">Name <span class="req">*</span></label><input id="faT" required maxlength="60" placeholder="Friday Riddle Night"></div>
        <div><label for="faTy">Kind</label><select id="faTy"></select></div>
        <div><label for="faP">Prize</label><input id="faP" maxlength="80" placeholder="50 diamonds for each winner"></div>
        <div class="full"><label for="faA">About</label><textarea id="faA" rows="2" maxlength="500" placeholder="Five riddles, one every 10 minutes. Type your answer; first right answer wins."></textarea></div>
        <div><label for="faS">First question opens <span class="req">*</span></label><input id="faS" type="datetime-local" required></div>
        <div><label for="faG">Time between questions</label><select id="faG">${minOpts(10)}</select></div>
        <div><label for="faO">Each question stays open</label><select id="faO">${minOpts(8)}</select><div class="hint">Others can keep trying after the winner, until it closes.</div></div>
        <div><label for="faSh">Show it on the Fun events page</label><select id="faSh"><option value="1">Yes, show the schedule now</option><option value="0">Not yet, keep it hidden</option></select>
          <div class="hint">Questions stay hidden until they open either way.</div></div>
        <div class="full"><button class="btn block">Save and add questions</button></div>
      </form><div class="msg" id="faNewMsg" role="status"></div>
    </details>`;
  root.querySelectorAll("[data-icon]").forEach(el => { el.outerHTML = icon(el.getAttribute("data-icon"), el.className || "ico"); });
  const $ = id => root.querySelector("#" + id);

  async function load() {
    const d = await get("/api/fun/admin/events");
    if (!d.ok) { $("faList").innerHTML = `<div class="card empty"><p>${esc(d.error || "Fun events couldn't load. Try Refresh.")}</p></div>`; return; }
    data = d;
    if (!$("faTy").options.length) $("faTy").innerHTML = d.types.map(t => `<option>${esc(t)}</option>`).join("");
    if (!$("faS").value) $("faS").value = local(new Date(Date.now() + 864e5).setHours(20, 0, 0, 0));
    $("faList").innerHTML = d.events.map(evCard).join("") || `<div class="card empty adm-empty"><p>No fun events yet. Plan one below.</p></div>`;
    if (!d.events.length) $("faNew").open = true;
  }
  const stateNow = r => { const t = Date.now(); return t < Date.parse(r.opens_at) ? "soon" : t >= Date.parse(r.closes_at) ? "closed" : "open"; };

  function evCard(e) {
    const rs = e.rounds, st = rs.map(stateNow), t = Date.now();
    const status = !rs.length ? "No questions yet" : st.includes("open") ? "Live now" : st.every(x => x === "closed") ? "Finished" : st.includes("closed") ? "Live, between questions" : "Starts " + when(rs[0].opens_at);
    const next = rs.length ? rs[rs.length - 1].opens_at : e.starts_at;
    const nextAt = rs.length ? new Date(Math.max(Date.parse(next) + e.gap_min * 60e3, t)).toISOString() : e.starts_at;
    const hint = HINT[e.type] || HINT.Mixed, shotDefault = e.type === "Screenshot Hunt";
    return `<article class="card fa-ev" data-ev="${e.key}">
      <div class="fa-head"><div><span class="kicker">${esc(e.type)}</span><h3>${esc(e.title)}</h3>
        <p style="margin-top:4px;font-size:14px">${esc(status)} · ${rs.length} question${rs.length === 1 ? "" : "s"} · every ${e.gap_min} min, open ${e.open_min} min${e.prize ? " · Prize: " + esc(e.prize) : ""}</p></div>
        <span class="fa-pill ${e.shown ? "" : "hid"}">${e.shown ? "Shown" : "Hidden"}</span></div>
      <div class="fa-acts"><button class="btn small ghost" data-fa="edit-ev">Edit event</button><button class="btn small ghost" data-fa="toggle">${e.shown ? "Hide" : "Show"}</button>
        <button class="textbtn" data-fa="del-ev">Delete</button></div>
      <div class="fa-form" data-box="edit-ev" ${open.has("e" + e.key) ? "" : "hidden"}>
        <form class="fields" data-form="edit-ev">
          <div class="full"><label>Name</label><input name="title" maxlength="60" value="${esc(e.title)}" required></div>
          <div><label>Kind</label><select name="type">${data.types.map(x => `<option${x === e.type ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></div>
          <div><label>Prize</label><input name="prize" maxlength="80" value="${esc(e.prize)}"></div>
          <div class="full"><label>About</label><textarea name="about" rows="2" maxlength="500">${esc(e.about)}</textarea></div>
          <div><label>First question opens</label><input name="starts_at" type="datetime-local" value="${esc(local(e.starts_at))}"></div>
          <div><label>Time between questions</label><select name="gap_min">${minOpts(e.gap_min)}</select></div>
          <div><label>Each question stays open</label><select name="open_min">${minOpts(e.open_min)}</select></div>
          <div><label>Questions not open yet</label><select name="respace"><option value="1">Move them to the new times</option><option value="0">Keep their times</option></select></div>
          <div class="full"><button class="btn block">Save event</button></div>
        </form></div>
      ${rs.map(r => qRow(e, r)).join("")}
      <details class="fa-form" data-box="add" ${open.has("a" + e.key) ? "open" : ""}><summary class="textlink" style="cursor:pointer;margin-top:14px">${icon("edit")}Add question ${rs.length + 1}</summary>
        <form class="fields" data-form="add">
          <div><label>Answer type</label><select name="kind"><option value="answer"${shotDefault ? "" : " selected"}>Players type the answer</option><option value="shot"${shotDefault ? " selected" : ""}>Players post a screenshot, you pick</option></select></div>
          <div><label>Prize for this question</label><input name="prize" maxlength="80" placeholder="Uses the event prize if empty"></div>
          <div class="full"><label>Question <span class="req">*</span></label><textarea name="prompt" rows="2" maxlength="500" required placeholder="${esc(hint[0])}"></textarea></div>
          <div class="full" data-ans><label>Right answers <span class="req">*</span></label><textarea name="answers" rows="2" maxlength="700" placeholder="${esc(hint[1] || "One right answer per line")}"></textarea>
            <div class="hint">One per line, for other spellings or names. Capitals, spaces and one typo in longer answers are fine.</div></div>
          <div class="full"><label>Picture</label><input name="image" type="file" accept="image/*"><div class="hint">For Guess the Hero: a zoomed-in skin or a cut-out. Players see it only when the question opens.</div></div>
          <div><label>Opens</label><input name="opens_at" type="datetime-local" value="${esc(local(nextAt))}"><div class="hint">On the event's schedule. Change it to pick your own time.</div></div>
          <div><label>Stays open</label><select name="open_min">${minOpts(e.open_min)}</select></div>
          <div class="full"><button class="btn block">Add question</button></div>
        </form></details>
      <div class="msg" role="status"></div></article>`;
  }
  function qRow(e, r) {
    const st = stateNow(r), w = r.winner;
    const pill = st === "open" ? '<span class="fa-pill open">Open now</span>' : st === "soon" ? '<span class="fa-pill">Not open yet</span>' : '<span class="fa-pill">Closed</span>';
    const winner = w ? `Won by <b>${esc(w.name)}</b> (Nexus #${w.nexus})${w.secs != null && r.kind === "answer" ? " in " + w.secs + " s" : ""}` : r.kind === "shot" ? `${r.entries || 0} screenshot${r.entries === 1 ? "" : "s"}, no pick yet` : st === "soon" ? "" : "No winner yet";
    return `<div class="fa-q" data-q="${r.key}">
      <div class="top-line"><b>Question ${r.n}</b>${pill}<span>${esc(when(r.opens_at))} to ${esc(new Date(r.closes_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }))}</span>${r.kind === "shot" ? "<span>Screenshot</span>" : ""}${r.prize ? "<span>Prize: " + esc(r.prize) + "</span>" : ""}</div>
      <p class="prompt">${esc(r.prompt)}</p>${r.image ? `<img class="fq-img" style="max-height:160px" src="/api/fun/img?round=${r.key}" alt="Picture for question ${r.n}" loading="lazy">` : ""}
      ${r.kind === "answer" ? `<p class="ans">Answer: ${esc(r.answers.join(" · "))}</p>` : ""}
      <p class="hint" style="margin-top:6px">${winner}${r.kind === "answer" && st !== "soon" ? ` · ${r.solved} right · ${r.tries} tries` : ""}</p>
      <div class="fa-acts">${st === "soon" ? '<button class="btn small ghost" data-fa="open-now">Open now</button>' : ""}${st === "open" ? '<button class="btn small ghost" data-fa="close-now">Close now</button>' : ""}
        ${st !== "closed" ? '<button class="btn small ghost" data-fa="edit-q">Edit</button>' : ""}
        ${r.kind === "answer" && st !== "soon" ? '<button class="textbtn" data-fa="guesses">Answers typed</button>' : ""}
        ${r.kind === "shot" && st !== "soon" ? '<button class="btn small" data-fa="shots">See screenshots and pick</button>' : ""}
        <button class="textbtn" data-fa="del-q">Delete</button></div>
      <div class="fa-form" data-box="edit-q" hidden><form class="fields" data-form="edit-q">
        <div class="full"><label>Question</label><textarea name="prompt" rows="2" maxlength="500">${esc(r.prompt)}</textarea></div>
        ${r.kind === "answer" ? `<div class="full"><label>Right answers</label><textarea name="answers" rows="2" maxlength="700">${esc(r.answers.join("\n"))}</textarea>${st === "open" ? '<div class="hint">New answers count for answers typed from now on.</div>' : ""}</div>` : ""}
        <div><label>Prize for this question</label><input name="prize" maxlength="80" value="${esc(r.prize)}"></div>
        ${st === "soon" ? `<div><label>Opens</label><input name="opens_at" type="datetime-local" value="${esc(local(r.opens_at))}"></div>
          <div><label>Stays open</label><select name="open_min">${minOpts(Math.round((Date.parse(r.closes_at) - Date.parse(r.opens_at)) / 60e3))}</select></div>` : ""}
        <div class="full"><label>New picture</label><input name="image" type="file" accept="image/*">${r.image ? '<label style="margin-top:8px;display:flex;gap:8px;align-items:center"><input name="remove_image" type="checkbox" style="width:auto;min-height:0">Remove the picture</label>' : ""}</div>
        <div class="full"><button class="btn block">Save question</button></div></form></div>
      <div class="fa-more" hidden></div><div class="msg" role="status"></div></div>`;
  }

  const shrink = file => new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = rej; fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => {
      const s = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); let q = .8, u = c.toDataURL("image/jpeg", q); while (u.length > 880000 && q > .35) { q -= .1; u = c.toDataURL("image/jpeg", q); } res(u); }; im.src = fr.result; }; fr.readAsDataURL(file);
  });
  const val = (f, n) => f.elements[n] ? f.elements[n].value : undefined;

  root.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-fa]"); if (!b) return;
    const a = b.dataset.fa, card = b.closest("[data-ev]"), q = b.closest("[data-q]"), box = (q || card || root).querySelector(".msg");
    if (a === "reload") return load();
    const e = card && data.events.find(x => String(x.key) === card.dataset.ev), r = q && e && e.rounds.find(x => String(x.key) === q.dataset.q);
    if (a === "edit-ev") { const f = card.querySelector('[data-box="edit-ev"]'); f.hidden = !f.hidden; f.hidden ? open.delete("e" + e.key) : open.add("e" + e.key); return; }
    if (a === "edit-q") { const f = q.querySelector('[data-box="edit-q"]'); f.hidden = !f.hidden; return; }
    let d;
    if (a === "toggle") d = await post("/api/fun/admin/event/update", { event: e.key, shown: !e.shown });
    else if (a === "del-ev") { if (!confirm(`Delete "${e.title}", its questions, answers and screenshots? This can't be undone.`)) return; d = await post("/api/fun/admin/event/delete", { event: e.key }); }
    else if (a === "open-now") { if (!confirm(`Open question ${r.n} now? Players see it straight away.`)) return; d = await post("/api/fun/admin/round/open-now", { round: r.key }); }
    else if (a === "close-now") { if (!confirm(`Close question ${r.n} now? The answer shows to everyone.`)) return; d = await post("/api/fun/admin/round/close-now", { round: r.key }); }
    else if (a === "del-q") { if (!confirm(`Delete question ${r.n}${r.winner ? " and its winner" : ""}? This can't be undone.`)) return; d = await post("/api/fun/admin/round/delete", { round: r.key }); }
    else if (a === "guesses") {
      const more = q.querySelector(".fa-more"); if (!more.hidden) { more.hidden = true; return; }
      more.hidden = false; more.innerHTML = '<p class="hint">Loading...</p>';
      const g = await get("/api/fun/admin/guesses?round=" + r.key);
      more.innerHTML = !g.ok ? `<p class="hint">${esc(g.error || "Couldn't load.")}</p>` : g.guesses.map(x => `<div class="g${x.right ? " right" : ""}"><span>${esc(x.who)}: ${esc(x.guess)}${x.right ? " ✓" + (x.place ? " #" + x.place : "") : ""}</span><small>${esc(clock(x.at))}</small></div>`).join("") || '<p class="hint">No answers typed yet.</p>';
      return;
    }
    else if (a === "shots") {
      const more = q.querySelector(".fa-more"); if (!more.hidden) { more.hidden = true; return; }
      more.hidden = false; more.innerHTML = '<p class="hint">Loading...</p>';
      const s = await get("/api/fun/admin/shots?round=" + r.key);
      if (!s.ok) { more.innerHTML = `<p class="hint">${esc(s.error || "Couldn't load.")}</p>`; return; }
      more.innerHTML = (s.shots.length ? '<p class="hint">First posted first. Pick the first one that really shows it.</p>' : '<p class="hint">No screenshots yet.</p>') +
        `<div class="fa-shots">${s.shots.map((x, i) => `<figure><a href="/api/fun/admin/shot?round=${r.key}&player=${x.player}" target="_blank" rel="noopener"><img src="/api/fun/admin/shot?round=${r.key}&player=${x.player}" alt="Screenshot from ${esc(x.who)}" loading="lazy"></a>
          <figcaption>${i + 1}. ${esc(x.who)} · ${esc(clock(x.at))}</figcaption>${r.winner && r.winner.nexus === x.player ? '<button class="btn small ghost" data-fa="unpick">Winner · take back</button>' : `<button class="btn small" data-fa="pick" data-player="${x.player}" data-name="${esc(x.who)}">Pick ${esc(x.who)}</button>`}</figure>`).join("")}</div>`;
      return;
    }
    else if (a === "pick") { if (!confirm(`Make ${b.dataset.name} the winner of question ${r.n}?`)) return; d = await post("/api/fun/admin/round/pick", { round: r.key, player: +b.dataset.player }); }
    else if (a === "unpick") d = await post("/api/fun/admin/round/pick", { round: r.key, player: null });
    else return;
    if (!d.ok) { say(box, d.error || "That didn't work. Try again.", "err"); return; }
    load();
  });

  root.addEventListener("change", ev => {
    const k = ev.target.closest('[data-form="add"] select[name="kind"]'); if (!k) return;
    k.form.querySelector("[data-ans]").hidden = k.value === "shot";
  });
  root.addEventListener("submit", async ev => {
    const f = ev.target; ev.preventDefault();
    const btn = f.querySelector("button"); btn.classList.add("busy");
    const done = () => btn.classList.remove("busy");
    try {
      if (f.id === "faNewForm") {
        const d = await post("/api/fun/admin/event/create", { title: $("faT").value, type: $("faTy").value, prize: $("faP").value, about: $("faA").value,
          starts_at: iso($("faS").value), gap_min: +$("faG").value, open_min: +$("faO").value, shown: $("faSh").value === "1" });
        done(); if (!d.ok) { say($("faNewMsg"), d.error || "Couldn't save. Try again.", "err"); return; }
        say($("faNewMsg"), "Saved. Now add the questions to it above.", "ok"); f.reset(); $("faS").value = ""; open.add("a" + d.event); load(); return;
      }
      const card = f.closest("[data-ev]"), q = f.closest("[data-q]"), box = (q || card).querySelector(".msg");
      const fileIn = f.elements.image, file = fileIn && fileIn.files[0];
      const image = file ? await shrink(file) : undefined;
      let d;
      if (f.dataset.form === "edit-ev") d = await post("/api/fun/admin/event/update", { event: +card.dataset.ev, title: val(f, "title"), type: val(f, "type"), prize: val(f, "prize"), about: val(f, "about"),
        starts_at: iso(val(f, "starts_at")), gap_min: +val(f, "gap_min"), open_min: +val(f, "open_min"), respace: val(f, "respace") === "1" });
      else if (f.dataset.form === "add") { const kind = val(f, "kind"); d = await post("/api/fun/admin/event/add", { event: +card.dataset.ev, kind, prompt: val(f, "prompt"), answers: kind === "shot" ? "" : val(f, "answers"),
        prize: val(f, "prize"), opens_at: iso(val(f, "opens_at")), open_min: +val(f, "open_min"), image }); if (d.ok) open.add("a" + card.dataset.ev); }
      else if (f.dataset.form === "edit-q") d = await post("/api/fun/admin/round/update", { round: +q.dataset.q, prompt: val(f, "prompt"), answers: val(f, "answers"), prize: val(f, "prize"),
        ...(f.elements.opens_at ? { opens_at: iso(val(f, "opens_at")), open_min: +val(f, "open_min") } : {}), image, remove_image: !!(f.elements.remove_image && f.elements.remove_image.checked) });
      done();
      if (!d.ok) { say(box, d.error || "Couldn't save. Try again.", "err"); return; }
      load();
    } catch (e) { done(); say(f.parentElement.querySelector(".msg") || $("faNewMsg"), "That picture couldn't be read. Try another one.", "err"); }
  });

  // /admin#fun opens the Tournaments tab and scrolls here. The hash is read now, before the dashboard's own script
  // changes it, and used once the page has finished loading.
  const wantFun = location.hash === "#fun";
  function jump() { const t = document.getElementById("t-cups"); if (t) t.click(); setTimeout(() => root.scrollIntoView({ block: "start" }), 60); }
  window.addEventListener("hashchange", () => { if (location.hash === "#fun") jump(); });
  if (wantFun) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", jump); else jump(); }
  load();
})();
