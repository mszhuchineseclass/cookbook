/* Family Cookbook — tiny renderer (no build step needed) */

const app = document.getElementById("app");
const VOTES_KEY = "cookbook-votes";
const PLAN_KEY = "cookbook-plan";
const SHOP_KEY = "cookbook-shop-checked";

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function ingText(i) {
  if (typeof i === "string") return i;
  const q = i.q != null ? i.q + " " : "";
  const u = i.u ? i.u + " " : "";
  const zh = i.zh ? " " + i.zh : "";
  return `${q}${u}${i.n}${zh}${i.note ? ", " + i.note : ""}`;
}

function metaLine(r) {
  const parts = [];
  if (r.prep) parts.push(`prep ${r.prep}`);
  if (r.cook) parts.push(`cook ${r.cook}`);
  parts.push(`serves ${r.servings}`);
  if (r.cost) parts.push(`about ${r.cost}`);
  return parts.map(esc).join('<span class="dot">•</span>');
}

/* ---------- votes ---------- */

function getVotes() {
  try { return JSON.parse(localStorage.getItem(VOTES_KEY)) || {}; }
  catch (e) { return {}; }
}

function addVote(id) {
  const v = getVotes();
  v[id] = (v[id] || 0) + 1;
  localStorage.setItem(VOTES_KEY, JSON.stringify(v));
}

function removeVote(id) {
  const v = getVotes();
  if (v[id]) {
    if (v[id] > 1) v[id] -= 1; else delete v[id];
    localStorage.setItem(VOTES_KEY, JSON.stringify(v));
  }
}

function resetVotes() {
  localStorage.removeItem(VOTES_KEY);
}

/* ---------- meal plan ---------- */

function getPlan() {
  try { return JSON.parse(localStorage.getItem(PLAN_KEY)) || {}; }
  catch (e) { return {}; }
}

function savePlan(p) {
  localStorage.setItem(PLAN_KEY, JSON.stringify(p));
}

function ymd(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

let planView = new Date();
let selectedDay = null;

/* ---------- shopping list ---------- */

function getChecked() {
  try { return JSON.parse(localStorage.getItem(SHOP_KEY)) || {}; }
  catch (e) { return {}; }
}

function setChecked(c) {
  localStorage.setItem(SHOP_KEY, JSON.stringify(c));
}

function weekStart(d) {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay());
  return x;
}

let shopWeek = weekStart(new Date());

function fmtRange(a, b) {
  const opts = { month: "short", day: "numeric" };
  return `${a.toLocaleString("en-US", opts)} – ${b.toLocaleString("en-US", opts)}, ${b.getFullYear()}`;
}

function buildShop() {
  const plan = getPlan();
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(shopWeek);
    d.setDate(d.getDate() + i);
    days.push(ymd(d.getFullYear(), d.getMonth(), d.getDate()));
  }
  const meals = [];
  const agg = new Map();
  const loose = [];
  for (const ds of days) {
    for (const id of plan[ds] || []) {
      const r = RECIPES.find((x) => x.id === id);
      if (!r) continue;
      meals.push({ ds, r });
      for (const ing of r.ingredients) {
        if (typeof ing === "string") {
          loose.push({ text: ing, recipe: r.title });
        } else {
          const k = `${(ing.u || "").toLowerCase()}|${ing.n.toLowerCase()}`;
          const e = agg.get(k);
          if (!e) {
            agg.set(k, { q: ing.q, u: ing.u, n: ing.n, zh: ing.zh, note: ing.note, src: [r.title] });
          } else {
            if (typeof e.q === "number" && typeof ing.q === "number") e.q += ing.q;
            if (!e.src.includes(r.title)) e.src.push(r.title);
          }
        }
      }
    }
  }
  return { days, meals, agg, loose };
}

function shopLine(e) {
  const q = e.q != null ? e.q + " " : "";
  const u = e.u ? e.u + " " : "";
  const zh = e.zh ? " " + e.zh : "";
  return `${q}${u}${e.n}${zh}${e.note ? `, ${e.note}` : ""}`;
}

/* ---------- hero ---------- */

function renderHero() {
  document.getElementById("bookTitle").textContent = BOOK.title;
  document.getElementById("bookTagline").textContent = BOOK.tagline;
  document.title = BOOK.title;
  document.getElementById("footNote").textContent =
    `${RECIPES.length} recipe${RECIPES.length === 1 ? "" : "s"} and counting`;
}

/* ---------- table of contents ---------- */

function navRow() {
  return `<p class="navvote">
    <a class="pill" href="#/plan"> plan our meals</a>
    <a class="pill" href="#/shop">❦ shopping list</a>
    <a class="pill" href="#/vote">★ vote our favorites</a>
  </p>`;
}

function renderTOC() {
  let html = navRow();
  for (const sec of SECTIONS) {
    const items = RECIPES.filter((r) => r.author === sec.id);
    html += `
      <div class="section-head" id="sec-${sec.id}">
        <span class="leaf">❧</span><h2>${esc(sec.label)}</h2>
        ${sec.note ? `<span class="note">— ${esc(sec.note)}</span>` : ""}
      </div>`;
    if (!items.length) {
      html += `<p class="empty">No recipes here yet — this kitchen is waiting for its first dish.</p>`;
      html += `<p class="backcover"><a class="back" href="#/">↑ back to the cover</a></p>`;
      continue;
    }
    html += `<div class="grid">${items.map((r) => `
      <a class="card" href="#/r/${esc(r.id)}">
        <div class="card-top">
          <div class="card-head">
            ${r.chinese ? `<p class="zh">${esc(r.chinese)}</p>` : ""}
            <h3>${esc(r.title)}</h3>
          </div>
          <img class="dish-sketch" src="images/sketches/${esc(r.id)}.svg" alt="">
        </div>
      </a>`).join("")}</div>`;
    html += `<p class="backcover"><a class="back" href="#/">↑ back to the cover</a></p>`;
  }
  app.innerHTML = html;
}

/* ---------- recipe page ---------- */

function renderRecipe(id) {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) { renderTOC(); return; }
  const sec = SECTIONS.find((s) => s.id === r.author);
  const votes = getVotes()[id] || 0;

  app.innerHTML = `
    <p class="backrow">
      <a class="back" href="#/">← table of contents</a>
      <a class="back" href="#/vote">★ favorites</a>
    </p>
    <article class="recipe">
      <header>
        ${r.chinese ? `<p class="zh">${esc(r.chinese)}</p>` : ""}
        <h1>${esc(r.title)}</h1>
        <p class="meta">
          ${sec ? `${esc(sec.label)}<span class="dot">•</span>` : ""}
          ${metaLine(r)}
          ${(r.tags && r.tags.length) ? `<span class="dot">•</span>${r.tags.map(esc).join(" · ")}` : ""}
        </p>
        ${r.story ? `<p class="story">${esc(r.story)}</p>` : ""}
      </header>



      <div class="columns">
        <section>
          <h2>Ingredients</h2>
          <ul class="ingredients" id="ingList">
            ${r.ingredients.map((i) => `<li>${esc(ingText(i))}</li>`).join("")}
          </ul>
          <p class="hint">tap an ingredient to check it off</p>
        </section>
        <section>
          <h2>Method</h2>
          <ol class="steps">
            ${r.steps.map((s, ix) => `<li>${esc(s)}${r.zhSteps && r.zhSteps[ix] ? `<span class="zh-step">${esc(r.zhSteps[ix])}</span>` : ""}</li>`).join("")}
          </ol>
          ${r.notes ? `<p class="notes"><span class="label">kitchen note</span>${esc(r.notes)}</p>` : ""}
        </section>
      </div>

      <div class="voteline">
        <button class="heartbtn" id="voteBtn">♡ vote for this dish</button>
        <button class="heartbtn subtle" id="unvoteBtn">− undo</button>
        <span class="votecount" id="voteCount">${votes} vote${votes === 1 ? "" : "s"}</span>
      </div>
    </article>
    <p class="backrow bottom"><a class="back" href="#/">← back to the table of contents</a></p>`;

  document.querySelectorAll("#ingList li").forEach((li) =>
    li.addEventListener("click", () => li.classList.toggle("done"))
  );

  document.getElementById("voteBtn").addEventListener("click", () => {
    addVote(id);
    const n = getVotes()[id];
    document.getElementById("voteCount").textContent =
      `${n} vote${n === 1 ? "" : "s"}`;
  });

  document.getElementById("unvoteBtn").addEventListener("click", () => {
    removeVote(id);
    const n = getVotes()[id] || 0;
    document.getElementById("voteCount").textContent =
      `${n} vote${n === 1 ? "" : "s"}`;
  });
}

/* ---------- favorites / voting page ---------- */

function renderVote() {
  const votes = getVotes();
  const ranked = RECIPES
    .map((r) => ({ r, n: votes[r.id] || 0 }))
    .sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...ranked.map((x) => x.n));

  app.innerHTML = `
    <p class="backrow">
      <a class="back" href="#/">← table of contents</a>
    </p>
    <article class="recipe">
      <header>
        <p class="zh">★ ★ ★</p>
        <h1>Our Favorites</h1>
        <p class="story">every heart counts — the table votes on its favorite dishes</p>
      </header>



      <ol class="vote-list">
        ${ranked.map(({ r, n }, i) => {
          const sec = SECTIONS.find((s) => s.id === r.author);
          return `
          <li class="vote-row">
            <span class="rank">${i + 1}</span>
            <div class="vote-mid">
              <span class="vote-name-line">${r.chinese ? `<span class="vote-zh">${esc(r.chinese)}</span>` : ""}<a class="vote-name" href="#/r/${esc(r.id)}">${esc(r.title)}</a></span>
              <span class="vote-sec">${sec ? esc(sec.label) : ""}</span>
              <div class="bar"><span style="width:${Math.round((n / max) * 100)}%"></span></div>
            </div>
            <span class="vote-n">${n}</span>
            <span class="vote-btns">
              <button class="heartbtn" data-vote="${esc(r.id)}" title="vote">♡</button>
              <button class="heartbtn subtle" data-unvote="${esc(r.id)}" title="undo my vote">−</button>
            </span>
          </li>`;
        }).join("")}
      </ol>

      <div class="voteline">
        <button class="heartbtn subtle" id="resetBtn">reset votes</button>
        <span class="hint">votes are kept on this device</span>
      </div>
    </article>
    <p class="backrow bottom"><a class="back" href="#/">← back to the table of contents</a></p>`;

  document.querySelectorAll("[data-vote]").forEach((btn) =>
    btn.addEventListener("click", () => {
      addVote(btn.dataset.vote);
      renderVote();
    })
  );
  document.querySelectorAll("[data-unvote]").forEach((btn) =>
    btn.addEventListener("click", () => {
      removeVote(btn.dataset.unvote);
      renderVote();
    })
  );
  document.getElementById("resetBtn").addEventListener("click", () => {
    if (confirm("Clear all votes and start fresh?")) {
      resetVotes();
      renderVote();
    }
  });
}

/* ---------- meal planner ---------- */

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function renderPlan() {
  const y = planView.getFullYear();
  const m = planView.getMonth();
  const start = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const daysInPrev = new Date(y, m, 0).getDate();
  const plan = getPlan();
  const now = new Date();
  const todayS = ymd(now.getFullYear(), now.getMonth(), now.getDate());
  const monthName = new Date(y, m, 1).toLocaleString("en-US", { month: "long" }) + " " + y;

  const total = Math.ceil((start + daysInMonth) / 7) * 7;
  let cells = "";
  for (let i = 0; i < total; i++) {
    const dayNum = i - start + 1;
    if (dayNum < 1) {
      cells += `<div class="cal-cell other"><span class="d">${daysInPrev + dayNum}</span></div>`;
    } else if (dayNum > daysInMonth) {
      cells += `<div class="cal-cell other"><span class="d">${dayNum - daysInMonth}</span></div>`;
    } else {
      const ds = ymd(y, m, dayNum);
      const chips = (plan[ds] || [])
        .map((id) => RECIPES.find((x) => x.id === id))
        .filter(Boolean)
        .map((r) => `<span class="chip">${esc(r.title)}</span>`)
        .join("");
      cells += `<div class="cal-cell${ds === todayS ? " today" : ""}${ds === selectedDay ? " sel" : ""}" data-date="${ds}"><span class="d">${dayNum}</span>${chips}</div>`;
    }
  }

  let picker = "";
  if (selectedDay) {
    const chosen = plan[selectedDay] || [];
    const d = new Date(selectedDay + "T12:00:00");
    const label = d.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric" });
    picker = `
      <div class="picker">
        <h2>${esc(label)} — what’s on the table?</h2>
        <p class="pick-grid">
          ${RECIPES.map((r) => `
            <button class="pick-chip${chosen.includes(r.id) ? " on" : ""}" data-pick="${esc(r.id)}">${esc(r.title)}</button>`).join("")}
        </p>
        <p class="voteline">
          <button class="heartbtn subtle" id="clearDay">clear this day</button>
          <button class="heartbtn" id="doneDay">done</button>
          <span class="hint">the plan is kept on this device</span>
        </p>
      </div>`;
  }

  app.innerHTML = `
    <p class="backrow">
      <a class="back" href="#/">← table of contents</a>
      <a class="back" href="#/shop">❦ shopping list</a>
    </p>
    <article class="recipe">
      <header>
        <p class="zh">❧ ❧ </p>
        <h1>Meal Planner</h1>
        <p class="story">tap any day of the month and choose what the family will cook</p>
      </header>



      <div class="cal-head">
        <button class="heartbtn" id="prevM">←</button>
        <h2>${esc(monthName)}</h2>
        <button class="heartbtn" id="nextM">→</button>
        <button class="heartbtn subtle" id="todayM">today</button>
      </div>

      <div class="cal-week">
        ${WEEKDAYS.map((w) => `<span>${w}</span>`).join("")}
      </div>
      <div class="cal-grid">${cells}</div>

      ${picker}
    </article>
    <p class="backrow bottom"><a class="back" href="#/">← back to the table of contents</a></p>`;

  document.getElementById("prevM").addEventListener("click", () => {
    planView = new Date(y, m - 1, 1); selectedDay = null; renderPlan();
  });
  document.getElementById("nextM").addEventListener("click", () => {
    planView = new Date(y, m + 1, 1); selectedDay = null; renderPlan();
  });
  document.getElementById("todayM").addEventListener("click", () => {
    planView = new Date(); selectedDay = null; renderPlan();
  });

  document.querySelectorAll(".cal-cell[data-date]").forEach((cell) =>
    cell.addEventListener("click", () => {
      selectedDay = cell.dataset.date;
      renderPlan();
    })
  );

  if (selectedDay) {
    document.querySelectorAll("[data-pick]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const p = getPlan();
        const list = p[selectedDay] || [];
        const id = btn.dataset.pick;
        const ix = list.indexOf(id);
        if (ix >= 0) list.splice(ix, 1); else list.push(id);
        p[selectedDay] = list;
        savePlan(p);
        renderPlan();
      })
    );
    document.getElementById("clearDay").addEventListener("click", () => {
      const p = getPlan();
      delete p[selectedDay];
      savePlan(p);
      renderPlan();
    });
    document.getElementById("doneDay").addEventListener("click", () => {
      selectedDay = null;
      renderPlan();
    });
  }
}

/* ---------- shopping list page ---------- */

function renderShop() {
  const { days, meals, agg, loose } = buildShop();
  const checked = getChecked();
  const last = new Date(shopWeek);
  last.setDate(last.getDate() + 6);

  const mealsHtml = meals.length
    ? meals.map(({ ds, r }) => {
        const d = new Date(ds + "T12:00:00");
        return `<li>${d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric" })} — <a href="#/r/${esc(r.id)}">${esc(r.title)}</a></li>`;
      }).join("")
    : `<li class="hint">no meals planned this week yet — tap “plan our meals” first</li>`;

  const aggItems = [...agg.values()]
    .sort((a, b) => a.n.localeCompare(b.n))
    .map((e) => {
      const line = shopLine(e);
      const key = line;
      return `
        <label class="shop-item${checked[key] ? " got" : ""}">
          <input type="checkbox" data-shop="${esc(key)}"${checked[key] ? " checked" : ""}>
          <span class="shop-text">${esc(line)}</span>
          <span class="shop-src">${e.src.map(esc).join(" + ")}</span>
        </label>`;
    }).join("");

  const looseItems = loose.map((l) => {
    const key = `${l.recipe}: ${l.text}`;
    return `
      <label class="shop-item${checked[key] ? " got" : ""}">
        <input type="checkbox" data-shop="${esc(key)}"${checked[key] ? " checked" : ""}>
        <span class="shop-text">${esc(l.text)}</span>
        <span class="shop-src">${esc(l.recipe)}</span>
      </label>`;
  }).join("");

  app.innerHTML = `
    <p class="backrow">
      <a class="back" href="#/">← table of contents</a>
      <a class="back" href="#/plan">❧ meal planner</a>
    </p>
    <article class="recipe">
      <header>
        <p class="zh">❦ ❦ ❦</p>
        <h1>Shopping List</h1>
        <p class="story">built from the meals planned for this week</p>
      </header>



      <div class="cal-head">
        <button class="heartbtn" id="prevW">←</button>
        <h2>${esc(fmtRange(shopWeek, last))}</h2>
        <button class="heartbtn" id="nextW">→</button>
        <button class="heartbtn subtle" id="thisW">this week</button>
      </div>

      <h2 class="shop-sec">this week’s table</h2>
      <ul class="shop-meals">${mealsHtml}</ul>

      ${aggItems ? `<h2 class="shop-sec">to buy</h2>${aggItems}` : ""}
      ${looseItems ? `<h2 class="shop-sec">from the recipe cards</h2>${looseItems}` : ""}
      ${!aggItems && !looseItems ? `<p class="empty">Nothing to buy yet — plan some meals and the list writes itself.</p>` : ""}

      <div class="voteline">
        <button class="heartbtn" id="copyBtn">copy list</button>
        <button class="heartbtn subtle" id="printBtn">print</button>
        <button class="heartbtn subtle" id="clearChk">clear checks</button>
      </div>
    </article>
    <p class="backrow bottom"><a class="back" href="#/">← back to the table of contents</a></p>`;

  document.getElementById("prevW").addEventListener("click", () => {
    shopWeek.setDate(shopWeek.getDate() - 7); renderShop();
  });
  document.getElementById("nextW").addEventListener("click", () => {
    shopWeek.setDate(shopWeek.getDate() + 7); renderShop();
  });
  document.getElementById("thisW").addEventListener("click", () => {
    shopWeek = weekStart(new Date()); renderShop();
  });

  document.querySelectorAll("[data-shop]").forEach((box) =>
    box.addEventListener("change", () => {
      const c = getChecked();
      if (box.checked) c[box.dataset.shop] = true; else delete c[box.dataset.shop];
      setChecked(c);
      box.closest(".shop-item").classList.toggle("got", box.checked);
    })
  );

  document.getElementById("clearChk").addEventListener("click", () => {
    setChecked({});
    renderShop();
  });

  document.getElementById("printBtn").addEventListener("click", () => window.print());

  document.getElementById("copyBtn").addEventListener("click", async () => {
    const lines = [];
    lines.push(`Shopping list — ${fmtRange(shopWeek, last)}`);
    for (const e of [...agg.values()].sort((a, b) => a.n.localeCompare(b.n))) {
      lines.push(`- ${shopLine(e)} (${e.src.join(" + ")})`);
    }
    for (const l of loose) lines.push(`- ${l.text} (${l.recipe})`);
    const text = lines.join("\n");
    const btn = document.getElementById("copyBtn");
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "copied!";
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      btn.textContent = "copied!";
    }
    setTimeout(() => { btn.textContent = "copy list"; }, 1500);
  });
}

/* ---------- router ---------- */

function scrollToContent() {
  const el = document.getElementById("app");
  const y = el.getBoundingClientRect().top + window.scrollY - 12;
  window.scrollTo({ top: y });
}

function router() {
  const h = location.hash;
  if (h.startsWith("#/r/")) { renderRecipe(decodeURIComponent(h.slice(4))); scrollToContent(); }
  else if (h === "#/vote") { renderVote(); scrollToContent(); }
  else if (h === "#/plan") { renderPlan(); scrollToContent(); }
  else if (h === "#/shop") { renderShop(); scrollToContent(); }
  else {
    renderTOC();
    const m = h.match(/^#(mom|ethan|dad)$/);
    if (m) {
      const el = document.getElementById("sec-" + m[1]);
      if (el) el.scrollIntoView();
    } else {
      window.scrollTo({ top: 0 });
    }
  }
}

function wireCoverNav() {
  // take over navigation: same-hash clicks don't fire hashchange,
  // and browser fragment scrolling has no matching id — drive it ourselves
  document.querySelectorAll(".cover-hot, .cover-tag").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const id = a.getAttribute("href").slice(1);
      if (location.hash !== "#" + id) {
        location.hash = "#" + id; // router will render TOC + scroll
      } else {
        const el = document.getElementById("sec-" + id);
        if (el) el.scrollIntoView();
      }
    });
  });
}

function wireToTop() {
  const btn = document.getElementById("toTop");
  if (!btn) return;
  window.addEventListener("scroll", () => {
    btn.classList.toggle("show", window.scrollY > 500);
  });
  btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

renderHero();
window.addEventListener("hashchange", router);
router();
wireCoverNav();
wireToTop();