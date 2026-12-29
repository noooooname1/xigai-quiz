/* ============ 习概题库手记 · 视图渲染 ============ */
function renderTopbar() {
  const s = stats();
  document.querySelectorAll("#navPills .nav-pill").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === state.view);
  });
  const wc = document.getElementById("navWrongCount"); if (wc) wc.textContent = s.wrong;
  const pf = document.getElementById("topProgressFill"); if (pf) pf.style.width = s.progress + "%";
  applyTheme();
}

function renderHome() {
  const s = stats();
  const r = 46, c = 2 * Math.PI * r;
  const dash = Math.round(c * (1 - s.progress / 100));
  const moduleCards = TYPE_META.map(m => {
    const ts = typeStats(m.key);
    const act = m.key === "discuss" ? 'data-act="nav" data-view="essays"' : 'data-act="start-filter" data-val="' + m.key + '"';
    return '<button type="button" class="mod-card" ' + act + '>' +
      '<div class="mod-top"><span class="mod-name">' + m.label + '</span><span class="mod-range">' + m.range + "</span></div>" +
      '<div class="mod-desc">' + m.desc + "</div>" +
      '<div class="mod-bar"><i style="width:' + ts.pct + '%"></i></div>' +
      '<div class="mod-foot"><span>已掌握 ' + ts.ok + " / " + ts.total + "</span><b>" + ts.pct + "%</b></div></button>";
  }).join("");

  return '<section class="home-wrap">' +
    '<div class="home-hero">' +
      '<div class="hero-copy">' +
        '<div class="eyebrow">习近平新时代中国特色社会主义思想概论</div>' +
        '<h1>题库精读与背诵手记</h1>' +
        '<p>共 120 题（满分 ' + TOTAL_SCORE + ' 分），已重写全部解析与记忆口诀；9 道简答配挖空默背与考场完整版，论述题含全部 5 选题范文。</p>' +
        '<div class="hero-actions">' +
          '<button type="button" class="btn-primary lg" data-act="start-filter" data-val="all">开始刷题 →</button>' +
          '<button type="button" class="btn-outline lg" data-act="nav" data-view="flashcard">3D 闪卡</button>' +
          '<button type="button" class="btn-outline lg" data-act="open-cheat">口诀速查</button>' +
        '</div>' +
      '</div>' +
      '<div class="ring-card">' +
        '<svg viewBox="0 0 112 112" class="ring-svg">' +
          '<circle cx="56" cy="56" r="' + r + '" class="ring-bg"/>' +
          '<circle cx="56" cy="56" r="' + r + '" class="ring-fg" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + dash + '"/>' +
        '</svg>' +
        '<div class="ring-center"><strong>' + s.progress + '%</strong><span>总进度</span></div>' +
        '<div class="ring-meta">' +
          '<div><b>' + s.answered + "</b><span>已做/自评</span></div>" +
          '<div><b>' + s.accuracy + "%</b><span>正确率</span></div>" +
          '<div><b>' + s.fav + "</b><span>已收藏</span></div>" +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="section-label"><span>按题型练习</span><small>支持 1–4 键即点即判 · Ctrl+K 搜索 · 手机左右滑动切题</small></div>' +
    '<div class="mod-grid">' + moduleCards + '</div>' +

    '<div class="quick-row">' +
      '<button type="button" class="qcard" data-act="nav" data-view="exam"><strong>⏱ 模拟考场</strong><span>闭卷抽卷 · 分题型得分报告</span></button>' +
      '<button type="button" class="qcard" data-act="nav" data-view="essays"><strong>✒ 论述 5 篇范文</strong><span>任选 1 题熟读即可</span></button>' +
      '<button type="button" class="qcard" data-act="start-fc" data-val="essay"><strong>🃏 简答闪卡</strong><span>3D 翻转 · 忘了排回队尾</span></button>' +
      '<button type="button" class="qcard" data-act="start-filter" data-val="fav"><strong>★ 我的收藏</strong><span>当前收藏 ' + s.fav + ' 题</span></button>' +
    '</div>' +
    '<p class="data-note">说明：第 111 题答案区原截图衔接处缺失，已按同卷第 78 题及教材第 120 页补齐；进度保存在浏览器本地，可在右侧「题号地图」导出/导入备份。</p>' +
  '</section>';
}

function renderFilterChips() {
  const items = [
    ["all", "全部 120"], ["single", "单选 50"], ["multiple", "多选 30"], ["judge", "判断 30"],
    ["essay", "简答 9"], ["fav", "收藏 " + state.favorites.length]
  ];
  return '<div class="chip-strip">' + items.map(it =>
    '<button type="button" class="fchip' + (state.filter === it[0] ? " active" : "") + '" data-act="set-filter" data-val="' + it[0] + '">' + it[1] + "</button>").join("") + "</div>";
}

function renderInsightBox(q, ok, userDisplay) {
  const title = ok === true ? "回答正确" : (ok === false ? "回答错误" : "参考解析");
  const cls = ok === true ? "is-ok" : (ok === false ? "is-bad" : "is-info");
  return '<div class="insight ' + cls + '">' +
    '<div class="insight-head"><span class="ins-tag">' + (ok === true ? "✓ " : ok === false ? "✗ " : "") + title + "</span>" +
    '<span class="ins-ref">' + esc(q.ref || "") + "</span></div>" +
    (ok === false && userDisplay ? '<div class="ins-line">你的选择：<span class="bad-txt">' + esc(userDisplay) + "</span></div>" : "") +
    '<div class="ins-line">标准答案：<strong class="ok-txt">' + esc(answerText(q)) + "</strong></div>" +
    '<div class="ins-body">' + esc(q.analysis || "") + "</div>" +
    (q.tip ? '<div class="ins-tip"><b>💡 速记：</b>' + esc(q.tip) + "</div>" : "") +
  "</div>";
}

function renderClozeText(q) {
  const blanks = q.blanks || [];
  let html = esc(q.answer);
  const opened = clozeOpen[q.id] || {};
  blanks.forEach((b, i) => {
    const eb = esc(b);
    const pill = opened[i]
      ? '<button type="button" class="blank open" data-act="toggle-blank" data-idx="' + i + '">' + eb + "</button>"
      : '<button type="button" class="blank" data-act="toggle-blank" data-idx="' + i + '" title="点击揭晓">' + ("＿".repeat(Math.min(Math.max(2, b.length), 6))) + "</button>";
    html = html.replace(eb, pill);
  });
  return html.replace(/\n/g, "<br>");
}

function renderSubjectiveCard(q) {
  const tab = state.essayTab || "cloze";
  const rec = state.records[q.id];
  const draft = typeof state.drafts[q.id] === "string" ? state.drafts[q.id] : "";
  const blanks = q.blanks || [];
  const openedCount = Object.keys(clozeOpen[q.id] || {}).filter(k => clozeOpen[q.id][k]).length;

  let body = "";
  if (tab === "cloze") {
    body = '<div class="cloze-tools"><span>点击下划线挖空逐个回忆（已揭晓 ' + openedCount + " / " + blanks.length + "）</span>" +
      '<div><button type="button" class="ghost-xs" data-act="reveal-all-blanks">全部显示</button>' +
      '<button type="button" class="ghost-xs" data-act="hide-all-blanks">重新遮盖</button></div></div>' +
      '<div class="cloze-box">' + renderClozeText(q) + "</div>";
  } else if (tab === "points") {
    body = '<div class="points-box">' + esc(q.answer).replace(/\n/g, "<br>") + "</div>";
  } else if (tab === "full") {
    body = '<div class="full-box">' + esc(q.fullAnswer || q.answer).replace(/\n/g, "<br><br>") + "</div>";
  } else {
    body = '<textarea id="essayDraft" class="write-box" placeholder="合上书在这里试着默写要点（自动保存在本地）…">' + esc(draft) + "</textarea>" +
      '<div class="write-foot"><span>已写 ' + draft.replace(/\s+/g, "").length + " 字</span>" +
      '<button type="button" class="ghost-xs" data-act="set-essay-tab" data-val="points">对照采分点 →</button></div>';
  }
  const tabs = [["cloze", "挖空默背"], ["points", "采分点速背"], ["full", "考场完整版"], ["write", "默写练习"]];
  return '<div class="subj-tabs">' + tabs.map(t =>
    '<button type="button" class="stab' + (tab === t[0] ? " active" : "") + '" data-act="set-essay-tab" data-val="' + t[0] + '">' + t[1] + "</button>").join("") + "</div>" +
    body +
    (q.tip ? '<div class="ins-tip standalone"><b>💡 记忆口诀：</b>' + esc(q.tip) + "</div>" : "") +
    (q.analysis ? '<div class="subj-note"><b>备注：</b>' + esc(q.analysis) + " · " + esc(q.ref || "") + "</div>" : "") +
    '<div class="rate-row">' +
      '<span class="rate-lbl">自评掌握度：</span>' +
      '<button type="button" class="rate-btn bad' + (rec && rec.correct === false ? " active" : "") + '" data-act="rate-subj" data-val="0">✗ 需再背（入错题本）</button>' +
      '<button type="button" class="rate-btn ok' + (rec && rec.correct === true ? " active" : "") + '" data-act="rate-subj" data-val="1">✓ 已掌握</button>' +
    "</div>";
}

function renderObjectiveOptions(q, user, locked) {
  const sel = user == null ? [] : (Array.isArray(user) ? user : [user]);
  const ans = q.answer.split("");
  return '<div class="opt-stack' + (q.type === "judge" ? " judge-grid" : "") + '">' + q.options.map((text, i) => {
    const k = String.fromCharCode(65 + i);
    let cls = "opt-btn" + (q.type === "multiple" ? " is-multi" : "");
    let tag = "";
    const picked = sel.includes(k);
    const right = ans.includes(k);
    if (locked) {
      cls += " locked";
      if (right && picked) { cls += " is-right"; tag = '<span class="opt-tag ok">✓ 选对</span>'; }
      else if (right && !picked) { cls += " is-missed"; tag = '<span class="opt-tag warn">漏选</span>'; }
      else if (!right && picked) { cls += " is-wrong"; tag = '<span class="opt-tag bad">✗ 错选</span>'; }
    } else if (picked) cls += " is-picked";
    return '<button type="button" class="' + cls + '" data-opt="' + k + '"' + (locked ? " disabled" : "") + '>' +
      '<span class="opt-letter">' + k + '</span><span class="opt-copy">' + esc(text) + "</span>" + tag + "</button>";
  }).join("") + "</div>";
}

function renderStudyView() {
  const isExam = state.view === "exam";
  if (isExam && !state.exam) return renderExamLobby();
  const list = getActiveList();
  let topSlot = "";

  if (state.view === "practice") {
    topSlot = '<div class="study-toolbar">' + renderFilterChips() +
      '<label class="switch-wrap" title="答对单选或判断题后 0.65 秒自动跳到下一题"><input type="checkbox" id="autoNextChk"' + (state.autoNext ? " checked" : "") + '><span>答对自动下一题</span></label></div>';
  } else if (state.view === "wrong") {
    topSlot = '<div class="study-toolbar"><div class="toolbar-info"><strong>错题本</strong><span>答对或自评「已掌握」后自动移出 · 当前 ' + wrongIds().length + ' 题</span></div></div>';
  } else if (isExam && !state.exam.submitted) {
    const done = state.exam.ids.filter(id => state.exam.answers[id] !== undefined).length;
    topSlot = '<div class="exam-strip"><span class="es-badge">闭卷模考</span><span class="es-clock" id="examClock">--:--</span>' +
      '<span class="es-prog">已答 <b>' + done + "</b> / " + state.exam.ids.length + '</span><span class="grow"></span>' +
      '<button type="button" class="ghost-xs light" data-act="nav" data-view="home">暂存离开</button>' +
      '<button type="button" class="btn-danger sm" data-act="exam-submit">交卷</button></div>';
  } else if (isExam && state.exam.submitted) {
    topSlot = renderExamReport(state.exam);
  }

  const q = ensureCurrent(list);
  if (!q) {
    const msg = state.view === "wrong"
      ? ["🎉", "错题本是空的", "去刷几道题或做场模考，答错的题会自动收进来。"]
      : (isExam && state.examReviewWrongOnly ? ["✨", "本次模考全对！", "没有任何错题需要复盘。"] : ["📚", "该分组暂无题目", "切换上方筛选标签即可继续。"]);
    return '<section class="study-wrap">' + topSlot + '<div class="empty-card"><div class="empty-ico">' + msg[0] + "</div><h3>" + msg[1] + "</h3><p>" + msg[2] + '</p><button type="button" class="btn-primary sm" data-act="nav" data-view="home">返回总览</button></div></section>';
  }

  const idx = list.indexOf(q.id);
  const running = isExamRunning();
  const isFav = state.favorites.includes(q.id);
  const rec = isExam ? (state.exam.submitted ? { user: state.exam.answers[q.id], correct: isCorrectAnswer(q, state.exam.answers[q.id]) } : null)
                     : (state.records[q.id] || null);
  const user = isExam ? (state.exam.answers[q.id] !== undefined ? state.exam.answers[q.id] : null)
                      : (rec ? rec.user : (state.drafts[q.id] !== undefined ? state.drafts[q.id] : null));
  const locked = isExam ? !!state.exam.submitted : (!!rec && !isSubjective(q));

  let contentHtml = "";
  if (q.type === "discuss") {
    contentHtml = '<div class="discuss-jump"><p>这是一道 5 选 1 开放性论述题，已在「范文」频道备好全部 5 个选题的完整示范。</p>' +
      '<button type="button" class="btn-primary" data-act="nav" data-view="essays">进入论述 5 篇范文 →</button></div>';
  } else if (isSubjective(q)) {
    contentHtml = renderSubjectiveCard(q);
  } else {
    contentHtml = renderObjectiveOptions(q, user, locked);
    if (!running && !locked && q.tip) {
      contentHtml += hintPeek[q.id]
        ? '<div class="ins-tip standalone"><b>💡 提示：</b>' + esc(q.tip) + "</div>"
        : '<div class="peek-row"><button type="button" class="ghost-xs" data-act="peek-hint">💡 看一句提示</button></div>';
    }
    if (!running && !locked && q.type === "multiple") {
      const cnt = Array.isArray(user) ? user.length : 0;
      contentHtml += '<div class="multi-bar"><span class="multi-cnt">已选 <b>' + cnt + '</b> 项（多选题选全后确认）</span>' +
        '<button type="button" class="btn-primary sm" data-act="submit-multi"' + (!cnt ? " disabled" : "") + '>确认判分 (Enter)</button></div>';
    }
    if (running) {
      contentHtml += '<div class="exam-tip-line">闭卷作答中，选择会自动保存；交卷后统一判分。</div>';
    } else if (locked) {
      const disp = Array.isArray(user) ? user.join("") : (user || "未作答");
      contentHtml += renderInsightBox(q, isCorrectAnswer(q, user), disp);
      if (!isExam) contentHtml += '<div class="after-actions"><button type="button" class="ghost-sm" data-act="redo">↻ 再做一次</button></div>';
    }
  }

  return '<section class="study-wrap">' + topSlot +
    '<article class="q-card" id="swipeCard">' +
      '<div class="q-meta">' +
        '<span class="q-type t-' + q.type + '">' + TYPE_LABEL[q.type] + "</span>" +
        '<span class="q-no">第 ' + q.id + " 题</span>" +
        '<span class="q-pts">' + q.score + " 分</span>" +
        (q.topic ? '<span class="q-topic">' + esc(q.topic) + "</span>" : "") +
        '<button type="button" class="star-btn' + (isFav ? " on" : "") + '" data-act="toggle-fav" title="收藏/取消 (F)">' + (isFav ? "★ 已藏" : "☆ 收藏") + "</button>" +
      '</div>' +
      '<h2 class="q-stem">' + esc(q.stem) + "</h2>" +
      contentHtml +
    '</article>' +
    '<div class="study-pager">' +
      '<button type="button" class="pager-btn" data-act="prev"' + (idx <= 0 ? " disabled" : "") + ">← 上一题</button>" +
      '<button type="button" class="pager-mid" data-act="toggle-drawer">' + (idx + 1) + " / " + list.length + " · 题号地图</button>" +
      '<button type="button" class="pager-btn" data-act="next"' + (idx >= list.length - 1 ? " disabled" : "") + ">下一题 →</button>" +
    '</div>' +
    '<div class="kbd-hint">快捷键：1–4 / A–D 作答 · Enter 确认或下一题 · ← → 切题 · F 收藏 · Ctrl+K 搜题</div>' +
  '</section>';
}

function renderFlashcardView() {
  ensureFlashcardQueue();
  const decks = [
    ["essay", "简答题 9"],
    ["wrong", "我的错题 " + wrongIds().length],
    ["fav", "收藏 " + state.favorites.length],
    ["single", "单选题 50"],
    ["multiple", "多选题 30"],
    ["judge", "判断题 30"],
    ["all", "全部 119"]
  ];
  const deckStrip = '<div class="chip-strip center">' + decks.map(d =>
    '<button type="button" class="fchip' + (state.fcFilter === d[0] ? " active" : "") + '" data-act="fc-deck" data-val="' + d[0] + '">' + d[1] + "</button>").join("") +
    '<button type="button" class="fchip" data-act="fc-shuffle" title="洗牌">🔀 洗牌</button></div>';

  if (!fcQueue.length) {
    return '<section class="study-wrap"><div class="view-head center"><h2>3D 闪卡背诵</h2></div>' + deckStrip +
      '<div class="empty-card"><div class="empty-ico">🎯</div><h3>本组闪卡为空</h3><p>切换上方卡组，或做题收藏后再来复习。</p></div></section>';
  }
  const q = BANK_BY_ID[fcQueue[0]];
  const ansHtml = isSubjective(q) ? esc(q.answer).replace(/\n/g, "<br>") : esc(answerText(q));
  return '<section class="study-wrap">' +
    '<div class="view-head center"><h2>3D 闪卡背诵</h2><p>本轮剩余 <b>' + fcQueue.length + "</b> 张 · 点击卡片或按 Space 翻面</p></div>" +
    deckStrip +
    '<div class="fc-scene">' +
      '<div class="fc-card' + (state.fcFlipped ? " flipped" : "") + '" data-act="fc-flip">' +
        '<div class="fc-face fc-front">' +
          '<div class="fc-top"><span class="q-type t-' + q.type + '">' + TYPE_LABEL[q.type] + '</span><span>第 ' + q.id + " 题</span><span>" + esc(q.topic || "") + "</span></div>" +
          '<div class="fc-stem">' + esc(q.stem) + "</div>" +
          (!isSubjective(q) && q.type !== "judge" ? '<div class="fc-opts">' + q.options.map((o, i) => "<div><b>" + String.fromCharCode(65 + i) + ".</b> " + esc(o) + "</div>").join("") + "</div>" : "") +
          '<div class="fc-cta">轻点卡片 / 按空格翻面查看答案</div>' +
        '</div>' +
        '<div class="fc-face fc-back">' +
          '<div class="fc-top"><span class="ins-tag is-ok">标准答案</span><span>' + esc(q.ref || "") + "</span></div>" +
          '<div class="fc-ans">' + ansHtml + "</div>" +
          (q.tip ? '<div class="ins-tip"><b>💡 速记：</b>' + esc(q.tip) + "</div>" : "") +
          '<div class="fc-back-note">' + esc((q.analysis || "").slice(0, 180)) + "</div>" +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="fc-rate">' +
      (state.fcFlipped
        ? '<button type="button" class="rate-btn bad" data-act="fc-rate" data-val="again">忘了 · 排回队尾 (1)</button>' +
          '<button type="button" class="rate-btn warn" data-act="fc-rate" data-val="hard">模糊 · 稍后巩固 (2)</button>' +
          '<button type="button" class="rate-btn ok" data-act="fc-rate" data-val="good">牢记 · 移出本轮 (3)</button>'
        : '<button type="button" class="btn-primary lg" data-act="fc-flip">翻面查看答案 (Space)</button>') +
    '</div></section>';
}

function renderEssaysView() {
  const q120 = BANK_BY_ID[120];
  const essays = (q120 && q120.essays) || [];
  const cur = essays.find(e => e.idx === state.essayTopicIdx) || essays[0];
  if (!cur) return "";
  const tabs = essays.map(e =>
    '<button type="button" class="essay-tab' + (e.idx === cur.idx ? " active" : "") + '" data-act="pick-essay" data-idx="' + e.idx + '">' + esc(e.label) + "</button>").join("");
  const words = cur.body.replace(/\s+/g, "").length;
  return '<section class="essay-wrap">' +
    '<div class="view-head"><h2>第 120 题 · 论述题全 5 选题范文</h2><p>要求从 5 个选题中<strong>任选 1 项</strong>结合自身实际展开论述，下面 5 篇范文供任意挑选。</p></div>' +
    '<div class="essay-tabs">' + tabs + "</div>" +
    '<article class="mag-sheet">' +
      '<div class="mag-kicker">选题 ' + cur.idx + " / 5 · 约 " + words + " 字 · " + esc(cur.structure) + "</div>" +
      '<h3 class="mag-prompt">' + esc(cur.prompt) + "</h3>" +
      '<div class="mag-body">' + cur.body.split("\n\n").map(p => "<p>" + esc(p) + "</p>").join("") + "</div>" +
      '<div class="mag-foot">' +
        '<span class="mag-tip">💡 把文中实践段落替换成你自己的课程、实习或志愿小事即可稳拿高分。</span>' +
        '<button type="button" class="btn-primary sm" data-act="copy-essay">复制本篇范文</button>' +
      '</div>' +
    '</article></section>';
}

function renderDrawer() {
  const mask = document.getElementById("drawerMask");
  const dr = document.getElementById("drawer");
  if (!mask || !dr) return;
  mask.classList.toggle("hidden", !drawerOpen);
  dr.classList.toggle("hidden", !drawerOpen);
  if (!drawerOpen) return;
  const list = getActiveList();
  document.getElementById("drawerSub").textContent = (state.view === "exam" && state.exam ? "当前模考卷 " : "当前列表 ") + list.length + " 题";
  const body = document.getElementById("drawerBody");
  const html = list.map(id => {
    let cls = "dnum";
    if (state.view === "exam" && state.exam) {
      if (!state.exam.submitted) { if (state.exam.answers[id] !== undefined) cls += " done"; }
      else cls += isCorrectAnswer(BANK_BY_ID[id], state.exam.answers[id]) ? " ok" : " bad";
    } else if (state.records[id]) {
      cls += state.records[id].correct ? " ok" : " bad";
    }
    if (id === state.currentId && ["practice", "exam", "wrong"].includes(state.view)) cls += " cur";
    return '<button type="button" class="' + cls + '" data-act="drawer-jump" data-id="' + id + '">' + id +
      (state.favorites.includes(id) ? '<i class="fav-dot"></i>' : "") + "</button>";
  }).join("");
  body.innerHTML = '<div class="d-grid">' + html + '</div><div class="d-legend"><span><i class="lg-ok"></i>正确</span><span><i class="lg-bad"></i>错误</span><span>● 右上红点：收藏</span></div>';
}

function renderCheatBody() {
  const el = document.getElementById("cheatBody");
  if (!el || el.dataset.ready) return;
  el.innerHTML = CHEATSHEET.map(sec =>
    '<div class="cs-card"><div class="cs-head"><strong>' + esc(sec.title) + "</strong><span>" + esc(sec.tag) + "</span></div>" +
    '<div class="cs-rows">' + sec.rows.map(r => '<div class="cs-row"><b>' + esc(r[0]) + "</b><span>" + esc(r[1]) + "</span></div>").join("") + "</div></div>").join("");
  el.dataset.ready = "1";
}

function renderCmdResults(kw) {
  cmdItems = searchAll(kw);
  cmdActive = 0;
  const el = document.getElementById("cmdResults"); if (!el) return;
  if (!cmdItems.length) { el.innerHTML = '<div class="cmd-empty">没有找到匹配内容</div>'; return; }
  el.innerHTML = cmdItems.map((it, i) =>
    '<button type="button" class="cmd-item' + (i === cmdActive ? " active" : "") + '" data-act="cmd-pick" data-idx="' + i + '">' +
      '<span class="cmd-badge">' + esc(it.badge) + "</span>" +
      '<span class="cmd-text"><strong>' + esc(it.title) + "</strong><small>" + esc(it.sub) + "</small></span></button>").join("");
}

function render() {
  if (autoNextTimer) { clearTimeout(autoNextTimer); autoNextTimer = null; }
  renderTopbar();
  const stage = document.getElementById("stage"); if (!stage) return;
  if (state.view === "home") stage.innerHTML = renderHome();
  else if (state.view === "flashcard") stage.innerHTML = renderFlashcardView();
  else if (state.view === "essays") stage.innerHTML = renderEssaysView();
  else stage.innerHTML = renderStudyView();
  renderDrawer();
  tickExam();
  save();
}
