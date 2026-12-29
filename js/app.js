/* ============ 习概精读手记 · 全新交互、手势、命令面板、快捷键 ============ */
function answerObjective(q, key) {
  if (!q || isSubjective(q)) return;
  const running = isExamRunning();
  if (!running && state.records[q.id]) return;

  if (running) {
    const cur = state.exam.answers[q.id];
    if (q.type === "multiple") {
      let arr = Array.isArray(cur) ? cur.slice() : [];
      arr = arr.includes(key) ? arr.filter(k => k !== key) : arr.concat([key]).sort();
      if (arr.length) state.exam.answers[q.id] = arr; else delete state.exam.answers[q.id];
    } else {
      if (cur === key) delete state.exam.answers[q.id]; else state.exam.answers[q.id] = key;
    }
    save(); render(); return;
  }

  /* 精练/错题模式：单选 & 判断 即点即判！ */
  if (q.type === "single" || q.type === "judge") {
    const ok = isCorrectAnswer(q, key);
    state.records[q.id] = { user: key, correct: ok, ts: Date.now() };
    delete state.drafts[q.id];
    save(); render();
    if (ok && state.autoNext) {
      autoNextTimer = setTimeout(() => { autoNextTimer = null; moveQ(1); }, 650);
    }
    return;
  }
  /* 多选题：先实时勾选显示计数，再一键确认 */
  let arr = Array.isArray(state.drafts[q.id]) ? state.drafts[q.id].slice() : [];
  arr = arr.includes(key) ? arr.filter(k => k !== key) : arr.concat([key]).sort();
  if (arr.length) state.drafts[q.id] = arr; else delete state.drafts[q.id];
  save(); render();
}

function submitMulti() {
  const q = BANK_BY_ID[state.currentId];
  if (!q || q.type !== "multiple" || isExamRunning() || state.records[q.id]) return;
  const arr = state.drafts[q.id];
  if (!Array.isArray(arr) || !arr.length) { toast("请至少选择一项"); return; }
  const ok = isCorrectAnswer(q, arr);
  state.records[q.id] = { user: arr.slice(), correct: ok, ts: Date.now() };
  delete state.drafts[q.id];
  save(); render();
  toast(ok ? "全选正确 ✓" : "有漏选或错选，看看标注");
}

function moveQ(delta) {
  const list = getActiveList();
  const idx = list.indexOf(state.currentId);
  const next = idx + delta;
  if (idx < 0 || next < 0 || next >= list.length) return;
  state.currentId = list[next];
  save(); render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function rateFlashcard(val) {
  if (!fcQueue.length) return;
  const id = fcQueue.shift();
  const q = BANK_BY_ID[id];
  if (val === "again") {
    fcQueue.push(id);
    if (q) state.records[id] = { user: isSubjective(q) ? false : null, correct: false, ts: Date.now(), fromFC: true };
    toast("已排回队尾，稍后再背");
  } else if (val === "hard") {
    const pos = Math.min(3, fcQueue.length);
    fcQueue.splice(pos, 0, id);
    toast("已安排 3 张后再次复习");
  } else {
    if (q && isSubjective(q)) state.records[id] = { user: true, correct: true, ts: Date.now(), fromFC: true };
    toast("已牢记 ✓");
  }
  state.fcFlipped = false;
  save(); render();
}

function openCmd() {
  const ov = document.getElementById("cmdOverlay");
  const inp = document.getElementById("cmdInput");
  ov.classList.remove("hidden");
  inp.value = "";
  renderCmdResults("");
  setTimeout(() => inp.focus(), 20);
}
function closeCmd() { document.getElementById("cmdOverlay").classList.add("hidden"); }
function pickCmd(idx) {
  const it = cmdItems[idx]; if (!it) return;
  closeCmd();
  if (it.kind === "cheat") { openCheat(); return; }
  if (it.kind === "type") {
    if (it.type === "discuss") { state.view = "essays"; }
    else { state.view = "practice"; state.filter = it.type; state.currentId = null; }
    save(); render(); return;
  }
  const q = BANK_BY_ID[it.id];
  if (q && q.type === "discuss") { state.view = "essays"; save(); render(); return; }
  state.view = "practice";
  state.filter = "all";
  state.currentId = it.id;
  save(); render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function openCheat() {
  renderCheatBody();
  document.getElementById("cheatOverlay").classList.remove("hidden");
}
function closeCheat() { document.getElementById("cheatOverlay").classList.add("hidden"); }

function exportBackup() {
  const payload = { exportedAt: new Date().toISOString(), bank: "习概精读手记", total: BANK.length, records: state.records, favorites: state.favorites, examHistory: state.examHistory };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "习概精读手记备份_" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("备份已导出");
}
function importBackup(file) {
  const r = new FileReader();
  r.onload = function () {
    try {
      const d = JSON.parse(String(r.result || "{}"));
      if (!d.records && !d.favorites && !d.examHistory) throw new Error("文件缺少刷题记录字段");
      if (!confirm("将用备份文件覆盖当前进度，确认继续吗？")) return;
      const rec = {};
      if (d.records && typeof d.records === "object") Object.keys(d.records).forEach(k => { if (BANK_BY_ID[k]) rec[k] = d.records[k]; });
      state.records = rec;
      state.favorites = Array.isArray(d.favorites) ? d.favorites.filter(id => !!BANK_BY_ID[id]) : [];
      state.examHistory = Array.isArray(d.examHistory) ? d.examHistory.slice(0, 30) : [];
      save(); render(); toast("已恢复备份");
    } catch (e) { toast("导入失败：" + e.message); }
  };
  r.readAsText(file, "utf-8");
}

function handleAct(act, el) {
  const q = BANK_BY_ID[state.currentId];
  switch (act) {
    case "nav":
      drawerOpen = false;
      state.view = el.dataset.view;
      if (state.view === "wrong") state.currentId = null;
      save(); render(); window.scrollTo({ top: 0, behavior: "smooth" });
      break;
    case "start-filter":
      state.view = "practice";
      state.filter = el.dataset.val || "all";
      state.currentId = null;
      save(); render(); window.scrollTo({ top: 0, behavior: "smooth" });
      break;
    case "set-filter":
      state.filter = el.dataset.val || "all";
      state.currentId = null;
      save(); render();
      break;
    case "start-fc":
      state.view = "flashcard";
      state.fcFilter = el.dataset.val || "origWrong";
      resetFlashcardQueue(false);
      save(); render();
      break;
    case "fc-deck":
      state.fcFilter = el.dataset.val;
      resetFlashcardQueue(false);
      save(); render();
      break;
    case "fc-shuffle":
      resetFlashcardQueue(true);
      save(); render(); toast("已洗牌");
      break;
    case "fc-flip":
      state.fcFlipped = !state.fcFlipped;
      save(); render();
      break;
    case "fc-rate": rateFlashcard(el.dataset.val); break;
    case "submit-multi": submitMulti(); break;
    case "peek-hint": if (q) { hintPeek[q.id] = true; render(); } break;
    case "redo":
      if (q) { delete state.records[q.id]; delete state.drafts[q.id]; save(); render(); }
      break;
    case "toggle-fav":
      if (q) {
        const i = state.favorites.indexOf(q.id);
        if (i >= 0) state.favorites.splice(i, 1); else state.favorites.push(q.id);
        save(); render();
      }
      break;
    case "prev": moveQ(-1); break;
    case "next": moveQ(1); break;
    case "set-essay-tab": state.essayTab = el.dataset.val; save(); render(); break;
    case "toggle-blank":
      if (q) {
        if (!clozeOpen[q.id]) clozeOpen[q.id] = {};
        const idx = Number(el.dataset.idx);
        clozeOpen[q.id][idx] = !clozeOpen[q.id][idx];
        render();
      }
      break;
    case "reveal-all-blanks":
      if (q && q.blanks) { clozeOpen[q.id] = {}; q.blanks.forEach((_, i) => { clozeOpen[q.id][i] = true; }); render(); }
      break;
    case "hide-all-blanks":
      if (q) { clozeOpen[q.id] = {}; render(); }
      break;
    case "rate-subj":
      if (q) {
        const ok = el.dataset.val === "1";
        state.records[q.id] = { user: ok, correct: ok, ts: Date.now() };
        save(); render(); toast(ok ? "已标记为掌握 ✓" : "已放入错题本待加强");
      }
      break;
    case "pick-essay": state.essayTopicIdx = Number(el.dataset.idx); save(); render(); break;
    case "copy-essay": {
      const q120 = BANK_BY_ID[120];
      const cur = q120 && q120.essays ? q120.essays.find(e => e.idx === state.essayTopicIdx) : null;
      if (cur) {
        const txt = cur.label + "\n" + cur.prompt + "\n\n" + cur.body;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => toast("已复制本篇范文")).catch(() => toast("请手动选中复制"));
        } else toast("浏览器不支持一键复制，请手动选中");
      }
      break;
    }
    case "exam-count": state.examSettings.count = el.dataset.val; save(); render(); break;
    case "exam-minutes": state.examSettings.minutes = Number(el.dataset.val) || 0; save(); render(); break;
    case "start-exam": startNewExam(); break;
    case "exam-submit": {
      const ex = state.exam; if (!ex) break;
      const u = ex.ids.filter(id => ex.answers[id] === undefined).length;
      if (confirm(u ? "还有 " + u + " 题未作答，确认现在交卷吗？" : "确认交卷并查看分题型得分报告吗？")) finishExam(false);
      break;
    }
    case "exam-reset": state.exam = null; state.examReviewWrongOnly = false; save(); render(); break;
    case "exam-wrong-only": state.examReviewWrongOnly = !state.examReviewWrongOnly; state.currentId = null; save(); render(); break;
    case "toggle-drawer": drawerOpen = !drawerOpen; renderDrawer(); break;
    case "close-drawer": drawerOpen = false; renderDrawer(); break;
    case "drawer-jump":
      drawerOpen = false;
      state.currentId = Number(el.dataset.id);
      if (state.view === "home" || state.view === "flashcard" || state.view === "essays") state.view = "practice";
      save(); render(); window.scrollTo({ top: 0, behavior: "smooth" });
      break;
    case "open-cmd": openCmd(); break;
    case "close-cmd": closeCmd(); break;
    case "cmd-pick": pickCmd(Number(el.dataset.idx)); break;
    case "open-cheat": openCheat(); break;
    case "close-cheat": closeCheat(); break;
    case "cycle-theme": {
      const i = THEME_ORDER.indexOf(state.theme);
      state.theme = THEME_ORDER[(i + 1) % THEME_ORDER.length];
      applyTheme(); save();
      toast({ paper: "已切换：宣纸浅色", sepia: "已切换：暖卷护眼", ink: "已切换：墨夜深色" }[state.theme]);
      break;
    }
    case "export": exportBackup(); break;
    case "import": { const inp = document.getElementById("importFile"); if (inp) { inp.value = ""; inp.click(); } break; }
    case "reset":
      if (confirm("确定清空所有学习进度、错题与模考记录吗？此操作不可撤销。")) {
        const theme = state.theme;
        state = defaultState(); state.theme = theme;
        clozeOpen = {}; hintPeek = {}; fcQueue = []; fcQueueKey = ""; drawerOpen = false;
        save(); render(); toast("已重置全部进度");
      }
      break;
  }
}

(function bootstrap() {
  document.addEventListener("click", e => {
    if (e.target === document.getElementById("cmdOverlay")) { closeCmd(); return; }
    if (e.target === document.getElementById("cheatOverlay")) { closeCheat(); return; }
    const pill = e.target.closest("#navPills .nav-pill");
    if (pill) { drawerOpen = false; state.view = pill.dataset.view; if (state.view === "wrong") state.currentId = null; save(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const actEl = e.target.closest("[data-act]");
    if (actEl && !actEl.disabled) { handleAct(actEl.dataset.act, actEl); return; }
    const opt = e.target.closest(".opt-btn");
    if (opt && !opt.disabled) { const q = BANK_BY_ID[state.currentId]; if (q) answerObjective(q, opt.dataset.opt); }
  });
  document.addEventListener("change", e => {
    if (e.target && e.target.id === "autoNextChk") { state.autoNext = !!e.target.checked; save(); }
  });
  document.addEventListener("input", e => {
    if (e.target && e.target.id === "cmdInput") renderCmdResults(e.target.value);
    if (e.target && e.target.id === "essayDraft") {
      const q = BANK_BY_ID[state.currentId];
      if (q) {
        state.drafts[q.id] = e.target.value; save();
        const cntEl = e.target.parentNode.querySelector(".write-foot span");
        if (cntEl) cntEl.textContent = "已写 " + e.target.value.replace(/\s+/g, "").length + " 字";
      }
    }
  });
  document.getElementById("importFile").addEventListener("change", function () {
    if (this.files && this.files[0]) importBackup(this.files[0]);
  });

  /* 移动端卡片左右滑动切题 */
  let touchStartX = null, touchStartY = null;
  document.addEventListener("touchstart", e => {
    if (!e.touches || e.touches.length !== 1) return;
    if (!e.target.closest("#swipeCard")) { touchStartX = null; return; }
    touchStartX = e.touches[0].clientX; touchStartY = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (touchStartX == null || !e.changedTouches || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    touchStartX = null; touchStartY = null;
    if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      moveQ(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  /* 键盘快捷键 + Ctrl+K 命令面板 */
  document.addEventListener("keydown", e => {
    const cmdOpen = !document.getElementById("cmdOverlay").classList.contains("hidden");
    const cheatOpen = !document.getElementById("cheatOverlay").classList.contains("hidden");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdOpen) closeCmd(); else openCmd();
      return;
    }
    if (e.key === "Escape") {
      if (cmdOpen) { closeCmd(); return; }
      if (cheatOpen) { closeCheat(); return; }
      if (drawerOpen) { drawerOpen = false; renderDrawer(); return; }
      return;
    }
    if (cmdOpen) {
      if (e.key === "ArrowDown") { e.preventDefault(); cmdActive = Math.min(cmdItems.length - 1, cmdActive + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); cmdActive = Math.max(0, cmdActive - 1); }
      else if (e.key === "Enter") { e.preventDefault(); pickCmd(cmdActive); return; }
      else return;
      document.querySelectorAll(".cmd-item").forEach((el, i) => el.classList.toggle("active", i === cmdActive));
      const act = document.querySelector(".cmd-item.active");
      if (act && act.scrollIntoView) act.scrollIntoView({ block: "nearest" });
      return;
    }
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select" || cheatOpen) return;
    if (e.key === "/") { e.preventDefault(); openCmd(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (state.view === "flashcard") {
      if (e.key === " ") { e.preventDefault(); state.fcFlipped = !state.fcFlipped; save(); render(); return; }
      if (state.fcFlipped && ["1", "2", "3"].includes(e.key)) {
        e.preventDefault();
        rateFlashcard({ "1": "again", "2": "hard", "3": "good" }[e.key]);
      }
      return;
    }
    if (!["practice", "exam", "wrong"].includes(state.view)) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); moveQ(-1); return; }
    if (e.key === "ArrowRight") { e.preventDefault(); moveQ(1); return; }
    const k = e.key.toLowerCase();
    const q = BANK_BY_ID[state.currentId]; if (!q) return;
    if (k === "f") { handleAct("toggle-fav", {}); return; }
    if (e.key === "Enter") {
      if (!isExamRunning() && !isSubjective(q) && q.type === "multiple" && !state.records[q.id]) submitMulti();
      else moveQ(1);
      return;
    }
    if (!isSubjective(q)) {
      const idx = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 }[k];
      if (idx != null && q.options[idx] != null) {
        e.preventDefault();
        answerObjective(q, String.fromCharCode(65 + idx));
      }
    }
  });

  window.addEventListener("beforeunload", save);
  window.addEventListener("visibilitychange", () => { if (!document.hidden) tickExam(); });
  render();
  setInterval(tickExam, 500);
})();
