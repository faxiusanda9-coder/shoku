"use strict";
const icons = {
  arrow: '<path d="M4 12h16M13 5l7 7-7 7"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  people:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.arrow}</svg>`;
const app = document.getElementById("app");
const key = "shoku-v3";
let saved;
try {
  const current = localStorage.getItem(key);
  // The new recipes change both step order and ingredient amounts.
  saved = current
    ? JSON.parse(current)
    : {
        servings: JSON.parse(
          localStorage.getItem("shoku-v2") ||
            localStorage.getItem("shoku-v1") ||
            "{}",
        )?.servings,
      };
} catch {
  saved = {};
}
const state = {
  filter: "全部",
  query: "",
  homeScroll: 0,
  servings: saved?.servings || {},
  checks: saved?.checks || {},
  progress: saved?.progress || {},
  timer: saved?.timer || null,
  favorites: saved?.favorites || [],
  fridgeQuery: "",
};
let route = { page: "home" },
  toastTimeout,
  wakeLock = null;
const recipeById = (id) => recipes.find((r) => r.id === id);
function save() {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        servings: state.servings,
        checks: state.checks,
        progress: state.progress,
        timer: state.timer,
        favorites: state.favorites,
      }),
    );
  } catch {}
}
function count(r) {
  const n = Number(state.servings[r.id]);
  return Number.isFinite(n) ? Math.max(1, Math.min(6, n)) : 2;
}
function quantity(r, i) {
  if (i.amount === null) return i.unit;
  const amount = (i.amount * count(r)) / 2;
  const whole = Math.floor(amount);
  const part = amount - whole;
  const fractions = {
    0.125: "⅛",
    0.25: "¼",
    0.375: "⅜",
    0.5: "½",
    0.625: "⅝",
    0.75: "¾",
    0.875: "⅞",
  };
  const label = fractions[part]
    ? (whole || "") + fractions[part]
    : Number(amount.toFixed(2));
  return label + " " + i.unit;
}
function references(r) {
  return `<details class="references"><summary>出处与用时</summary>
 <p>${r.popularity}（检索快照）</p><p>${r.timing}</p><p>${r.note}</p>
 <p>按两人份估时。调整人数只换算用量，多锅分炒需另留时间。</p>
 <ul>${r.sources.map(([label, url]) => `<li><a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join("")}</ul>
 <small>食帖改编 · 已对照公开菜谱，尚未实际试做</small></details>`;
}
function stepIngredients(r, step) {
  return step.uses
    .map((key) => {
      const i = r.ingredients.find((item) => item.key === key);
      const shared =
        r.steps.filter((other) => other.uses.includes(key)).length > 1;
      return i.name + " " + (shared ? "共 " : "") + quantity(r, i);
    })
    .join("、");
}
function reminder(timer) {
  const step = recipeById(timer.recipeId).steps[timer.step];
  return step.alert;
}
function photo(r, loading = "eager", decorative = false) {
  return `<img src="./assets/${r.id}.webp" alt="${decorative ? "" : r.alt}" loading="${loading}">`;
}

function parse() {
  const parts = location.hash.replace(/^#\/?/, "").split("/");
  const r = recipeById(parts[1]);
  if (["catalog", "fridge", "favorites"].includes(parts[0]))
    return { page: parts[0] };
  if (parts[0] === "issue" && issues.some((issue) => issue.id === parts[1]))
    return { page: "issue", id: parts[1] };
  if (["recipe", "cook", "done"].includes(parts[0]) && r)
    return {
      page: parts[0],
      id: r.id,
      step: Math.max(
        0,
        Math.min(r.steps.length - 1, Math.floor(Number(parts[2])) || 0),
      ),
    };
  return { page: "home" };
}
function go(hash) {
  if (route.page === "home") state.homeScroll = scrollY;
  if (location.hash === hash) render();
  else location.hash = hash;
}
function toast(text) {
  clearTimeout(toastTimeout);
  const el = document.getElementById("toast");
  el.textContent = text;
  el.classList.add("visible");
  toastTimeout = setTimeout(() => el.classList.remove("visible"), 3200);
}

const brand = '<img class="logo" src="./assets/logo.webp" alt="SHOKU">';
const tabs = [
  ["home", "餐桌"],
  ["catalog", "图鉴"],
  ["fridge", "冰箱"],
  ["favorites", "收藏"],
];
const ingredients = [
  ["鸡蛋", "鸡蛋"],
  ["番茄", "番茄|西红柿"],
  ["土豆", "土豆|马铃薯"],
  ["鸡翅", "鸡翅"],
  ["猪肉", "五花肉|里脊肉|肉末|猪肉"],
  ["排骨", "排骨|小排"],
  ["豆腐", "豆腐"],
  ["茄子", "茄子"],
  ["青椒", "青椒"],
  ["包菜", "包菜"],
  ["黄瓜", "黄瓜"],
  ["生菜", "生菜"],
  ["大虾", "大虾|鲜虾"],
  ["玉米", "玉米"],
  ["米饭", "米饭"],
  ["挂面", "面条|挂面|细面"],
  ["葱", "小葱|香葱"],
  ["紫菜", "紫菜"],
  ["四季豆", "四季豆"],
  ["牛腩", "牛腩"],
];
const issues = [
  {
    id: "quick",
    title: "今晚二十分钟",
    ids: ["tomato", "potato", "cabbage", "soup"],
    theme: "peach",
  },
  {
    id: "weekend",
    title: "周末慢慢炖",
    ids: ["hongshao", "beef", "corn", "ribs"],
    theme: "green",
  },
  {
    id: "noodlenight",
    title: "一碗饭，一碗面",
    ids: ["noodles", "rice", "pancake", "seaweed"],
    theme: "blue",
  },
];
const menus = [
  ["tomato", "wings", "potato"],
  ["lettuce", "ribs", "corn"],
  ["cabbage", "steam", "custard"],
  ["cucumber", "kung", "rice"],
  ["three", "beef", "soup"],
  ["potatoegg", "twice", "seaweed"],
  ["tofu", "shrimp", "noodles"],
  ["beans", "hongshao", "pancake"],
  ["eggplant", "sweet", "pepper"],
  ["mapo", "braisewings", "fishpork"],
];
let tableOffset = 0;
let swapSeed = 0;
let todayMenu = [];
let menuDay = null;
let fridgeOpen = false;
const pantry = new Set();
const recipeGrid = (list) =>
  `<div class="recipe-grid">${list.map(plate).join("")}</div>`;
function nav() {
  return `<nav class="book-nav" aria-label="主导航">${tabs.map(([page, label]) => `<a href="#${page}" ${route.page === page ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
}
function plate(r) {
  const progress = state.progress[r.id];
  return `<button class="plate ${r.id}" data-recipe="${r.id}">
 ${photo(r, "lazy", true)}
 <span class="caption"><b>${r.name}</b>
 <span>${Number.isInteger(progress) ? "已到第 " + (progress + 1) + " 步" : "约 " + r.time + " 分钟"}</span></span></button>`;
}
function dateIndex() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts();
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return Math.floor(
    Date.UTC(get("year"), get("month") - 1, get("day")) / 86400000,
  );
}
function dailyMenu() {
  return menus[(dateIndex() + tableOffset) % menus.length].map(recipeById);
}
function tablePlates() {
  return todayMenu
    .map(
      (r, index) => `<div class="place">${plate(r)}
 <button class="swap" data-slot="${index}" aria-label="换掉${r.name}">换一道</button></div>`,
    )
    .join("");
}
function isLate() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(),
  );
  return hour >= 23 || hour < 6;
}
function home() {
  document.title = "SHOKU 食帖";
  const day = dateIndex();
  if (menuDay !== day) {
    menuDay = day;
    tableOffset = 0;
    todayMenu = dailyMenu();
  }
  app.innerHTML = `<main id="main">
 <section class="table" aria-label="今日餐桌">
 <header class="mast"><h1>食帖</h1>${brand}${nav()}</header>
 ${timerBanner()}
 <div class="plates">${tablePlates()}</div>
 <div class="cloth"><button class="cat" data-action="surprise" aria-label="让小猫换一桌菜"><span>换一桌</span><img src="./assets/${isLate() ? "sleepcat" : "cat"}.webp" alt=""></button></div>
 </section>
 <div class="features">${issues
   .map(
     (issue) => `<section class="feature ${issue.theme}">
 <div class="feature-title"><h2>${issue.title}</h2><a href="#issue/${issue.id}">翻开特辑</a></div>
 ${recipeGrid(issue.ids.map(recipeById))}
 </section>`,
   )
   .join("")}</div></main>`;
}
function bookPage(title, content) {
  document.title = title + " · SHOKU 食帖";
  app.innerHTML = `<main id="main" class="book-page"><header class="book-header"><a class="book-brand" href="#home">食帖</a>${nav()}</header>${timerBanner()}<h1>${title}</h1>${content}</main>`;
}
function searchBox(id, placeholder) {
  return `<label class="search">${icon("search")}<input type="search" id="${id}" placeholder="${placeholder}" aria-label="${placeholder}"></label>`;
}
function catalog() {
  const categories = ["全部", "快手菜", "荤菜", "素菜", "汤羹", "主食"];
  bookPage(
    "家常菜图鉴",
    `${searchBox("search-input", "搜菜名或食材")}
 <nav class="index-tabs" aria-label="按类别筛选">${categories.map((c) => `<button data-filter="${c}" aria-pressed="${state.filter === c}">${c}</button>`).join("")}</nav>
 <section id="home-content" aria-label="菜谱"></section>
 <details class="references library-notes"><summary>选菜依据</summary><p>首批 30 道取自国内家常菜谱，按下厨房单篇菜谱可查的跟做人数选取，同时覆盖快手菜、荤素、汤羹和主食。每道菜的「出处与用时」有原方、对照来源和改编说明。</p><p>人气来自检索时可见的页面快照，各篇统计时间可能不同。</p></details>`,
  );
  document.querySelector("#search-input").value = state.query;
  homeResults();
}
function matches(r, query) {
  return [r.name, ...r.aliases, ...r.ingredients.map((i) => i.name)].some(
    (name) => name.includes(query),
  );
}
function homeResults() {
  const query = state.query.trim();
  const list = recipes.filter(
    (r) =>
      (state.filter === "全部" || r.category.includes(state.filter)) &&
      matches(r, query),
  );
  document.querySelector("#home-content").innerHTML = list.length
    ? `<p class="result-count" role="status">${list.length} 道菜</p>${recipeGrid(list)}`
    : '<p role="status">没找到这道菜或食材。</p><button class="reset-filter" data-action="clear-search">清除筛选</button>';
}
function showIssue(id) {
  const issue = issues.find((entry) => entry.id === id);
  bookPage(
    issue.title,
    `<div class="issue-sheet ${issue.theme}">${recipeGrid(issue.ids.map(recipeById))}</div>`,
  );
}
function favorites() {
  const list = recipes.filter((r) => state.favorites.includes(r.id));
  bookPage(
    "我的收藏",
    `<div class="saved-book"><img src="./assets/bookcat.webp" alt="">${list.length ? recipeGrid(list) : '<div><p>收藏的菜谱会放在这里。</p><a href="#catalog">去翻图鉴</a></div>'}</div>`,
  );
}
function kitchen() {
  bookPage(
    "看看冰箱里有什么",
    `<div class="kitchen">
 <section class="pantry" aria-label="我有的食材">
 ${
   fridgeOpen
     ? `<div class="fridge-inside"><button class="close-fridge" data-action="close-fridge">关冰箱</button><div class="shelves">${ingredients.map(([name]) => `<button data-pantry="${name}" aria-pressed="${pantry.has(name)}">${name}</button>`).join("")}</div></div>`
     : '<button class="fridge-door" data-action="open-fridge"><img src="./assets/fridge.webp" alt=""><span>打开冰箱</span></button>'
 }</section>
 <section class="pantry-results">${searchBox("fridge-search", "也可以搜菜名或食材")}<div id="matches"></div></section></div>`,
  );
  document.querySelector("#fridge-search").value = state.fridgeQuery;
  kitchenResults();
}
function kitchenResults() {
  const query = state.fridgeQuery.trim();
  const target = document.querySelector("#matches");
  if (!pantry.size && !query) {
    target.innerHTML = "<p>选几样手边的食材，看看能搭出什么菜。</p>";
    return;
  }
  const chosen = ingredients.filter(([name]) => pantry.has(name));
  const list = recipes
    .filter((r) => matches(r, query))
    .map((r) => {
      const matched = chosen.filter(([, keywords]) =>
        keywords
          .split("|")
          .some((word) => r.ingredients.some((i) => i.name.includes(word))),
      );
      return { r, matched: matched.map(([name]) => name) };
    })
    .filter(({ matched }) => !pantry.size || matched.length)
    .sort((a, b) => b.matched.length - a.matched.length);
  target.innerHTML = list.length
    ? `<p class="result-count" role="status">${list.length} 道菜${pantry.size ? " · 按已选食材匹配" : " "}</p>
 <ul class="match-list">${list.map(({ r, matched }) => `<li>${plate(r)}${matched.length ? `<p>已有 ${matched.join("、")}</p>` : ""}</li>`).join("")}</ul>
 ${pantry.size ? '<p class="pantry-note">完整用料请查看菜谱。</p>' : ""}`
    : '<p role="status">没有匹配的菜。</p>';
}
function fromRecipe() {
  go("#" + (state.origin || "catalog"));
}

function detail(r) {
  document.title = r.name + " · SHOKU 食帖";
  const checks = state.checks[r.id] || {};
  const resume = Number.isInteger(state.progress[r.id]);
  const n = r.ingredients.filter((i) => checks[i.key]).length;
  app.innerHTML = `<main class="spread ${r.id}" id="main">
 <div class="still">${photo(r)}<button class="back" data-action="back-library">${icon("back")}${tabs.find(([page]) => page === state.origin)?.[1] || "图鉴"}</button></div>
 <article>${timerBanner()}
 <div class="meta">约 ${r.time} 分钟 · ${r.steps.length} 步 · 两人份参考</div><h1>${r.name}</h1>
 <button class="bookmark" data-action="bookmark" aria-pressed="${state.favorites.includes(r.id)}">${state.favorites.includes(r.id) ? "♥ 已收藏" : "♡ 收藏"}</button>
 <header><h2>食材 <small id="check-progress" aria-live="polite">${n} / ${r.ingredients.length}</small></h2>
 <div class="servings">${[-1, 1].map((d) => `<button data-serving="${d}" aria-label="${d < 0 ? "减少" : "增加"}一人份" ${count(r) === (d < 0 ? 1 : 6) ? "disabled" : ""}>${icon(d < 0 ? "minus" : "plus")}</button>`).join(`<output aria-live="polite">${count(r)} 人份</output>`)}</div></header>
 ${r.ingredients.map((i) => `<label class="ingredient"><input type="checkbox" data-ingredient="${i.key}" ${checks[i.key] ? "checked" : ""}><span>${i.name}${i.optional ? "（可选）" : ""}</span><span>${quantity(r, i)}</span></label>`).join("")}
 <details class="overview"><summary>做法 · ${r.steps.length} 步</summary><ol>${r.steps.map((step) => `<li><b>${step.title}</b> · ${step.time}<p>${step.body.join("")}</p></li>`).join("")}</ol></details><p class="prep">${r.prep}</p>${references(r)}
 <footer><button class="primary" data-action="start">${resume ? "继续第 " + (state.progress[r.id] + 1) + " 步" : "开始做菜"}</button>
 ${resume ? '<button data-action="restart">从头开始</button>' : ""}</footer></article></main>`;
}
function cook(r) {
  const s = r.steps[route.step];
  document.title = s.title + " · " + r.name;
  state.progress[r.id] = route.step;
  save();
  app.innerHTML = `<main id="main" class="cook">
 <header><button data-action="exit-cook">${icon("back")}${r.name}</button><nav class="steps" aria-label="切换步骤">${r.steps.map((step, index) => `<button data-step="${index}" aria-label="第 ${index + 1} 步 · ${step.title}" aria-current="${index === route.step ? "step" : "false"}">${index + 1}</button>`).join("")}</nav></header>
 ${timerBanner()}
 <section>
 <div class="meta">${s.type} · ${s.time}</div>
 <h1>${s.title}</h1>

 ${s.body.map((p) => `<p>${p}</p>`).join("")}
 ${timerUI(s)}
 <details><summary>用料与技巧</summary>${stepIngredients(r, s)}<p>${s.tip}</p></details>
 </section>
 <footer><button data-action="prev" ${route.step === 0 ? "disabled" : ""}>上一步</button>
 <button class="primary" data-action="next">${route.step === r.steps.length - 1 ? "完成" : "下一步"}</button></footer></main>`;
  acquireWakeLock();
}
function done(r) {
  document.title = r.name + " · 完成";
  app.innerHTML = `<main id="main" class="finish">${timerBanner()}<div class="served">${photo(r)}</div><div class="copy"><div class="meta">${r.name}</div><h1>开饭了</h1><footer><button class="primary" data-action="home">全部菜谱</button><button data-action="back-detail">回看做法</button></footer></div></main>`;
}

function leftSeconds(t = state.timer) {
  if (!t) return 0;
  return t.running
    ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000))
    : t.remaining;
}
function timeText(s) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
function currentTimer() {
  const t = state.timer;
  return (
    t &&
    route.page === "cook" &&
    t.recipeId === route.id &&
    t.step === route.step
  );
}
function timerUI(step) {
  if (!step.seconds) return "";
  if (currentTimer()) {
    const t = state.timer;
    return `<div class="timer-panel"><img class="timer-cat" src="./assets/timercat.webp" alt=""><div><div class="timer-value" data-timer-value>${timeText(leftSeconds())}</div><p class="timer-status" data-timer-status>${leftSeconds() === 0 ? reminder(t) : t.running ? "正在计时" : "已暂停"}</p></div><div class="timer-controls"><button data-action="timer-reset">重置</button><button class="timer-toggle" data-action="timer-toggle" data-timer-toggle>${leftSeconds() === 0 ? "再计一次" : t.running ? "暂停" : "继续"}</button></div></div>`;
  }
  return `<button class="timer-start" data-action="timer-start"><span>${icon("clock")}${step.clock}计时</span><b>${timeText(step.seconds)}</b></button>`;
}
function timerBanner() {
  const t = state.timer;
  if (!t || currentTimer() || leftSeconds() === 0) return "";
  const r = recipeById(t.recipeId);
  if (!r) return "";
  return `<button class="timer-banner" data-action="timer-return"><span>${r.name} · 第 ${t.step + 1} 步${t.running ? "计时中" : "计时已暂停"}</span><span data-timer-value>${timeText(leftSeconds())}</span></button>`;
}

async function acquireWakeLock() {
  if (
    wakeLock ||
    !("wakeLock" in navigator) ||
    document.visibilityState !== "visible"
  )
    return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {}
}
async function releaseWakeLock() {
  if (wakeLock) {
    try {
      await wakeLock.release();
    } catch {}
    wakeLock = null;
  }
}
function render({ keepScroll = false } = {}) {
  const old = scrollY;
  route = parse();
  const r = recipeById(route.id);
  if (route.page === "home") home();
  else if (route.page === "catalog") catalog();
  else if (route.page === "fridge") kitchen();
  else if (route.page === "favorites") favorites();
  else if (route.page === "issue") showIssue(route.id);
  else if (route.page === "recipe") detail(r);
  else if (route.page === "cook") cook(r);
  else done(r);
  if (route.page !== "cook") releaseWakeLock();
  window.scrollTo({
    top: keepScroll ? old : route.page === "home" ? state.homeScroll : 0,
    behavior: "instant",
  });
}
function startTimer() {
  const r = recipeById(route.id),
    s = r.steps[route.step];
  if (!s.seconds) return;
  state.timer = {
    recipeId: r.id,
    step: route.step,
    duration: s.seconds,
    remaining: s.seconds,
    endAt: Date.now() + s.seconds * 1000,
    running: true,
    notified: false,
  };
  save();
  render({ keepScroll: true });
}
app.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const r = recipeById(route.id);
  if (button.dataset.action === "surprise") {
    tableOffset += 1;
    todayMenu = dailyMenu();
    document.querySelector(".plates").innerHTML = tablePlates();
    return;
  }
  if (button.hasAttribute("data-slot")) {
    const slot = Number(button.dataset.slot);
    const current = todayMenu[slot];
    const pool = recipes.filter(
      (candidate) =>
        !todayMenu.includes(candidate) &&
        candidate.category.some((category) =>
          current.category.includes(category),
        ),
    );
    const eligible = pool.length
      ? pool
      : recipes.filter((candidate) => !todayMenu.includes(candidate));
    todayMenu[slot] = eligible[swapSeed++ % eligible.length];
    document.querySelector(".plates").innerHTML = tablePlates();
    document
      .querySelector('[data-slot="' + slot + '"]')
      .focus({ preventScroll: true });
    return;
  }
  if (button.dataset.pantry) {
    const name = button.dataset.pantry;
    if (pantry.has(name)) pantry.delete(name);
    else pantry.add(name);
    button.setAttribute("aria-pressed", pantry.has(name));
    kitchenResults();
    return;
  }
  if (button.hasAttribute("data-step")) {
    go("#cook/" + r.id + "/" + button.dataset.step);
    return;
  }
  if (button.dataset.recipe) {
    state.origin = route.page === "issue" ? "issue/" + route.id : route.page;
    go("#recipe/" + button.dataset.recipe);
    return;
  }
  if (button.dataset.filter) {
    state.filter = button.dataset.filter;
    document
      .querySelectorAll("[data-filter]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.filter === state.filter),
      );
    homeResults();
    return;
  }
  if (button.dataset.serving) {
    const y = scrollY;
    const delta = Number(button.dataset.serving);
    state.servings[r.id] = Math.max(1, Math.min(6, count(r) + delta));
    state.checks[r.id] = {};
    save();
    detail(r);
    window.scrollTo({ top: y, behavior: "instant" });
    document
      .querySelector(`[data-serving="${delta}"]`)
      ?.focus({ preventScroll: true });
    return;
  }
  const action = button.dataset.action;
  switch (action) {
    case "home":
      go("#");
      break;
    case "back-library":
      fromRecipe();
      break;
    case "bookmark": {
      const saved = state.favorites.includes(r.id);
      state.favorites = saved
        ? state.favorites.filter((id) => id !== r.id)
        : [...state.favorites, r.id];
      save();
      button.setAttribute("aria-pressed", !saved);
      button.textContent = saved ? "♡ 收藏" : "♥ 已收藏";
      break;
    }
    case "open-fridge":
    case "close-fridge":
      fridgeOpen = action === "open-fridge";
      kitchen();
      document
        .querySelector(fridgeOpen ? ".close-fridge" : ".fridge-door")
        .focus();
      break;
    case "clear-search":
      state.query = "";
      document.querySelector("#search-input").value = "";
      document.querySelector('[data-filter="全部"]').click();
      break;
    case "start":
      go(`#cook/${r.id}/${state.progress[r.id] ?? 0}`);
      break;
    case "restart":
      state.progress[r.id] = 0;
      if (state.timer?.recipeId === r.id) state.timer = null;
      save();
      go(`#cook/${r.id}/0`);
      break;
    case "exit-cook":
      go(`#recipe/${r.id}`);
      break;
    case "back-detail":
      go(`#recipe/${r.id}`);
      break;
    case "prev":
      if (route.step > 0) go(`#cook/${r.id}/${route.step - 1}`);
      break;
    case "next":
      if (route.step < r.steps.length - 1)
        go(`#cook/${r.id}/${route.step + 1}`);
      else {
        delete state.progress[r.id];
        if (state.timer?.recipeId === r.id) state.timer = null;
        save();
        go(`#done/${r.id}`);
      }
      break;
    case "timer-start":
      if (state.timer && leftSeconds() > 0 && !currentTimer())
        document.getElementById("confirm-dialog").showModal();
      else startTimer();
      break;
    case "timer-toggle":
      if (!state.timer) break;
      if (leftSeconds() === 0) {
        startTimer();
        break;
      }
      if (state.timer.running) {
        state.timer.remaining = leftSeconds();
        state.timer.running = false;
      } else {
        state.timer.endAt = Date.now() + state.timer.remaining * 1000;
        state.timer.running = true;
      }
      save();
      render({ keepScroll: true });
      break;
    case "timer-reset":
      state.timer = null;
      save();
      render({ keepScroll: true });
      break;
    case "timer-return":
      if (state.timer) go(`#cook/${state.timer.recipeId}/${state.timer.step}`);
      break;
  }
});
app.addEventListener("input", (e) => {
  if (e.target.id === "search-input") {
    state.query = e.target.value;
    homeResults();
  }
  if (e.target.id === "fridge-search") {
    state.fridgeQuery = e.target.value;
    kitchenResults();
  }
});
app.addEventListener("change", (e) => {
  const k = e.target.dataset.ingredient;
  if (k) {
    const r = recipeById(route.id);
    state.checks[r.id] ??= {};
    state.checks[r.id][k] = e.target.checked;
    save();
    const n = r.ingredients.filter((i) => state.checks[r.id][i.key]).length;
    document.getElementById("check-progress").textContent =
      `${n} / ${r.ingredients.length}`;
  }
});
document
  .getElementById("dialog-cancel")
  .addEventListener("click", () =>
    document.getElementById("confirm-dialog").close(),
  );
document.getElementById("dialog-confirm").addEventListener("click", () => {
  document.getElementById("confirm-dialog").close();
  startTimer();
});
function tick() {
  const t = state.timer;
  if (!t) return;
  const remaining = leftSeconds();
  document
    .querySelectorAll("[data-timer-value]")
    .forEach((el) => (el.textContent = timeText(remaining)));
  if (remaining === 0 && !t.notified) {
    t.running = false;
    t.remaining = 0;
    t.notified = true;
    save();
    const r = recipeById(t.recipeId);
    toast(reminder(t));
    if (currentTimer()) {
      document.querySelector("[data-timer-status]").textContent = reminder(t);
      document.querySelector("[data-timer-toggle]").textContent = "再计一次";
    }
    const banner = document.querySelector(".timer-banner span:first-child");
    if (banner) banner.textContent = `${r.name} · 第 ${t.step + 1} 步计时结束`;
    if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
  }
}
setInterval(tick, 250);
document.addEventListener("visibilitychange", () => {
  tick();
  if (document.visibilityState === "visible" && route.page === "cook")
    acquireWakeLock();
});
document.querySelector(".skip-link").addEventListener("click", (e) => {
  e.preventDefault();
  const main = document.getElementById("main");
  if (main) {
    main.tabIndex = -1;
    main.focus();
    main.scrollIntoView();
  }
});
window.addEventListener("hashchange", () => render());
render();
tick();
