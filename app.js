/* 旻軒的英文單字練習室 - 遊戲主程式 */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG;
  var P = CFG.STORAGE_PREFIX;
  var REG = window.VocabRegistry;
  var SYN = window.VocabSynonyms;
  var LB = window.LeaderboardManager;
  var AU = window.ArcadeAudio;
  var FX = window.ArcadeFX;

  var KEYS = {
    PREFS: P + "prefs", STATS: P + "stats", PICKED: P + "picked", LISTS: P + "lists",
    CUSTOM: P + "custom", BEST: P + "best", ADMIN: P + "admin_session"
  };

  var DIFF_NAME = { easy: "簡單", medium: "中等", hard: "困難" };
  var VOCAB_PAGE_SIZE = 50;

  // ------------------------------------------------------------ 工具
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function load(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function toast(msg, bad) {
    var box = $("toastContainer");
    var el = document.createElement("div");
    el.className = "toast" + (bad ? " bad" : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 2600);
  }
  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ------------------------------------------------------------ 狀態
  var prefs = Object.assign({
    mode: "challenge", roundSize: 10, difficulty: "medium", levels: ["jh1"],
    topics: [], pos: [], source: "filter", autoSpeak: false, playerName: ""
  }, load(KEYS.PREFS, {}));
  var stats = load(KEYS.STATS, {});
  var picked = new Set(load(KEYS.PICKED, []));
  var savedLists = load(KEYS.LISTS, []);
  var customWords = load(KEYS.CUSTOM, []);
  var best = load(KEYS.BEST, { score: 0 });
  var allWords = [];
  var wordById = {};
  var isAdmin = false;
  try { isAdmin = sessionStorage.getItem(KEYS.ADMIN) === "1"; } catch (e) {}

  var game = null;
  var vocabPage = 1;
  var vocabFiltered = [];

  function savePrefs() { save(KEYS.PREFS, prefs); }
  function saveStats() { save(KEYS.STATS, stats); }
  function savePicked() { save(KEYS.PICKED, Array.from(picked)); }

  function rebuildWords() {
    allWords = REG.getAllBuiltInWords().concat(customWords);
    wordById = {};
    allWords.forEach(function (w) { wordById[w.id] = w; });
    // 清理已不存在的勾選
    picked.forEach(function (id) { if (!wordById[id]) picked.delete(id); });
  }

  // ------------------------------------------------------------ 提示字母產生
  function generateClueIndices(word, difficulty) {
    var idx = [];
    for (var i = 0; i < word.length; i++) if (/[A-Za-z]/.test(word[i])) idx.push(i);
    var L = idx.length;
    var set = new Set();
    if (difficulty === "hard" || L <= 1) return set;
    set.add(idx[0]);
    if (L === 2) return set;
    set.add(idx[L - 1]);
    if (difficulty === "medium" || L === 3) return set;
    var middle = idx.slice(1, L - 1);
    var k = L === 4 ? 1 : Math.max(1, Math.min(L - 3, Math.round((L - 2) * 0.35)));
    shuffle(middle).slice(0, k).forEach(function (m) { set.add(m); });
    return set;
  }

  // ------------------------------------------------------------ 題庫篩選
  function getPool() {
    var src = prefs.source;
    if (src === "picked") return allWords.filter(function (w) { return picked.has(w.id); });
    if (src === "wrong") return allWords.filter(function (w) { return stats[w.id] && stats[w.id].review; });
    var lv = new Set(prefs.levels);
    var tp = new Set(prefs.topics);
    var ps = new Set(prefs.pos);
    return allWords.filter(function (w) {
      if (!lv.has(w.level)) return false;
      if (tp.size && !tp.has(w.topic)) return false;
      if (ps.size && !ps.has(w.pos)) return false;
      return true;
    });
  }

  function scopeLabel() {
    if (prefs.source === "picked") return "勾選清單";
    if (prefs.source === "wrong") return "錯題本";
    var names = prefs.levels.map(function (id) { var l = REG.getLevelById(id); return l ? l.name : id; });
    return names.join("+") || "—";
  }

  // ------------------------------------------------------------ 頂部統計
  function renderStats() {
    var c = 0, w = 0, review = 0;
    Object.keys(stats).forEach(function (id) {
      c += stats[id].c || 0; w += stats[id].w || 0;
      if (stats[id].review && wordById[id]) review++;
    });
    $("statBest").textContent = String(best.score || 0);
    $("statWrongBook").textContent = String(review);
    $("statCorrect").textContent = String(c);
    $("statAccuracy").textContent = (c + w) ? Math.round(c / (c + w) * 100) + "%" : "—";
  }

  // ------------------------------------------------------------ 分頁
  function showTab(tab) {
    ["play", "vocab", "board"].forEach(function (t) {
      var view = $("view" + t.charAt(0).toUpperCase() + t.slice(1));
      var btn = $("tab" + t.charAt(0).toUpperCase() + t.slice(1));
      view.classList.toggle("hidden", t !== tab);
      btn.classList.toggle("is-active", t === tab);
    });
    if (tab === "vocab") renderVocab();
    if (tab === "board") renderBoard();
    if (tab === "play" && game && !$("screenGame").classList.contains("hidden")) focusInput();
  }

  function showScreen(name) {
    $("screenSetup").classList.toggle("hidden", name !== "setup");
    $("screenGame").classList.toggle("hidden", name !== "game");
    $("screenResult").classList.toggle("hidden", name !== "result");
  }

  // ------------------------------------------------------------ 設定畫面
  function renderSetup() {
    // 模式
    $("modeChallenge").classList.toggle("is-active", prefs.mode === "challenge");
    $("modeEndless").classList.toggle("is-active", prefs.mode === "endless");
    $("roundSizeRow").classList.toggle("hidden", prefs.mode !== "challenge");
    $("roundSize").value = String(prefs.roundSize);
    // 難度
    ["easy", "medium", "hard"].forEach(function (d) {
      $("diff" + d.charAt(0).toUpperCase() + d.slice(1)).classList.toggle("is-active", prefs.difficulty === d);
    });
    // 分級
    var grid = $("levelGrid");
    grid.innerHTML = "";
    REG.LEVELS.forEach(function (lv) {
      var count = allWords.filter(function (w) { return w.level === lv.id; }).length;
      var locked = lv.status !== "active";
      var b = document.createElement("button");
      b.type = "button";
      b.className = "level-card" + (locked ? " is-locked" : "") + (!locked && prefs.levels.indexOf(lv.id) !== -1 ? " is-active" : "");
      b.style.setProperty("--lv-color", lv.color);
      b.dataset.level = lv.id;
      b.innerHTML = '<span class="lv-badge" style="background:' + lv.color + '">' + esc(lv.badge) + '</span>' +
        '<span class="lv-name">' + esc(lv.name) + '</span>' +
        '<span class="lv-desc">' + esc(lv.description) + '</span>' +
        '<span class="lv-count">' + (locked ? "🔒 即將推出" : count + " 字") + '</span>';
      grid.appendChild(b);
    });
    // 主題 / 詞性
    renderChips("topicChips", REG.TOPICS, prefs.topics, "topic");
    renderChips("posChips", REG.POS_LIST, prefs.pos, "pos");
    $("sourceSelect").value = prefs.source;
    $("autoSpeak").checked = !!prefs.autoSpeak;
    updateMatch();
  }

  function renderChips(containerId, list, selected, kind) {
    var box = $(containerId);
    box.innerHTML = "";
    list.forEach(function (v) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "chip" + (selected.indexOf(v) !== -1 ? " is-active" : "");
      c.dataset.kind = kind;
      c.dataset.value = v;
      c.textContent = v;
      box.appendChild(c);
    });
  }

  function updateMatch() {
    var n = getPool().length;
    $("matchCount").textContent = String(n);
    var hint = "";
    if (n === 0) {
      if (prefs.source === "picked") hint = "字彙庫還沒有勾選任何單字，請先到「字彙庫與清單」勾選。";
      else if (prefs.source === "wrong") hint = "錯題本目前是空的，太厲害了！";
      else if (!prefs.levels.length) hint = "請至少選擇一個字彙分級。";
      else hint = "目前的篩選條件沒有符合的單字，請放寬條件。";
    } else if (prefs.mode === "challenge" && n < prefs.roundSize) {
      hint = "題庫不足 " + prefs.roundSize + " 字，本回合將只出 " + n + " 題。";
    }
    $("startHint").textContent = hint;
    $("btnStart").disabled = n === 0;
  }

  // ------------------------------------------------------------ 遊戲流程
  function startGame() {
    var pool = getPool();
    if (!pool.length) { toast("沒有符合條件的單字", true); return; }
    AU.unlock();
    var queue = shuffle(pool);
    if (prefs.mode === "challenge") queue = queue.slice(0, prefs.roundSize);
    game = {
      mode: prefs.mode, difficulty: prefs.difficulty, pool: pool, queue: queue, idx: 0,
      score: 0, combo: 0, maxCombo: 0, correct: 0, answered: 0, wrongItems: [],
      startedAt: Date.now(), cur: null, finished: false, submitted: false, target: queue.length
    };
    showScreen("game");
    loadQuestion();
  }

  function loadQuestion() {
    var item = game.queue[game.idx];
    var reveal = generateClueIndices(item.word, game.difficulty);
    game.cur = { item: item, reveal: reveal, hints: 0, answered: false, retries: 0, isReview: !!(stats[item.id] && stats[item.id].review) };

    var lv = REG.getLevelById(item.level);
    $("qPos").textContent = item.pos;
    $("qLevel").textContent = lv ? lv.badge : item.level;
    $("qTopic").textContent = item.topic;
    $("qReview").classList.toggle("hidden", !game.cur.isReview);
    $("qMeaning").textContent = item.meaning;
    var letters = item.word.replace(/[^A-Za-z]/g, "").length;
    $("qLen").textContent = "共 " + letters + " 個字母";

    var input = $("answerInput");
    input.value = "";
    input.readOnly = false;
    $("feedback").classList.add("hidden");
    $("btnSubmit").disabled = false;
    $("btnHint").disabled = false;
    $("btnSkip").disabled = false;
    $("qCard").classList.remove("shake");

    renderTiles();
    updateHud();
    focusInput();
  }

  function focusInput() {
    var input = $("answerInput");
    if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 0);
  }

  function updateHud() {
    $("hudScore").textContent = String(game.score);
    var comboEl = $("hudCombo");
    comboEl.textContent = String(game.combo);
    comboEl.classList.toggle("combo-hot", game.combo >= 3);
    if (game.mode === "challenge") {
      $("hudProgressText").textContent = "第 " + Math.min(game.idx + 1, game.target) + " / " + game.target + " 題";
      $("hudProgressFill").style.width = Math.round(game.idx / game.target * 100) + "%";
    } else {
      $("hudProgressText").textContent = "無盡練習 ・ 已作答 " + game.answered + " 題";
      $("hudProgressFill").style.width = "100%";
    }
  }

  function renderTiles(answerState) {
    var cur = game.cur;
    var target = cur.item.word;
    var typed = $("answerInput").value.toLowerCase();
    var lowerTarget = target.toLowerCase();
    var L = target.length;
    var box = $("tiles");
    var size = L <= 10 ? 44 : Math.max(22, 44 - (L - 10) * 2);
    box.style.setProperty("--tile-size", size + "px");
    var html = "";
    var total = Math.max(L, typed.length);
    for (var i = 0; i < total; i++) {
      var cls = "tile", ch = "";
      if (i >= L) {
        cls += " is-overflow"; ch = typed[i];
      } else if (!/[A-Za-z]/.test(target[i])) {
        cls += " is-fixed"; ch = target[i];
      } else if (answerState === "correct") {
        cls += " is-correct"; ch = target[i];
      } else if (answerState === "wrong") {
        cls += " " + (typed[i] === lowerTarget[i] ? "is-correct" : "is-wrong");
        ch = typed[i] || target[i];
      } else if (i < typed.length) {
        cls += " is-typed";
        ch = typed[i];
        if (cur.reveal.has(i) && typed[i] !== lowerTarget[i]) cls += " is-conflict";
      } else if (cur.reveal.has(i)) {
        cls += " is-hint"; ch = target[i];
      } else {
        cls += " is-empty"; ch = "_";
      }
      if (!answerState && i === typed.length && i < L && !cur.answered) cls += " is-cursor";
      html += '<span class="' + cls + '">' + esc(ch) + '</span>';
    }
    box.innerHTML = html;
  }

  function matchesPattern(n, item, reveal) {
    var t = item.word.toLowerCase();
    if (n.length !== t.length) return false;
    for (var i = 0; i < t.length; i++) {
      var fixed = !/[a-z]/.test(t[i]);
      if ((fixed || reveal.has(i)) && n[i] !== t[i]) return false;
    }
    return true;
  }

  function patternText(item, reveal) {
    var out = [];
    for (var i = 0; i < item.word.length; i++) {
      var ch = item.word[i];
      out.push(!/[A-Za-z]/.test(ch) || reveal.has(i) ? ch : "_");
    }
    return out.join(" ");
  }

  function evaluateSubmission(raw, item, reveal) {
    var n = String(raw).trim().toLowerCase().replace(/\s+/g, " ");
    if (!n) return { status: "empty" };
    if (n === item.word.toLowerCase()) return { status: "correct", input: n };
    var syns = SYN.getSynonymsForItem(item, allWords);
    if (syns.has(n)) {
      return { status: matchesPattern(n, item, reveal) ? "synonym_correct" : "synonym_retry", input: n };
    }
    return { status: "wrong", input: n };
  }

  function awardPoints() {
    var sc = CFG.SCORING;
    var mult = sc.diffMultiplier[game.difficulty] || 1;
    var hints = game.cur.hints;
    var bonus = hints ? 0 : Math.min(sc.maxComboBonus, game.combo * sc.comboStep);
    var pts = (sc.base + bonus) * mult;
    if (hints) pts *= Math.max(0.2, 1 - sc.hintPenaltyRate * hints);
    return Math.round(pts);
  }

  function recordStat(item, ok) {
    var s = stats[item.id] || { c: 0, w: 0, review: false };
    if (ok) { s.c++; s.review = false; } else { s.w++; s.review = true; }
    stats[item.id] = s;
    saveStats();
    renderStats();
  }

  function showFeedback(kind, title, bodyHtml, withNext) {
    var fb = $("feedback");
    fb.classList.remove("hidden", "is-good", "is-bad", "is-info");
    fb.classList.add(kind);
    $("feedbackTitle").textContent = title;
    $("feedbackBody").innerHTML = bodyHtml;
    $("btnNext").classList.toggle("hidden", !withNext);
  }

  function tilesCenter() {
    var r = $("tiles").getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function submitAnswer() {
    if (!game || !game.cur) return;
    if (game.cur.answered) { nextQuestion(); return; }
    var cur = game.cur, item = cur.item;
    var res = evaluateSubmission($("answerInput").value, item, cur.reveal);
    if (res.status === "empty") { focusInput(); return; }

    if (res.status === "synonym_retry") {
      cur.retries++;
      AU.playSynonymRetry();
      showFeedback("is-info", "💡 同義字！但本題要換個拼法",
        "<b>" + esc(res.input) + "</b> 是這題的同義字，不過本題是 <b>" + item.word.replace(/[^A-Za-z]/g, "").length +
        "</b> 個字母（提示：<span class='diff-line'>" + esc(patternText(item, cur.reveal)) + "</span>）。<br>不扣分、不斷連擊，請再試一次！", false);
      var inp = $("answerInput");
      inp.focus(); inp.select();
      return;
    }

    cur.answered = true;
    game.answered++;
    $("answerInput").readOnly = true;
    $("btnHint").disabled = true;
    $("btnSkip").disabled = true;

    var ok = res.status === "correct" || res.status === "synonym_correct";
    if (ok) {
      var pts = awardPoints();
      game.score += pts;
      game.correct++;
      if (!cur.hints) { game.combo++; if (game.combo > game.maxCombo) game.maxCombo = game.combo; }
      recordStat(item, true);
      AU.playCorrect(game.combo);
      if (game.combo >= 3) AU.playCombo(game.combo);
      var c = tilesCenter();
      FX.burst(c.x, c.y, 18 + Math.min(game.combo, 10) * 4, 4 + Math.min(game.combo, 8) * 0.4);
      $("qCard").classList.remove("flash-good"); void $("qCard").offsetWidth; $("qCard").classList.add("flash-good");
      renderTiles("correct");
      var title = res.status === "synonym_correct" ? "✨ 同義字答對！ +" + pts : "✔ CORRECT! +" + pts;
      var extra = res.status === "synonym_correct" ? "<div>你輸入的是同義字 <b>" + esc(res.input) + "</b>，本題原目標字為：<b>" + esc(item.word) + "</b></div>" : "";
      var comboTxt = !cur.hints && game.combo >= 2 ? "<div>🔥 " + game.combo + " COMBO!</div>" : (cur.hints ? "<div>（使用提示，不累加連擊）</div>" : "");
      showFeedback("is-good", title,
        "<div><b>" + esc(item.word) + "</b> （" + esc(item.pos) + "）" + esc(item.meaning) + "</div>" + extra + comboTxt, true);
    } else {
      game.combo = 0;
      game.wrongItems.push(item);
      recordStat(item, false);
      AU.playWrong();
      $("qCard").classList.remove("shake"); void $("qCard").offsetWidth; $("qCard").classList.add("shake");
      renderTiles("wrong");
      showFeedback("is-bad", "✘ 答錯了",
        "<div>你的答案：" + diffLine(res.input, item.word) + "</div>" +
        "<div>正確答案：<b class='diff-line diff-ok'>" + esc(item.word) + "</b> （" + esc(item.pos) + "）" + esc(item.meaning) + "</div>", true);
    }
    updateHud();
    if (prefs.autoSpeak) AU.speak(item.word);
    focusInput();
  }

  function diffLine(input, target) {
    var t = target.toLowerCase();
    var out = "<span class='diff-line'>";
    for (var i = 0; i < input.length; i++) {
      out += "<span class='" + (input[i] === t[i] ? "diff-ok" : "diff-bad") + "'>" + esc(input[i]) + "</span>";
    }
    return out + "</span>";
  }

  function skipQuestion() {
    if (!game || !game.cur || game.cur.answered) return;
    var item = game.cur.item;
    game.cur.answered = true;
    game.answered++;
    game.combo = 0;
    game.wrongItems.push(item);
    recordStat(item, false);
    AU.playWrong();
    $("answerInput").readOnly = true;
    $("btnHint").disabled = true;
    $("btnSkip").disabled = true;
    renderTiles("correct");
    showFeedback("is-bad", "⏭ 已跳過",
      "<div>答案：<b class='diff-line diff-ok'>" + esc(item.word) + "</b> （" + esc(item.pos) + "）" + esc(item.meaning) + "</div>", true);
    updateHud();
    if (prefs.autoSpeak) AU.speak(item.word);
    focusInput();
  }

  function useHint() {
    if (!game || !game.cur || game.cur.answered) return;
    var cur = game.cur, t = cur.item.word;
    var candidates = [];
    for (var i = 0; i < t.length; i++) if (/[A-Za-z]/.test(t[i]) && !cur.reveal.has(i)) candidates.push(i);
    if (candidates.length <= 1) { toast("只剩最後一個字母了，加油！"); return; }
    cur.reveal.add(candidates[Math.floor(Math.random() * candidates.length)]);
    cur.hints++;
    AU.playHint();
    renderTiles();
    toast("💡 多揭開 1 個字母（本題不計連擊，分數打折）");
    focusInput();
  }

  function nextQuestion() {
    if (!game || !game.cur || !game.cur.answered) return;
    game.idx++;
    if (game.mode === "challenge" && game.idx >= game.queue.length) { finishGame(true); return; }
    if (game.mode === "endless" && game.idx >= game.queue.length) game.queue = game.queue.concat(shuffle(game.pool));
    loadQuestion();
  }

  function finishGame(completed) {
    game.finished = true;
    game.completed = completed;
    var total = game.answered;
    var acc = total ? game.correct / total : 0;
    var stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
    if (!total) stars = 0;
    game.stars = stars;
    game.accuracy = Math.round(acc * 100);
    game.elapsed = Date.now() - game.startedAt;

    var newBest = false;
    if (game.mode === "challenge" && game.score > (best.score || 0)) {
      best.score = game.score; save(KEYS.BEST, best); newBest = true;
    }
    renderStats();

    $("resultTitle").textContent = game.mode === "challenge"
      ? (completed ? (stars >= 2 ? "STAGE CLEAR!" : "GAME OVER... 再接再厲") : "STAGE ENDED")
      : "練習結算";
    var starHtml = "";
    for (var i = 1; i <= 3; i++) starHtml += '<span class="' + (i <= stars ? "star-on" : "star-off") + '" style="animation-delay:' + (i * 0.2) + 's">★</span>';
    $("resultStars").innerHTML = starHtml;
    $("resultScore").textContent = String(game.score) + (newBest ? " 🎉" : "");
    $("resultAcc").textContent = game.accuracy + "%";
    $("resultCombo").textContent = String(game.maxCombo);
    $("resultCount").textContent = game.correct + "/" + total;

    var seen = {};
    var wrongHtml = "";
    game.wrongItems.forEach(function (it) {
      if (seen[it.id]) return; seen[it.id] = 1;
      wrongHtml += '<span class="wrong-item">' + esc(it.word) + " " + esc(it.meaning) + "</span>";
    });
    $("resultWrongList").innerHTML = wrongHtml ? "<div class='note'>這回合的錯題（已收進錯題本）：</div>" + wrongHtml : "";

    var canSubmit = game.mode === "challenge" && completed && total >= 5;
    $("submitScoreBox").classList.toggle("hidden", !canSubmit);
    $("btnSubmitScore").disabled = false;
    $("resultName").value = prefs.playerName || "";
    showScreen("result");
    if (stars >= 2) { AU.playRoundClear(stars); FX.confetti(stars === 3 ? 200 : 110); } else AU.playGameOver();
  }

  function submitScore() {
    if (!game || game.submitted) return;
    var name = $("resultName").value;
    var chk = LB.checkName(name);
    if (!chk.ok) { toast(chk.reason, true); return; }
    prefs.playerName = chk.name; savePrefs();
    $("btnSubmitScore").disabled = true;
    LB.submitEntry({
      playerName: chk.name, score: game.score, accuracy: game.accuracy, correctCount: game.correct,
      totalCount: game.answered, maxCombo: game.maxCombo, difficulty: game.difficulty,
      scopeLabel: scopeLabel(), avgMsPerQuestion: Math.round(game.elapsed / Math.max(1, game.answered))
    }).then(function () {
      game.submitted = true;
      toast("🏆 已上傳排行榜！");
      showTab("board");
    }).catch(function (err) {
      $("btnSubmitScore").disabled = false;
      toast(err && err.message ? err.message : "上傳失敗", true);
    });
  }

  function quitGame() {
    if (!game) return;
    if (game.answered === 0) { game = null; showScreen("setup"); renderSetup(); return; }
    // 若目前題目已答，就以目前進度結算
    finishGame(game.mode === "endless" ? true : false);
  }

  // ------------------------------------------------------------ 字彙庫
  function fillSelect(sel, items, allLabel) {
    var html = '<option value="ALL">' + allLabel + "</option>";
    items.forEach(function (it) { html += '<option value="' + esc(it.value) + '">' + esc(it.label) + "</option>"; });
    sel.innerHTML = html;
  }

  function initVocabControls() {
    fillSelect($("vocabLevel"), REG.LEVELS.filter(function (l) { return l.status === "active"; }).map(function (l) { return { value: l.id, label: l.name }; }), "全部分級");
    fillSelect($("vocabTopic"), REG.TOPICS.map(function (t) { return { value: t, label: t }; }), "全部主題");
    fillSelect($("vocabPos"), REG.POS_LIST.map(function (p) { return { value: p, label: p }; }), "全部詞性");
    $("cwPos").innerHTML = REG.POS_LIST.map(function (p) { return '<option value="' + p + '">' + p + "</option>"; }).join("");
    $("cwTopic").innerHTML = REG.TOPICS.map(function (t) { return '<option value="' + t + '">' + t + "</option>"; }).join("");
  }

  function applyVocabFilter() {
    var q = $("vocabSearch").value.trim().toLowerCase();
    var lv = $("vocabLevel").value, tp = $("vocabTopic").value, ps = $("vocabPos").value, st = $("vocabStatus").value;
    vocabFiltered = allWords.filter(function (w) {
      if (lv !== "ALL" && w.level !== lv) return false;
      if (tp !== "ALL" && w.topic !== tp) return false;
      if (ps !== "ALL" && w.pos !== ps) return false;
      if (st === "PICKED" && !picked.has(w.id)) return false;
      if (st === "WRONG" && !(stats[w.id] && stats[w.id].review)) return false;
      if (st === "CUSTOM" && !w.custom) return false;
      if (q && w.word.toLowerCase().indexOf(q) === -1 && w.meaning.indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderVocab() {
    applyVocabFilter();
    var pages = Math.max(1, Math.ceil(vocabFiltered.length / VOCAB_PAGE_SIZE));
    if (vocabPage > pages) vocabPage = pages;
    if (vocabPage < 1) vocabPage = 1;
    var slice = vocabFiltered.slice((vocabPage - 1) * VOCAB_PAGE_SIZE, vocabPage * VOCAB_PAGE_SIZE);
    var html = "";
    slice.forEach(function (w) {
      var s = stats[w.id];
      var lv = REG.getLevelById(w.level);
      html += '<tr data-id="' + esc(w.id) + '">' +
        '<td><input type="checkbox" class="pick-box" ' + (picked.has(w.id) ? "checked" : "") + ' /></td>' +
        "<td><b>" + esc(w.word) + "</b></td><td>" + esc(w.pos) + '</td><td class="zh">' + esc(w.meaning) + "</td>" +
        "<td>" + esc(lv ? lv.badge : w.level) + "</td><td>" + esc(w.topic) + "</td>" +
        "<td>" + (s ? "✔" + (s.c || 0) + " ✘" + (s.w || 0) + (s.review ? " 📌" : "") : "—") + "</td>" +
        '<td><button type="button" class="mini-btn act-speak" title="朗讀">🔊</button>' +
        (w.custom ? '<button type="button" class="mini-btn act-del" title="刪除">🗑</button>' : "") + "</td></tr>";
    });
    $("vocabBody").innerHTML = html || '<tr><td colspan="8" class="note">沒有符合的單字</td></tr>';
    $("vocabPageInfo").textContent = vocabPage + " / " + pages + "（共 " + vocabFiltered.length + " 字）";
    $("vocabPrev").disabled = vocabPage <= 1;
    $("vocabNext").disabled = vocabPage >= pages;
    $("pickedCount").textContent = String(picked.size);
    renderSavedLists();
  }

  function renderSavedLists() {
    var sel = $("savedListSelect");
    var cur = sel.value;
    var html = '<option value="">（選擇已存清單）</option>';
    savedLists.forEach(function (l, i) { html += '<option value="' + i + '">' + esc(l.name) + "（" + l.ids.length + "）</option>"; });
    sel.innerHTML = html;
    sel.value = cur;
  }

  function addCustomWord() {
    var word = $("cwWord").value.trim();
    var meaning = $("cwMeaning").value.trim();
    var pos = $("cwPos").value, topic = $("cwTopic").value;
    if (!/^[A-Za-z][A-Za-z\-' ]*$/.test(word)) { toast("英文單字只能包含英文字母（可含空格、-、'）", true); return; }
    if (!meaning) { toast("請輸入中文意思", true); return; }
    var id = "custom:" + word.toLowerCase() + ":" + pos;
    if (wordById[id]) { toast("這個單字（同詞性）已存在", true); return; }
    customWords.push({ id: id, word: word, pos: pos, meaning: meaning, topic: topic, level: "custom", synonyms: [], custom: true });
    save(KEYS.CUSTOM, customWords);
    rebuildWords();
    $("cwWord").value = ""; $("cwMeaning").value = "";
    toast("已新增：" + word);
    renderVocab(); renderSetup();
  }

  function parseCsv(text) {
    text = text.replace(/^\uFEFF/, "");
    var rows = [], row = [], field = "", inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else field += ch;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function csvCell(v) { v = String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  function importCsv(text) {
    var rows = parseCsv(text);
    if (!rows.length) { toast("CSV 是空的", true); return; }
    var start = /^word$/i.test(String(rows[0][0]).trim()) ? 1 : 0;
    var mode = $("csvMode").value;
    var list = mode === "replace" ? [] : customWords.slice();
    var ids = {}; list.forEach(function (w) { ids[w.id] = 1; });
    var added = 0, skipped = 0;
    for (var i = start; i < rows.length; i++) {
      var r = rows[i].map(function (x) { return String(x).trim(); });
      var word = r[0], pos = r[1], meaning = r[2], topic = r[3] || REG.TOPICS[0];
      if (!/^[A-Za-z][A-Za-z\-' ]*$/.test(word || "") || REG.POS_LIST.indexOf(pos) === -1 || !meaning) { skipped++; continue; }
      if (REG.TOPICS.indexOf(topic) === -1) topic = REG.TOPICS[0];
      var id = "custom:" + word.toLowerCase() + ":" + pos;
      if (ids[id]) { skipped++; continue; }
      ids[id] = 1;
      list.push({ id: id, word: word, pos: pos, meaning: meaning, topic: topic, level: "custom", synonyms: [], custom: true });
      added++;
    }
    customWords = list;
    save(KEYS.CUSTOM, customWords);
    rebuildWords();
    toast("匯入完成：新增 " + added + " 筆，略過 " + skipped + " 筆");
    renderVocab(); renderSetup();
  }

  // ------------------------------------------------------------ 排行榜
  function renderBoard() {
    var cloud = LB.isCloudEnabled();
    $("boardMode").textContent = cloud ? "（雲端）" : "（本機）";
    document.querySelectorAll(".admin-col").forEach(function (el) { el.classList.toggle("hidden", !isAdmin); });
    $("boardBody").innerHTML = '<tr><td colspan="9" class="note">載入中…</td></tr>';
    LB.fetchEntries().then(function (list) {
      var df = $("boardDiff").value;
      var rows = list.filter(function (e) { return df === "ALL" || e.difficulty === df; });
      var html = "";
      rows.slice(0, 100).forEach(function (e, i) {
        var warn = isAdmin && e.flaggedReason ? ' <span class="warn-tag" title="' + esc(e.flaggedReason) + '">⚠️</span>' : "";
        html += '<tr class="' + (i === 0 ? "rank-1" : "") + '" data-id="' + esc(e.id) + '" data-name="' + esc(e.playerName) + '">' +
          "<td>" + (i === 0 ? "👑" : i + 1) + "</td><td>" + esc(e.playerName) + warn + "</td><td>" + esc(e.score) + "</td>" +
          "<td>" + esc(e.accuracy) + "%</td><td>" + esc(e.maxCombo) + "</td><td>" + esc(DIFF_NAME[e.difficulty] || e.difficulty) + "</td>" +
          "<td>" + esc(e.scopeLabel) + "</td><td>" + esc(new Date(e.createdAt).toLocaleDateString()) + "</td>" +
          (isAdmin ? '<td><button type="button" class="mini-btn adm-del" title="刪除此筆">🗑</button><button type="button" class="mini-btn adm-ren" title="改名">✏️</button><button type="button" class="mini-btn adm-kick" title="踢除並封鎖">🚫</button></td>' : "") + "</tr>";
      });
      $("boardBody").innerHTML = html || '<tr><td colspan="9" class="note">還沒有紀錄，快去挑戰上榜吧！</td></tr>';
    });
  }

  // ------------------------------------------------------------ 管理者
  var titleClicks = [];
  function onTitleClick() {
    var now = Date.now();
    titleClicks = titleClicks.filter(function (t) { return now - t < 3000; });
    titleClicks.push(now);
    if (titleClicks.length >= 5) { titleClicks = []; openAdmin(); }
  }

  function anyModalOpen() {
    return !$("adminLoginModal").classList.contains("hidden") || !$("adminPanelModal").classList.contains("hidden");
  }

  function openAdmin() {
    if (isAdmin) { openAdminPanel(); return; }
    $("adminKeyInput").value = "";
    $("adminLoginMsg").textContent = "";
    $("adminLoginModal").classList.remove("hidden");
    setTimeout(function () { $("adminKeyInput").focus(); }, 0);
  }

  function adminLogin() {
    if (LB.verifyAdminKey($("adminKeyInput").value)) {
      isAdmin = true;
      try { sessionStorage.setItem(KEYS.ADMIN, "1"); } catch (e) {}
      AU.unlock(); AU.playAdminUnlock();
      $("adminLoginModal").classList.add("hidden");
      updateAdminBadge();
      openAdminPanel();
      renderBoard();
    } else {
      $("adminLoginMsg").textContent = "金鑰錯誤";
      AU.playWrong();
    }
  }

  function adminLogout() {
    isAdmin = false;
    try { sessionStorage.removeItem(KEYS.ADMIN); } catch (e) {}
    $("adminPanelModal").classList.add("hidden");
    updateAdminBadge();
    renderBoard();
    toast("已登出管理者");
  }

  function updateAdminBadge() {
    var b = $("btnAdminBadge");
    b.classList.toggle("hidden", !isAdmin);
    b.textContent = "🛠️ " + LB.getAdminName();
  }

  function renderBanLists() {
    var cfg = LB.getBanConfig();
    $("banNameList").innerHTML = cfg.bannedNames.map(function (n) {
      return '<span class="chip">' + esc(n) + '<span class="chip-x" data-ban="name" data-v="' + esc(n) + '">✕</span></span>';
    }).join("") || '<span class="note">（無）</span>';
    $("banKwList").innerHTML = cfg.bannedKeywords.map(function (n) {
      return '<span class="chip">' + esc(n) + '<span class="chip-x" data-ban="kw" data-v="' + esc(n) + '">✕</span></span>';
    }).join("") || '<span class="note">（無）</span>';
  }

  function openAdminPanel() {
    $("adminNameInput").value = LB.getAdminName();
    var c = LB.getCloudSettings();
    $("cloudProvider").value = c.provider || "local";
    $("cloudUrl").value = c.endpointUrl || "";
    $("cloudKey").value = c.apiKey || "";
    $("newKeyInput").value = "";
    renderBanLists();
    $("adminPanelModal").classList.remove("hidden");
  }

  // ------------------------------------------------------------ 事件綁定
  function bind() {
    // 分頁
    $("tabPlay").addEventListener("click", function () { showTab("play"); });
    $("tabVocab").addEventListener("click", function () { showTab("vocab"); });
    $("tabBoard").addEventListener("click", function () { showTab("board"); });

    // 靜音
    function syncMute() { $("btnMute").textContent = AU.isMuted() ? "🔇" : "🔊"; }
    $("btnMute").addEventListener("click", function () { AU.setMuted(!AU.isMuted()); syncMute(); if (!AU.isMuted()) AU.playKey(); });
    syncMute();

    // 標題連點
    $("appTitle").addEventListener("click", onTitleClick);
    $("btnAdminBadge").addEventListener("click", openAdminPanel);

    // 設定
    $("modeChallenge").addEventListener("click", function () { prefs.mode = "challenge"; savePrefs(); renderSetup(); });
    $("modeEndless").addEventListener("click", function () { prefs.mode = "endless"; savePrefs(); renderSetup(); });
    $("roundSize").addEventListener("change", function () { prefs.roundSize = parseInt($("roundSize").value, 10) || 10; savePrefs(); updateMatch(); });
    document.querySelectorAll(".diff-card").forEach(function (b) {
      b.addEventListener("click", function () { prefs.difficulty = b.dataset.diff; savePrefs(); renderSetup(); });
    });
    $("levelGrid").addEventListener("click", function (e) {
      var card = e.target.closest(".level-card");
      if (!card || card.classList.contains("is-locked")) {
        if (card) toast("這個分級即將推出，敬請期待！");
        return;
      }
      var id = card.dataset.level, i = prefs.levels.indexOf(id);
      if (i === -1) prefs.levels.push(id); else prefs.levels.splice(i, 1);
      if (prefs.source !== "filter") prefs.source = "filter";
      savePrefs(); renderSetup();
    });
    function chipHandler(e) {
      var chip = e.target.closest(".chip");
      if (!chip) return;
      var list = chip.dataset.kind === "topic" ? prefs.topics : prefs.pos;
      var i = list.indexOf(chip.dataset.value);
      if (i === -1) list.push(chip.dataset.value); else list.splice(i, 1);
      savePrefs(); renderSetup();
    }
    $("topicChips").addEventListener("click", chipHandler);
    $("posChips").addEventListener("click", chipHandler);
    $("sourceSelect").addEventListener("change", function () { prefs.source = $("sourceSelect").value; savePrefs(); updateMatch(); });
    $("autoSpeak").addEventListener("change", function () { prefs.autoSpeak = $("autoSpeak").checked; savePrefs(); });
    $("btnStart").addEventListener("click", startGame);

    // 遊戲
    $("answerForm").addEventListener("submit", function (e) { e.preventDefault(); submitAnswer(); });
    $("answerInput").addEventListener("input", function (e) {
      if (!game || !game.cur || game.cur.answered) return;
      if (e.inputType !== "deleteContentBackward") AU.playKey();
      renderTiles();
    });
    $("btnHint").addEventListener("click", useHint);
    $("btnSpeak").addEventListener("click", function () { if (game && game.cur) AU.speak(game.cur.item.word); focusInput(); });
    $("btnSkip").addEventListener("click", skipQuestion);
    $("btnNext").addEventListener("click", nextQuestion);
    $("btnQuit").addEventListener("click", quitGame);

    // 結算
    $("btnSubmitScore").addEventListener("click", submitScore);
    $("btnPlayAgain").addEventListener("click", startGame);
    $("btnBackSetup").addEventListener("click", function () { game = null; showScreen("setup"); renderSetup(); });

    // 字彙庫
    ["vocabSearch", "vocabLevel", "vocabTopic", "vocabPos", "vocabStatus"].forEach(function (id) {
      $(id).addEventListener(id === "vocabSearch" ? "input" : "change", function () { vocabPage = 1; renderVocab(); });
    });
    $("vocabPrev").addEventListener("click", function () { vocabPage--; renderVocab(); });
    $("vocabNext").addEventListener("click", function () { vocabPage++; renderVocab(); });
    $("vocabBody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (!tr) return;
      var id = tr.dataset.id;
      if (e.target.classList.contains("pick-box")) {
        if (e.target.checked) picked.add(id); else picked.delete(id);
        savePicked(); $("pickedCount").textContent = String(picked.size);
      } else if (e.target.classList.contains("act-speak")) {
        if (wordById[id]) AU.speak(wordById[id].word);
      } else if (e.target.classList.contains("act-del")) {
        if (!confirm("確定刪除這個自建單字？")) return;
        customWords = customWords.filter(function (w) { return w.id !== id; });
        delete stats[id]; picked.delete(id);
        save(KEYS.CUSTOM, customWords); saveStats(); savePicked();
        rebuildWords(); renderVocab(); renderSetup(); renderStats();
      }
    });
    $("btnSelectPage").addEventListener("click", function () {
      vocabFiltered.slice((vocabPage - 1) * VOCAB_PAGE_SIZE, vocabPage * VOCAB_PAGE_SIZE).forEach(function (w) { picked.add(w.id); });
      savePicked(); renderVocab();
    });
    $("btnSelectFiltered").addEventListener("click", function () {
      vocabFiltered.forEach(function (w) { picked.add(w.id); });
      savePicked(); renderVocab(); toast("已勾選 " + vocabFiltered.length + " 字");
    });
    $("btnClearPicked").addEventListener("click", function () { picked.clear(); savePicked(); renderVocab(); });
    $("btnPracticePicked").addEventListener("click", function () {
      if (!picked.size) { toast("請先勾選要練習的單字", true); return; }
      prefs.source = "picked"; savePrefs();
      showTab("play"); showScreen("setup"); renderSetup(); startGame();
    });
    $("btnSaveList").addEventListener("click", function () {
      var name = $("listName").value.trim();
      if (!name) { toast("請輸入清單名稱", true); return; }
      if (!picked.size) { toast("請先勾選單字", true); return; }
      var ids = Array.from(picked);
      var ex = savedLists.filter(function (l) { return l.name === name; })[0];
      if (ex) ex.ids = ids; else savedLists.push({ name: name, ids: ids });
      save(KEYS.LISTS, savedLists); renderSavedLists(); toast("已儲存清單：" + name);
    });
    $("btnLoadList").addEventListener("click", function () {
      var i = $("savedListSelect").value;
      if (i === "") { toast("請先選擇清單", true); return; }
      picked = new Set(savedLists[+i].ids.filter(function (id) { return wordById[id]; }));
      savePicked(); renderVocab(); toast("已載入清單：" + savedLists[+i].name);
    });
    $("btnDeleteList").addEventListener("click", function () {
      var i = $("savedListSelect").value;
      if (i === "") { toast("請先選擇清單", true); return; }
      if (!confirm("確定刪除清單「" + savedLists[+i].name + "」？")) return;
      savedLists.splice(+i, 1); save(KEYS.LISTS, savedLists); $("savedListSelect").value = ""; renderSavedLists();
    });
    $("btnAddCustom").addEventListener("click", addCustomWord);
    $("btnCsvTemplate").addEventListener("click", function () {
      download("單字範本.csv", "\uFEFFword,pos,meaning,topic\r\napple,n.,蘋果,飲食日常\r\nrun,v.,跑,動作行為\r\n", "text/csv;charset=utf-8");
    });
    $("btnCsvExport").addEventListener("click", function () {
      if (!customWords.length) { toast("目前沒有自建單字", true); return; }
      var lines = ["word,pos,meaning,topic"];
      customWords.forEach(function (w) { lines.push([w.word, w.pos, w.meaning, w.topic].map(csvCell).join(",")); });
      download("我的自建單字.csv", "\uFEFF" + lines.join("\r\n") + "\r\n", "text/csv;charset=utf-8");
    });
    $("csvFile").addEventListener("change", function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { importCsv(String(rd.result)); e.target.value = ""; };
      rd.readAsText(f, "UTF-8");
    });
    $("btnResetStats").addEventListener("click", function () {
      if (!confirm("確定重置全部答題紀錄與錯題本？（不影響排行榜與自建單字）")) return;
      stats = {}; saveStats(); renderStats(); renderVocab(); renderSetup();
    });

    // 排行榜
    $("boardDiff").addEventListener("change", renderBoard);
    $("btnRefreshBoard").addEventListener("click", renderBoard);
    $("boardBody").addEventListener("click", function (e) {
      if (!isAdmin) return;
      var tr = e.target.closest("tr[data-id]");
      if (!tr) return;
      var id = tr.dataset.id, name = tr.dataset.name;
      if (e.target.classList.contains("adm-del")) {
        LB.deleteEntry(id).then(function () { toast("已刪除該筆紀錄"); renderBoard(); });
      } else if (e.target.classList.contains("adm-ren")) {
        var nn = prompt("新的玩家名稱：", name);
        if (nn && nn.trim()) LB.renameEntry(id, nn).then(function () { renderBoard(); });
      } else if (e.target.classList.contains("adm-kick")) {
        if (!confirm("踢除玩家「" + name + "」：刪除其所有紀錄並封鎖此名稱？")) return;
        LB.kickPlayer(name, true).then(function (n) { toast("已踢除 " + name + "（刪除 " + n + " 筆）"); renderBoard(); });
      }
    });

    // 管理者
    $("btnAdminLogin").addEventListener("click", adminLogin);
    $("adminKeyInput").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); adminLogin(); } });
    $("btnAdminLoginCancel").addEventListener("click", function () { $("adminLoginModal").classList.add("hidden"); });
    $("btnCloseAdmin").addEventListener("click", function () { $("adminPanelModal").classList.add("hidden"); });
    $("btnAdminLogout").addEventListener("click", adminLogout);
    $("btnSaveAdminName").addEventListener("click", function () {
      if (LB.setAdminName($("adminNameInput").value)) { updateAdminBadge(); toast("已更新管理者名稱"); } else toast("名稱不可空白", true);
    });
    $("btnChangeKey").addEventListener("click", function () {
      if (LB.changeAdminKey($("newKeyInput").value)) { $("newKeyInput").value = ""; toast("金鑰已更新"); } else toast("金鑰至少 4 個字", true);
    });
    $("btnResetKey").addEventListener("click", function () { LB.resetAdminKeyToDefault(); toast("已還原預設金鑰"); });
    $("btnAddBanName").addEventListener("click", function () { LB.addBannedName($("banNameInput").value); $("banNameInput").value = ""; renderBanLists(); });
    $("btnAddBanKw").addEventListener("click", function () { LB.addBannedKeyword($("banKwInput").value); $("banKwInput").value = ""; renderBanLists(); });
    $("adminPanelModal").addEventListener("click", function (e) {
      var x = e.target.closest(".chip-x");
      if (!x) return;
      if (x.dataset.ban === "name") LB.removeBannedName(x.dataset.v); else LB.removeBannedKeyword(x.dataset.v);
      renderBanLists();
    });
    $("btnSaveCloud").addEventListener("click", function () {
      LB.setCloudSettings({ provider: $("cloudProvider").value, endpointUrl: $("cloudUrl").value.trim(), apiKey: $("cloudKey").value.trim() });
      toast("雲端設定已儲存"); renderBoard();
    });
    $("btnExportBoard").addEventListener("click", function () { download("leaderboard.json", LB.exportJson(), "application/json"); });
    $("importBoardFile").addEventListener("change", function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { toast("已匯入 " + LB.importJson(String(rd.result)) + " 筆紀錄"); renderBoard(); } catch (err) { toast(err.message, true); }
        e.target.value = "";
      };
      rd.readAsText(f, "UTF-8");
    });
    $("btnClearBoard").addEventListener("click", function () {
      if (!confirm("確定清空整個本機排行榜？")) return;
      LB.clearAllEntries().then(function () { toast("排行榜已清空"); renderBoard(); });
    });

    // 全域快捷鍵
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey && e.shiftKey && (e.key === "M" || e.key === "m")) { e.preventDefault(); openAdmin(); return; }
      if (e.key === "Escape") {
        $("adminLoginModal").classList.add("hidden");
        $("adminPanelModal").classList.add("hidden");
        return;
      }
      if (anyModalOpen()) return;
      var inGame = !$("viewPlay").classList.contains("hidden") && !$("screenGame").classList.contains("hidden");
      if (!inGame) return;
      if (e.altKey && !e.ctrlKey) {
        var k = e.key.toLowerCase();
        if (k === "h") { e.preventDefault(); useHint(); }
        else if (k === "s") { e.preventDefault(); if (game && game.cur) AU.speak(game.cur.item.word); }
        else if (k === "n") { e.preventDefault(); skipQuestion(); }
      }
    });
    document.addEventListener("pointerdown", function () { AU.unlock(); }, { once: true });
  }

  // ------------------------------------------------------------ 啟動
  function init() {
    rebuildWords();
    FX.init();
    initVocabControls();
    updateAdminBadge();
    bind();
    renderStats();
    renderSetup();
    showScreen("setup");
    showTab("play");
  }

  // 提供給測試用的內部介面
  window.MinxuanVocab = {
    generateClueIndices: generateClueIndices,
    evaluateSubmission: function (raw, item, reveal) { return evaluateSubmission(raw, item, reveal || new Set()); },
    getAllWords: function () { return allWords; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
