/* ============ 习概题库手记 · 核心状态与逻辑 ============ */
const BANK = (window.QUESTIONS || []).slice().sort((a, b) => a.id - b.id);
const BANK_BY_ID = {};
BANK.forEach(q => { BANK_BY_ID[q.id] = q; });
const CHEATSHEET = window.CHEATSHEET || [];

const STORAGE_KEY = "xigai_clean_v4";
const TYPE_LABEL = { single: "单选题", multiple: "多选题", judge: "判断题", essay: "简答题", discuss: "论述题" };
const TYPE_META = [
  { key: "single", label: "单选题", range: "1–50", desc: "每题 2 分 · 即点即判" },
  { key: "multiple", label: "多选题", range: "51–80", desc: "每题 2 分 · 逐项标漏选/错选" },
  { key: "judge", label: "判断题", range: "81–110", desc: "每题 2 分 · 易错偷换辨析" },
  { key: "essay", label: "简答题", range: "111–119", desc: "每题 10 分 · 挖空 / 完整版" },
  { key: "discuss", label: "论述题", range: "120", desc: "10 分 · 5 个选题完整范文" }
];
const THEME_ORDER = ["paper", "sepia", "ink"];
const THEME_ICON = { paper: "☀️", sepia: "📜", ink: "🌙" };
const TOTAL_SCORE = BANK.reduce((s, q) => s + (Number(q.score) || 0), 0);

function isSubjective(q) { return !!q && (q.type === "essay" || q.type === "discuss"); }
function wrongIds() { return BANK.filter(q => state.records[q.id] && state.records[q.id].correct === false).map(q => q.id); }
function favIds() { return BANK.filter(q => state.favorites.includes(q.id)).map(q => q.id); }

function defaultState() {
  return {
    view: "home",
    theme: "paper",
    filter: "all",
    autoNext: false,
    currentId: 1,
    essayTab: "cloze",
    essayTopicIdx: 1,
    fcFilter: "essay",
    fcFlipped: false,
    records: {},
    favorites: [],
    drafts: {},
    exam: null,
    examHistory: [],
    examSettings: { count: "50", minutes: 45 },
    examReviewWrongOnly: false
  };
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const st = Object.assign(defaultState(), JSON.parse(raw) || {});
    if (!["home", "practice", "flashcard", "exam", "wrong", "essays"].includes(st.view)) st.view = "home";
    if (!THEME_ORDER.includes(st.theme)) st.theme = "paper";
    if (!st.records || typeof st.records !== "object") st.records = {};
    if (!Array.isArray(st.favorites)) st.favorites = [];
    if (!st.drafts || typeof st.drafts !== "object") st.drafts = {};
    if (!Array.isArray(st.examHistory)) st.examHistory = [];
    if (!st.examSettings || typeof st.examSettings !== "object") st.examSettings = { count: "50", minutes: 45 };
    Object.keys(st.records).forEach(k => { if (!BANK_BY_ID[k] || !st.records[k]) delete st.records[k]; });
    if (st.exam && !Array.isArray(st.exam.ids)) st.exam = null;
    return st;
  } catch (e) { return defaultState(); }
}
let state = loadState();
function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {} }

let drawerOpen = false;
let autoNextTimer = null;
let clozeOpen = {};
let hintPeek = {};
let fcQueue = [];
let fcQueueKey = "";
let cmdItems = [];
let cmdActive = 0;

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = String(m).padStart(2, "0"), ss = String(s).padStart(2, "0");
  return h > 0 ? h + ":" + mm + ":" + ss : mm + ":" + ss;
}
function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m > 0 ? m + " 分 " + s + " 秒" : s + " 秒";
}
function toast(msg) {
  const old = document.querySelector(".toast"); if (old) old.remove();
  const el = document.createElement("div"); el.className = "toast"; el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 220); }, 1800);
}
function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
  const btn = document.getElementById("themeBtn");
  if (btn) btn.textContent = THEME_ICON[state.theme] || "☀️";
}
function isCorrectAnswer(q, user) {
  if (isSubjective(q)) return user === true;
  if (user == null) return false;
  if (q.type === "single" || q.type === "judge") return user === q.answer;
  if (q.type === "multiple") {
    if (!Array.isArray(user) || !user.length) return false;
    return user.slice().sort().join("") === q.answer.split("").sort().join("");
  }
  return false;
}
function optIdx(k) { return k.charCodeAt(0) - 65; }
function answerText(q) {
  if (q.type === "single") return q.answer + ". " + q.options[optIdx(q.answer)];
  if (q.type === "judge") return q.answer + "（" + q.options[optIdx(q.answer)] + "）";
  if (q.type === "multiple") return q.answer.split("").map(k => k + ". " + q.options[optionIdxSafe(k)]).join("；");
  return q.answer || "";
}
function optionIdxSafe(k) { return k.charCodeAt(0) - 65; }
function calcScore(ids, getAns) {
  let earned = 0, possible = 0;
  ids.forEach(id => {
    const q = BANK_BY_ID[id]; if (!q) return;
    const pts = Number(q.score) || 0;
    possible += pts;
    if (isCorrectAnswer(q, getAns(q))) earned += pts;
  });
  return { earned: Math.round(earned * 10) / 10, possible: Math.round(possible * 10) / 10 };
}
function stats() {
  const keys = Object.keys(state.records);
  const answered = keys.length;
  const correct = keys.filter(k => state.records[k].correct).length;
  return {
    total: BANK.length, answered, correct,
    wrong: wrongIds().length, fav: state.favorites.length,
    accuracy: answered ? Math.round(correct / answered * 100) : 0,
    progress: BANK.length ? Math.round(answered / BANK.length * 100) : 0
  };
}
function typeStats(type) {
  const list = BANK.filter(q => q.type === type);
  const done = list.filter(q => state.records[q.id]).length;
  const ok = list.filter(q => state.records[q.id] && state.records[q.id].correct).length;
  return { total: list.length, done, ok, pct: list.length ? Math.round(done / list.length * 100) : 0 };
}
function getActiveList() {
  if (state.view === "wrong") {
    const list = wrongIds();
    if (state.currentId != null && BANK_BY_ID[state.currentId] && !list.includes(state.currentId)) {
      return [state.currentId].concat(list);
    }
    return list;
  }
  if (state.view === "exam" && state.exam) {
    if (state.exam.submitted && state.examReviewWrongOnly) {
      return state.exam.ids.filter(id => !isCorrectAnswer(BANK_BY_ID[id], state.exam.answers[id]));
    }
    return state.exam.ids.slice();
  }
  if (state.filter === "all") return BANK.map(q => q.id);
  if (state.filter === "fav") return favIds();
  return BANK.filter(q => q.type === state.filter).map(q => q.id);
}
function ensureCurrent(list) {
  if (!list.length) { state.currentId = null; return null; }
  if (state.currentId == null || !list.includes(state.currentId)) state.currentId = list[0];
  return BANK_BY_ID[state.currentId] || null;
}
function getFlashcardPoolIds(key) {
  if (key === "wrong") return wrongIds();
  if (key === "fav") return favIds();
  if (key === "all") return BANK.filter(q => q.type !== "discuss").map(q => q.id);
  return BANK.filter(q => q.type === key).map(q => q.id);
}
function ensureFlashcardQueue() {
  if (fcQueueKey === state.fcFilter && fcQueue.length) return;
  fcQueue = getFlashcardPoolIds(state.fcFilter).slice();
  fcQueueKey = state.fcFilter;
  state.fcFlipped = false;
}
function resetFlashcardQueue(shuffled) {
  const ids = getFlashcardPoolIds(state.fcFilter);
  fcQueue = shuffled ? shuffle(ids) : ids.slice();
  fcQueueKey = state.fcFilter;
  state.fcFlipped = false;
}
function searchAll(kw) {
  const s = (kw || "").trim().toLowerCase();
  const out = [];
  if (!s) {
    TYPE_META.forEach(m => out.push({ kind: "type", type: m.key, badge: m.range, title: m.label, sub: m.desc }));
    return out;
  }
  BANK.forEach(q => {
    const hay = [q.id, "第" + q.id + "题", q.topic || "", q.ref || "", TYPE_LABEL[q.type], q.stem, (q.options || []).join(" "), q.analysis || "", q.tip || "", q.answer || ""].join(" ").toLowerCase();
    if (hay.includes(s)) out.push({ kind: "q", id: q.id, badge: TYPE_LABEL[q.type], title: "第 " + q.id + " 题 · " + q.stem.slice(0, 44), sub: (q.topic || "") + " · " + (q.ref || "") });
  });
  CHEATSHEET.forEach((sec, idx) => {
    const hay = [sec.title, sec.tag, sec.rows.map(r => r.join(" ")).join(" ")].join(" ").toLowerCase();
    if (hay.includes(s)) out.push({ kind: "cheat", idx, badge: "口诀", title: sec.title, sub: sec.tag });
  });
  return out.slice(0, 30);
}
function isExamRunning() { return state.view === "exam" && state.exam && !state.exam.submitted; }
