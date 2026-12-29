/* ============ 习概 7天零基础通关手记 · 模拟考场 ============ */
const EXAM_QUOTA = {
  "50": { single: 22, multiple: 14, judge: 14 },
  "20": { single: 10, multiple: 5, judge: 5 }
};
const TRAP_QUESTION_IDS = [9, 15, 19, 21, 25, 30, 46, 49, 57, 58, 59, 63, 65, 67, 69, 73, 78, 83, 87, 94, 95, 103, 104];

function pickExamIds(key) {
  const obj = BANK.filter(q => !isSubjective(q));
  if (key === "objAll") return obj.map(q => q.id);
  if (key === "traps") return shuffle(TRAP_QUESTION_IDS.filter(id => !!BANK_BY_ID[id]));
  if (key === "wrong") return shuffle(wrongIds().filter(id => !isSubjective(BANK_BY_ID[id])));
  const qta = EXAM_QUOTA[key] || EXAM_QUOTA["50"];
  let ids = [];
  ["single", "multiple", "judge"].forEach(t => {
    const grp = shuffle(obj.filter(q => q.type === t).map(q => q.id));
    ids = ids.concat(grp.slice(0, Math.min(qta[t] || 0, grp.length)));
  });
  return shuffle(ids);
}
function startNewExam() {
  const s = state.examSettings || { count: "50", minutes: 45 };
  const ids = pickExamIds(s.count);
  if (!ids.length) { toast("该分组暂无可抽取题目"); return; }
  const now = Date.now(), min = Number(s.minutes) || 0;
  state.exam = {
    ids, answers: {}, startedAt: now, endsAt: min ? now + min * 60000 : null,
    limitMin: min, submitted: false, autoSubmitted: false, result: null
  };
  state.examReviewWrongOnly = false;
  state.currentId = ids[0];
  state.view = "exam";
  save(); render();
  toast("模考已开始，交卷后统一判分");
}
function finishExam(auto) {
  const ex = state.exam; if (!ex || ex.submitted) return;
  const now = Date.now();
  let okCount = 0;
  const breakdown = {};
  ["single", "multiple", "judge"].forEach(t => { breakdown[t] = { total: 0, ok: 0, earned: 0, possible: 0 }; });
  ex.ids.forEach(id => {
    const q = BANK_BY_ID[id];
    const user = ex.answers[id] !== undefined ? ex.answers[id] : null;
    const ok = isCorrectAnswer(q, user);
    if (ok) okCount++;
    state.records[id] = { user, correct: ok, ts: now, fromExam: true };
    if (breakdown[q.type]) {
      breakdown[q.type].total++;
      breakdown[q.type].possible += q.score;
      if (ok) { breakdown[q.type].ok++; breakdown[q.type].earned += q.score; }
    }
  });
  const sc = calcScore(ex.ids, q => ex.answers[q.id] !== undefined ? ex.answers[q.id] : null);
  const pct = sc.possible ? Math.round(sc.earned / sc.possible * 1000) / 10 : 0;
  const elapsed = Math.round((now - ex.startedAt) / 1000);
  const elapsedSec = ex.limitMin ? Math.min(elapsed, ex.limitMin * 60) : elapsed;
  ex.submitted = true; ex.autoSubmitted = !!auto; ex.finishedAt = now;
  ex.result = { okCount, total: ex.ids.length, earned: sc.earned, possible: sc.possible, pct, elapsedSec, breakdown };
  state.examHistory.unshift({ date: now, total: ex.ids.length, correct: okCount, earned: sc.earned, possible: sc.possible, pct, elapsedSec, auto: !!auto });
  state.examHistory = state.examHistory.slice(0, 30);
  state.currentId = ex.ids[0] || null;
  save(); render();
  if (auto) toast("时间已到，已自动交卷");
}
function tickExam() {
  if (!state.exam || state.exam.submitted) return;
  if (state.exam.endsAt && Date.now() >= state.exam.endsAt) { finishExam(true); return; }
  const el = document.getElementById("examClock");
  if (!el) return;
  if (!state.exam.endsAt) { el.textContent = "不限时"; el.classList.remove("urgent"); return; }
  const remain = Math.max(0, Math.ceil((state.exam.endsAt - Date.now()) / 1000));
  el.textContent = fmtClock(remain);
  el.classList.toggle("urgent", remain <= 60);
}
function renderExamLobby() {
  const s = state.examSettings;
  const wObj = wrongIds().filter(id => !isSubjective(BANK_BY_ID[id])).length;
  if (s.count === "wrong" && !wObj) s.count = "50";
  const pill = (act, val, cur, label, sub) =>
    '<button type="button" class="seg-card' + (String(cur) === String(val) ? " active" : "") + '" data-act="' + act + '" data-val="' + val + '"><strong>' + label + "</strong>" + (sub ? "<small>" + sub + "</small>" : "") + "</button>";
  const hist = state.examHistory.length
    ? '<section class="panel hist-panel"><div class="panel-head"><h4>历史模考记录</h4><span>共 ' + state.examHistory.length + " 次</span></div>" +
      '<div class="hist-list">' + state.examHistory.slice(0, 8).map(h => {
        const d = new Date(h.date);
        const dt = (d.getMonth() + 1) + "/" + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
        return '<div class="hist-row"><span>' + dt + "</span><span>" + h.correct + " / " + h.total + ' 题</span><b class="hist-score">' + h.earned + " / " + h.possible + " 分</b><span>" + fmtDuration(h.elapsedSec || 0) + "</span></div>";
      }).join("") + "</div></section>"
    : "";
  return '<section class="wrap-narrow"><div class="view-head"><h2>模拟考场</h2><p>闭卷隐藏答案与提示，交卷后自动生成分题型得分率报告；错题自动收进错题本。</p></div>' +
    '<div class="panel lobby-panel">' +
    '<div class="lobby-label">选择试卷</div><div class="seg-grid">' +
    pill("exam-count", "objAll", s.count, "全部客观 110 题", "220 分 · 完整验收") +
    pill("exam-count", "50", s.count, "仿真抽卷 50 题", "100 分 · 按比例配额") +
    pill("exam-count", "20", s.count, "快速小测 20 题", "40 分 · 约 8 分钟") +
    pill("exam-count", "traps", s.count, "高频陷阱 " + TRAP_QUESTION_IDS.length + " 题", "专练易混与偷换词") +
    (wObj ? pill("exam-count", "wrong", s.count, "我的错题 " + wObj + " 题", "考前清空错题本") : "") +
    '</div><div class="lobby-label">设定时长</div><div class="seg-row">' +
    pill("exam-minutes", "0", s.minutes, "不限时", "") +
    pill("exam-minutes", "20", s.minutes, "20 分钟", "") +
    pill("exam-minutes", "45", s.minutes, "45 分钟", "") +
    pill("exam-minutes", "90", s.minutes, "90 分钟", "") +
    '</div><div class="lobby-cta"><button type="button" class="btn-primary lg" data-act="start-exam">开始闭卷测试 →</button></div></div>' +
    hist + "</section>";
}
function renderExamReport(ex) {
  const r = ex.result || { okCount: 0, total: ex.ids.length, earned: 0, possible: 0, pct: 0, elapsedSec: 0, breakdown: {} };
  const bars = ["single", "multiple", "judge"].filter(t => r.breakdown && r.breakdown[t] && r.breakdown[t].total > 0).map(t => {
    const b = r.breakdown[t];
    const p = b.total ? Math.round(b.ok / b.total * 100) : 0;
    return '<div class="bd-row"><span class="bd-name">' + TYPE_LABEL[t] + '</span><div class="bd-track"><i style="width:' + p + '%"></i></div><span class="bd-num">' + b.ok + "/" + b.total + " · " + p + "%</span></div>";
  }).join("");
  const wrongCnt = ex.ids.filter(id => !isCorrectAnswer(BANK_BY_ID[id], ex.answers[id])).length;
  return '<section class="report-card">' +
    '<div class="report-left"><div class="report-score">' + r.earned + "<small> / " + r.possible + " 分</small></div>" +
    '<div class="report-sub">得分率 <b>' + r.pct + "%</b> · 答对 " + r.okCount + "/" + r.total + " 题 · 用时 " + fmtDuration(r.elapsedSec) + (ex.autoSubmitted ? "（超时自动交卷）" : "") + "</div></div>" +
    '<div class="report-mid">' + bars + "</div>" +
    '<div class="report-actions">' +
    (wrongCnt ? '<button type="button" class="ghost-sm' + (state.examReviewWrongOnly ? " active" : "") + '" data-act="exam-wrong-only">' + (state.examReviewWrongOnly ? "✓ 仅看错题 (" + wrongCnt + ")" : "只看错题 (" + wrongCnt + ")") + "</button>" : "") +
    '<button type="button" class="btn-primary sm" data-act="exam-reset">再考一场</button></div></section>';
}
