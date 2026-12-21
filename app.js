/* 旻軒的英文單字練習室 v1.1.4 - 遊戲主程式 */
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
    CUSTOM: P + "custom", BEST: P + "best", PROFILE: P + "profile", ADMIN: P + "admin_session"
  };

  var DIFF_NAME = { easy: "簡單", medium: "中等", hard: "困難" };
  var DAILY_STAGE_NAME = { ALL: "全字庫", jh: "國中", hs: "高中", toeic: "多益", semi: "半導體" };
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
  function shuffle(arr, rng) {
    var a = arr.slice();
    var rand = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function todayKey() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    return d.getFullYear() + "-" + (m.length < 2 ? "0" + m : m) + "-" + (day.length < 2 ? "0" + day : day);
  }
  // 決定性亂數產生器（每日挑戰同日同題用）
  function seededRng(seedStr) {
    var h = 2166136261;
    for (var i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    var a = h >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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
    mode: "challenge", roundSize: 10, dailyStage: "ALL", difficulty: "medium", levels: ["jh1"],
    topics: [], pos: [], source: "filter", requireCorrection: true, autoSpeak: false, autoSpeakOnLoad: false, speechRate: 0.9, playerName: ""
  }, load(KEYS.PREFS, {}));
  var stats = load(KEYS.STATS, {});
  var picked = new Set(load(KEYS.PICKED, []));
  var savedLists = load(KEYS.LISTS, []);
  var customWords = load(KEYS.CUSTOM, []);
  var best = load(KEYS.BEST, { score: 0 });
  var profile = load(KEYS.PROFILE, null);
  if (!profile || typeof profile.xp !== "number") {
    var initXp = 0;
    Object.keys(stats).forEach(function (k) { initXp += (stats[k].c || 0) * 12; });
    profile = { xp: initXp, unlockAll: false };
    save(KEYS.PROFILE, profile);
  }
  var allWords = [];
  var wordById = {};
  var isAdmin = false;
  try { isAdmin = sessionStorage.getItem(KEYS.ADMIN) === "1"; } catch (e) {}

  var game = null;
  var boardTab = "arcade";
  var lastRoundWrongs = [];
  var vocabPage = 1;
  var vocabFiltered = [];
  var previewPage = 1;
  var previewPool = [];
  var PREVIEW_PAGE_SIZE = 40;

  function savePrefs() { save(KEYS.PREFS, prefs); }
  function saveStats() { save(KEYS.STATS, stats); }
  function savePicked() { save(KEYS.PICKED, Array.from(picked)); }
  function saveProfile() { save(KEYS.PROFILE, profile); }

  // ------------------------------------------------------------ 斯巴達 10 階軍階與經驗值系統
  function getRanks() { return CFG.RANKS || [{ level: 1, xp: 0, title: "訓練新兵", icon: "🔰", unlock: "基礎武裝" }]; }

  function getRankInfo(xpVal) {
    var ranks = getRanks();
    var x = Math.max(0, Math.floor(xpVal == null ? profile.xp : xpVal));
    var cur = ranks[0], next = null;
    for (var i = 0; i < ranks.length; i++) {
      if (x >= ranks[i].xp) cur = ranks[i];
      else { next = ranks[i]; break; }
    }
    var pct = 100;
    if (next) {
      var span = Math.max(1, next.xp - cur.xp);
      pct = Math.min(100, Math.max(0, Math.round(((x - cur.xp) / span) * 100)));
    }
    return { xp: x, current: cur, next: next, pct: pct, unlockAll: !!profile.unlockAll };
  }

  function getEffectiveLevel() {
    return profile.unlockAll ? 10 : getRankInfo().current.level;
  }

  function getRankTag() {
    var c = getRankInfo().current;
    return c.icon + " Lv." + c.level + " " + c.title;
  }

  function renderRankBar() {
    if (!$("rankBadge")) return;
    var info = getRankInfo();
    var c = info.current;
    var badge = $("rankBadge");
    badge.textContent = c.icon + " Lv." + c.level + " " + c.title + (profile.unlockAll ? " (全解鎖)" : "");
    badge.classList.toggle("is-chief", c.level >= 10);
    $("rankNextHint").textContent = info.next
      ? ("下一階 Lv." + info.next.level + " 解鎖：" + info.next.unlock)
      : "👑 已達斯巴達最高傳奇軍階！全裝備已解鎖";
    $("rankXpText").textContent = info.next ? (info.xp + " / " + info.next.xp + " XP") : (info.xp + " XP (MAX)");
    $("rankBarFill").style.width = info.pct + "%";
  }

  function addXp(amount, silent) {
    var gain = Math.max(0, Math.round(amount || 0));
    if (!gain) return getRankInfo();
    var before = getRankInfo().current;
    profile.xp = Math.max(0, profile.xp + gain);
    saveProfile();
    var after = getRankInfo().current;
    renderRankBar();
    if (!silent && after.level > before.level) {
      AU.playLevelUp();
      FX.confetti(130);
      toast("🎖️ 軍階晉升！升至 Lv." + after.level + "「" + after.title + "」— 解鎖：" + after.unlock);
      if (window.ArcadeShooter && window.ArcadeShooter.onRankChange) window.ArcadeShooter.onRankChange();
    }
    return getRankInfo();
  }

  function setExactLevel(targetLv) {
    var ranks = getRanks();
    var found = ranks[0];
    for (var i = 0; i < ranks.length; i++) {
      if (ranks[i].level === targetLv) { found = ranks[i]; break; }
    }
    profile.xp = found.xp;
    saveProfile();
    renderRankBar();
    if (window.ArcadeShooter && window.ArcadeShooter.onRankChange) window.ArcadeShooter.onRankChange();
    return found;
  }

  function openRankModal() {
    var info = getRankInfo();
    var effLv = getEffectiveLevel();
    $("rankModalList").innerHTML = getRanks().map(function (r) {
      var unlocked = effLv >= r.level;
      var isCur = info.current.level === r.level;
      var cls = "rank-row " + (isCur ? "is-current " : "") + (unlocked ? "is-unlocked" : "is-locked");
      return '<div class="' + cls + '">' +
        '<div><div class="rank-row-title">' + esc(r.icon) + " Lv." + r.level + " " + esc(r.title) + " (" + esc(r.en) + ")" +
        (isCur ? " ◀ 目前軍階" : (unlocked ? " ✔" : " 🔒")) + "</div>" +
        '<div class="rank-row-unlock">解鎖：' + esc(r.unlock) + "</div></div>" +
        '<div class="rank-row-req">' + r.xp + " XP</div></div>";
    }).join("");
    $("rankModal").classList.remove("hidden");
  }

  // ------------------------------------------------------------ 戰前彈藥庫預覽／快速挑字視窗
  function getFilteredPreviewList() {
    var q = ($("previewSearch").value || "").trim().toLowerCase();
    return previewPool.filter(function (w) {
      if (!q) return true;
      return w.word.toLowerCase().indexOf(q) !== -1 || w.meaning.indexOf(q) !== -1;
    });
  }

  function renderPreviewModal() {
    var list = getFilteredPreviewList();
    var pages = Math.max(1, Math.ceil(list.length / PREVIEW_PAGE_SIZE));
    if (previewPage > pages) previewPage = pages;
    if (previewPage < 1) previewPage = 1;
    var slice = list.slice((previewPage - 1) * PREVIEW_PAGE_SIZE, previewPage * PREVIEW_PAGE_SIZE);
    var html = "";
    slice.forEach(function (w) {
      var lv = REG.getLevelById(w.level);
      html += '<tr data-id="' + esc(w.id) + '">' +
        '<td><input type="checkbox" class="prev-pick" ' + (picked.has(w.id) ? "checked" : "") + ' /></td>' +
        "<td><b>" + esc(w.word) + "</b></td><td>" + esc(w.pos) + '</td><td class="zh">' + esc(w.meaning) + "</td>" +
        "<td>" + esc(lv ? lv.badge : w.level) + '</td><td><button type="button" class="mini-btn prev-speak" title="聽發音">🔊</button></td></tr>';
    });
    $("previewBody").innerHTML = html || '<tr><td colspan="6" class="note">沒有符合的單字</td></tr>';
    $("previewPageInfo").textContent = previewPage + " / " + pages + "（共 " + list.length + " 字）";
    $("previewPrev").disabled = previewPage <= 1;
    $("previewNext").disabled = previewPage >= pages;
    $("previewPickedCount").textContent = String(picked.size);
  }

  function openPreviewModal(customBasePool) {
    previewPool = Array.isArray(customBasePool) ? customBasePool : window.AppCore.getPool();
    previewPage = 1;
    $("previewSearch").value = "";
    renderPreviewModal();
    $("previewModal").classList.remove("hidden");
  }

  function rebuildWords() {
    allWords = REG.getAllBuiltInWords().concat(customWords);
    wordById = {};
    allWords.forEach(function (w) { wordById[w.id] = w; });
    picked.forEach(function (id) { if (!wordById[id]) picked.delete(id); });
  }

  // ------------------------------------------------------------ 提示字母產生
  function generateClueIndices(word, difficulty, rng) {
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
    shuffle(middle, rng).slice(0, k).forEach(function (m) { set.add(m); });
    return set;
  }

  // ------------------------------------------------------------ 題庫篩選
  function getDailyPool(stage) {
    var builtIn = REG.getAllBuiltInWords();
    if (stage === "jh") return builtIn.filter(function (w) { return w.level.indexOf("jh") === 0; });
    if (stage === "hs") return builtIn.filter(function (w) { return w.level.indexOf("hs") === 0; });
    if (stage === "toeic") return builtIn.filter(function (w) { return w.level.indexOf("toeic") === 0; });
    if (stage === "semi") return builtIn.filter(function (w) { return w.level === "semi"; });
    return builtIn;
  }

  function getPool() {
    if (prefs.mode === "daily") return getDailyPool(prefs.dailyStage || "ALL");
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

  function currentStageTag() {
    if (prefs.mode === "daily") return "daily";
    if (prefs.source !== "filter" || !prefs.levels.length) return "mixed";
    var allJh = prefs.levels.every(function (id) { return id.indexOf("jh") === 0; });
    var allHs = prefs.levels.every(function (id) { return id.indexOf("hs") === 0; });
    var allToeic = prefs.levels.every(function (id) { return id.indexOf("toeic") === 0; });
    var allSemi = prefs.levels.every(function (id) { return id === "semi"; });
    if (allJh) return "jh";
    if (allHs) return "hs";
    if (allToeic) return "toeic";
    if (allSemi) return "semi";
    return "mixed";
  }

  function inferEntryStage(e) {
    if (e.stage) return e.stage;
    var s = String(e.scopeLabel || "");
    if (s.indexOf("射擊") !== -1) return "arcade";
    if (s.indexOf("每日挑戰") !== -1) return "daily";
    var hasJh = s.indexOf("國") !== -1;
    var hasHs = s.indexOf("高") !== -1;
    var hasToeic = s.indexOf("多益") !== -1;
    var hasSemi = s.indexOf("半導體") !== -1;
    var count = (hasJh ? 1 : 0) + (hasHs ? 1 : 0) + (hasToeic ? 1 : 0) + (hasSemi ? 1 : 0);
    if (count === 1) {
      if (hasJh) return "jh";
      if (hasHs) return "hs";
      if (hasToeic) return "toeic";
      if (hasSemi) return "semi";
    }
    return "mixed";
  }

  function scopeLabel() {
    if (prefs.mode === "daily") {
      return "每日挑戰(" + (DAILY_STAGE_NAME[prefs.dailyStage] || "全字庫") + ") " + todayKey();
    }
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
    $("vocabWrongCount").textContent = String(review);
    $("statCorrect").textContent = String(c);
    $("statAccuracy").textContent = (c + w) ? Math.round(c / (c + w) * 100) + "%" : "—";
    if ($("btnSetupResetWrong")) {
      $("btnSetupResetWrong").classList.toggle("hidden", prefs.source !== "wrong" || review === 0);
    }
  }

  function resetWrongByIds(ids) {
    var cleared = 0;
    ids.forEach(function (id) {
      var s = stats[id];
      if (s && (s.review || s.w > 0)) {
        if (s.review) cleared++;
        s.review = false;
        s.w = 0;
      }
    });
    saveStats();
    renderStats();
    renderSetup();
    renderVocab();
    return cleared;
  }

  function syncSpeedUI() {
    var rate = AU.getSpeechRate();
    $("speechRate").value = String(rate);
    $("btnSpeedToggle").textContent = rate <= 0.75 ? "🐢 0.7x" : "🔊 0.9x";
  }

  // ------------------------------------------------------------ 分頁
  function showTab(tab) {
    ["arcade", "play", "vocab", "board"].forEach(function (t) {
      var view = $("view" + t.charAt(0).toUpperCase() + t.slice(1));
      var btn = $("tab" + t.charAt(0).toUpperCase() + t.slice(1));
      if (view) view.classList.toggle("hidden", t !== tab);
      if (btn) btn.classList.toggle("is-active", t === tab);
    });
    if (tab !== "arcade" && window.ArcadeShooter && window.ArcadeShooter.onTabHide) window.ArcadeShooter.onTabHide();
    if (tab === "arcade" && window.ArcadeShooter && window.ArcadeShooter.onTabShow) window.ArcadeShooter.onTabShow();
    if (tab === "play") renderSetup();
    if (tab === "vocab") renderVocab();
    if (tab === "board") renderBoard();
    if (tab === "play" && game && !$("screenGame").classList.contains("hidden")) focusInput();
  }

  function showScreen(name) {
    $("screenSetup").classList.toggle("hidden", name !== "setup");
    $("screenGame").classList.toggle("hidden", name !== "game");
    $("screenResult").classList.toggle("hidden", name !== "result");
  }

  // ------------------------------------------------------------ 設定畫面（分組＋精熟度）
  function renderSetup() {
    $("modeChallenge").classList.toggle("is-active", prefs.mode === "challenge");
    $("modeDaily").classList.toggle("is-active", prefs.mode === "daily");
    $("modeEndless").classList.toggle("is-active", prefs.mode === "endless");
    $("roundSizeRow").classList.toggle("hidden", prefs.mode !== "challenge");
    $("dailyRow").classList.toggle("hidden", prefs.mode !== "daily");
    $("scopeSection").classList.toggle("hidden", prefs.mode === "daily");
    $("roundSize").value = String(prefs.roundSize);
    $("dailyStage").value = prefs.dailyStage || "ALL";
    $("dailyDateLabel").textContent = "📅 今日挑戰（" + todayKey() + "）";

    ["easy", "medium", "hard"].forEach(function (d) {
      $("diff" + d.charAt(0).toUpperCase() + d.slice(1)).classList.toggle("is-active", prefs.difficulty === d);
    });

    // 計算各分級字數與已精熟數
    var countByLv = {}, masteredByLv = {};
    allWords.forEach(function (w) {
      countByLv[w.level] = (countByLv[w.level] || 0) + 1;
      var st = stats[w.id];
      if (st && st.c > 0 && !st.review) masteredByLv[w.level] = (masteredByLv[w.level] || 0) + 1;
    });

    var groupsBox = $("levelGroups");
    groupsBox.innerHTML = "";
    REG.GROUPS.forEach(function (grp) {
      var wrap = document.createElement("div");
      wrap.className = "level-group";

      var groupLevels = REG.LEVELS.filter(function (l) { return l.groupId === grp.id; });
      var activeIds = groupLevels.filter(function (l) { return l.status === "active"; }).map(function (l) { return l.id; });
      var allSelected = activeIds.length > 0 && activeIds.every(function (id) { return prefs.levels.indexOf(id) !== -1; });

      var head = document.createElement("div");
      head.className = "level-group-head";
      head.innerHTML = '<span class="level-group-title">' + esc(grp.name) + "</span>" +
        (grp.selectable
          ? '<button type="button" class="btn btn-secondary btn-sm btn-group-toggle" data-group="' + esc(grp.id) + '">' +
            (allSelected ? "取消全選" : "一鍵全選") + "</button>"
          : "");
      wrap.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "level-grid";
      groupLevels.forEach(function (lv) {
        var count = countByLv[lv.id] || 0;
        var mastered = masteredByLv[lv.id] || 0;
        var pct = count ? Math.round(mastered / count * 100) : 0;
        var locked = lv.status !== "active";
        var b = document.createElement("button");
        b.type = "button";
        b.className = "level-card" + (locked ? " is-locked" : "") + (!locked && prefs.levels.indexOf(lv.id) !== -1 ? " is-active" : "");
        b.style.setProperty("--lv-color", lv.color);
        b.dataset.level = lv.id;
        b.innerHTML = '<span class="lv-badge" style="background:' + lv.color + '">' + esc(lv.badge) + "</span>" +
          '<span class="lv-name">' + esc(lv.name) + "</span>" +
          '<span class="lv-desc">' + esc(lv.description) + "</span>" +
          '<span class="lv-count">' + (locked ? "🔒 即將推出" : count + " 字") + "</span>" +
          (!locked && count > 0
            ? '<div class="lv-mastery"><div class="lv-mastery-text"><span>已精熟 ' + mastered + "/" + count + "</span><span>" + pct + '%</span></div><div class="lv-bar"><div class="lv-bar-fill" style="width:' + pct + '%"></div></div></div>'
            : "");
        grid.appendChild(b);
      });
      wrap.appendChild(grid);
      groupsBox.appendChild(wrap);
    });

    renderChips("topicChips", REG.TOPICS, prefs.topics, "topic");
    renderChips("posChips", REG.POS_LIST, prefs.pos, "pos");
    $("sourceSelect").value = prefs.source;
    $("requireCorrection").checked = prefs.requireCorrection !== false;
    $("autoSpeak").checked = !!prefs.autoSpeak;
    $("autoSpeakOnLoad").checked = !!prefs.autoSpeakOnLoad;
    syncSpeedUI();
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
    $("matchCount").textContent = prefs.mode === "daily" ? String(Math.min(CFG.DAILY_COUNT || 15, n)) + "（今日固定）" : String(n);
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
    var reviewCount = allWords.filter(function (w) { return stats[w.id] && stats[w.id].review; }).length;
    $("btnSetupResetWrong").classList.toggle("hidden", prefs.source !== "wrong" || reviewCount === 0);
  }

  // ------------------------------------------------------------ 遊戲流程
  function startGame(revengePool) {
    var isRevenge = Array.isArray(revengePool) && revengePool.length > 0;
    var pool = isRevenge ? revengePool.slice() : getPool();
    if (!pool.length) { toast("沒有符合條件的單字", true); return; }
    AU.unlock();
    var queue, dailyRng = null;
    if (isRevenge) {
      queue = shuffle(pool);
    } else if (prefs.mode === "daily") {
      var sortedPool = pool.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      dailyRng = seededRng(todayKey() + "|" + (prefs.dailyStage || "ALL"));
      queue = shuffle(sortedPool, dailyRng).slice(0, CFG.DAILY_COUNT || 15);
    } else {
      queue = shuffle(pool);
      if (prefs.mode === "challenge") queue = queue.slice(0, prefs.roundSize);
    }
    game = {
      mode: isRevenge ? "challenge" : prefs.mode,
      difficulty: prefs.difficulty,
      stage: isRevenge ? "mixed" : currentStageTag(),
      scope: isRevenge ? "錯題雪恥戰" : scopeLabel(),
      pool: pool, queue: queue, idx: 0, dailyRng: dailyRng,
      score: 0, combo: 0, maxCombo: 0, correct: 0, answered: 0, wrongItems: [],
      startedAt: Date.now(), cur: null, finished: false, submitted: false, target: queue.length
    };
    showScreen("game");
    loadQuestion();
  }

  function loadQuestion() {
    var item = game.queue[game.idx];
    var clueRng = game.mode === "daily" ? seededRng(todayKey() + "|clue|" + item.id) : null;
    var reveal = generateClueIndices(item.word, game.difficulty, clueRng);
    game.cur = {
      item: item, reveal: reveal, hints: 0, answered: false,
      needsCorrection: false, wrongAttempt: null, wrongCount: 0, skipped: false,
      retries: 0, isReview: !!(stats[item.id] && stats[item.id].review)
    };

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
    input.placeholder = "直接打字作答（或按 / 聚焦），Enter 送出";
    $("tilesLabel").classList.add("hidden");
    $("tilesLabel").textContent = "";
    $("correctionRow").classList.add("hidden");
    $("correctionTiles").innerHTML = "";
    $("feedback").classList.add("hidden");
    $("btnSubmit").disabled = false;
    $("btnSubmit").innerHTML = '送出 <kbd>Enter</kbd>';
    $("btnHint").disabled = false;
    $("btnSkip").disabled = false;
    $("qCard").classList.remove("shake");

    renderTiles();
    updateHud();
    focusInput();
    if (prefs.autoSpeakOnLoad) AU.speak(item.word);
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
    if (game.mode === "challenge" || game.mode === "daily") {
      var prefix = game.mode === "daily" ? "📅 每日第 " : "第 ";
      $("hudProgressText").textContent = prefix + Math.min(game.idx + 1, game.target) + " / " + game.target + " 題";
      $("hudProgressFill").style.width = Math.round(game.idx / game.target * 100) + "%";
    } else {
      $("hudProgressText").textContent = "無盡練習 ・ 已作答 " + game.answered + " 題";
      $("hudProgressFill").style.width = "100%";
    }
  }

  function computeTileSize(len) {
    return len <= 10 ? 44 : Math.max(22, 44 - (len - 10) * 2);
  }

  function countWrongSlots(rawInput, target) {
    var lowerTarget = target.toLowerCase();
    var inp = String(rawInput || "").trim().toLowerCase().replace(/\s+/g, " ");
    var maxLen = Math.max(inp.length, lowerTarget.length);
    var wrong = 0;
    for (var i = 0; i < maxLen; i++) {
      if (i >= lowerTarget.length) {
        wrong++;
      } else if (!/[A-Za-z]/.test(target[i])) {
        continue;
      } else if (i >= inp.length || inp[i] !== lowerTarget[i]) {
        wrong++;
      }
    }
    return Math.max(1, wrong);
  }

  function renderWrongTopTiles(rawInput, target, skipped) {
    var lowerTarget = target.toLowerCase();
    var inp = String(rawInput || "").trim().toLowerCase().replace(/\s+/g, " ");
    var L = target.length;
    var total = skipped ? L : Math.max(L, inp.length);
    var size = computeTileSize(total);
    var box = $("tiles");
    var corrBox = $("correctionTiles");
    box.style.setProperty("--tile-size", size + "px");
    corrBox.style.setProperty("--tile-size", size + "px");

    var html = "";
    for (var i = 0; i < total; i++) {
      var cls = "tile", ch = "";
      if (skipped) {
        if (!/[A-Za-z]/.test(target[i])) {
          cls += " is-fixed"; ch = target[i];
        } else {
          cls += " is-wrong-mark is-miss"; ch = "_";
        }
      } else if (i >= L) {
        cls += " is-wrong-mark is-overflow"; ch = inp[i];
      } else if (!/[A-Za-z]/.test(target[i])) {
        cls += " is-fixed"; ch = target[i];
      } else if (i >= inp.length) {
        cls += " is-wrong-mark is-miss"; ch = "_";
      } else if (inp[i] === lowerTarget[i]) {
        cls += " is-correct"; ch = inp[i];
      } else {
        cls += " is-wrong-mark"; ch = inp[i];
      }
      html += '<span class="' + cls + '">' + esc(ch) + "</span>";
    }
    box.innerHTML = html;

    var letters = target.replace(/[^A-Za-z]/g, "").length;
    var wrongCount = skipped ? letters : countWrongSlots(inp, target);
    var lbl = $("tilesLabel");
    lbl.textContent = skipped
      ? "原本作答（已跳過，共 " + letters + " 格）"
      : "原本作答（共錯 " + wrongCount + " 格）";
    lbl.classList.remove("hidden");
    return wrongCount;
  }

  function renderCorrectionTiles(done) {
    var cur = game.cur;
    var target = cur.item.word;
    var lowerTarget = target.toLowerCase();
    var typed = $("answerInput").value.toLowerCase();
    var L = target.length;
    var wrongLen = cur.skipped ? L : Math.max(L, (cur.wrongAttempt || "").length);
    var total = done ? wrongLen : Math.max(wrongLen, typed.length);
    var size = computeTileSize(total);
    $("tiles").style.setProperty("--tile-size", size + "px");
    var corrBox = $("correctionTiles");
    corrBox.style.setProperty("--tile-size", size + "px");

    $("correctionLabel").textContent = done ? "正確拼字" : "正確訂正";
    $("correctionRow").classList.remove("hidden");

    var html = "";
    for (var i = 0; i < total; i++) {
      if (i >= L) {
        if (!done && i < typed.length) {
          html += '<span class="tile is-wrong-mark is-overflow">' + esc(typed[i]) + "</span>";
        } else {
          html += '<span class="tile" style="visibility:hidden" aria-hidden="true">_</span>';
        }
        continue;
      }
      var cls = "tile", ch = "";
      if (!/[A-Za-z]/.test(target[i])) {
        cls += " is-fixed"; ch = target[i];
      } else if (done) {
        cls += " is-correct"; ch = target[i];
      } else if (i < typed.length) {
        cls += typed[i] === lowerTarget[i] ? " is-correct" : " is-wrong-mark";
        ch = typed[i];
      } else {
        cls += " is-guide-cool"; ch = target[i];
      }
      if (!done && i === typed.length && i < L && !cur.answered) cls += " is-cursor-cyan";
      html += '<span class="' + cls + '">' + esc(ch) + "</span>";
    }
    corrBox.innerHTML = html;
  }

  function renderTiles(answerState) {
    var cur = game.cur;
    if (!answerState && cur.needsCorrection) {
      renderCorrectionTiles(false);
      return;
    }
    var target = cur.item.word;
    var typed = $("answerInput").value.toLowerCase();
    var lowerTarget = target.toLowerCase();
    var L = target.length;
    var box = $("tiles");
    var total = Math.max(L, typed.length);
    var size = computeTileSize(total);
    box.style.setProperty("--tile-size", size + "px");
    var mode = answerState || "";
    var html = "";
    for (var i = 0; i < total; i++) {
      var cls = "tile", ch = "";
      if (i >= L) {
        cls += " is-overflow"; ch = typed[i];
      } else if (!/[A-Za-z]/.test(target[i])) {
        cls += " is-fixed"; ch = target[i];
      } else if (mode === "correct") {
        cls += " is-correct"; ch = target[i];
      } else if (i < typed.length) {
        cls += " is-typed";
        ch = typed[i];
        if (cur.reveal.has(i) && typed[i] !== lowerTarget[i]) cls += " is-conflict";
      } else if (cur.reveal.has(i)) {
        cls += " is-hint"; ch = target[i];
      } else {
        cls += " is-empty"; ch = "_";
      }
      if (mode === "" && i === typed.length && i < L && !cur.answered) cls += " is-cursor";
      html += '<span class="' + cls + '">' + esc(ch) + "</span>";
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

  function relatedSynonymsHtml(item) {
    var list = Array.from(SYN.getSynonymsForItem(item, allWords)).slice(0, 8);
    if (!list.length) return "";
    return '<div class="syn-row"><span>🔗 相關同義字：</span>' +
      list.map(function (s) { return '<span class="syn-pill">' + esc(s) + "</span>"; }).join("") +
      "</div>";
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
    var wasFirst = !(s.c > 0);
    var wasReview = !!s.review;
    if (ok) { s.c++; s.review = false; } else { s.w++; s.review = true; }
    stats[item.id] = s;
    saveStats();
    renderStats();
    if (ok) {
      var base = prefs.difficulty === "hard" ? 13 : (prefs.difficulty === "easy" ? 8 : 10);
      var bonus = (wasFirst ? 8 : 0) + (wasReview ? 10 : 0);
      addXp(base + bonus, false);
    }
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

  function enterCorrectionMode(item, rawInput, skipped) {
    var cur = game.cur;
    cur.needsCorrection = true;
    cur.answered = false;
    cur.wrongAttempt = String(rawInput || "").trim().toLowerCase().replace(/\s+/g, " ");
    cur.skipped = !!skipped;
    cur.wrongCount = renderWrongTopTiles(cur.wrongAttempt, item.word, cur.skipped);

    var inp = $("answerInput");
    inp.readOnly = false;
    inp.value = "";
    inp.placeholder = "請照著下排正確拼字重打：" + item.word;
    $("btnSubmit").innerHTML = '確認訂正 <kbd>Enter</kbd>';
    $("btnHint").disabled = true;
    $("btnSkip").disabled = true;

    renderCorrectionTiles(false);
    var title = cur.skipped ? "⏭ 已跳過" : "✘ 答錯了（錯 " + cur.wrongCount + " 格）";
    var body = '<div>請照著下排正確拼字重打 <b class="corr-inline-word">' + esc(item.word) + "</b>（" + esc(item.pos) + " " + esc(item.meaning) + "），按 Enter 進入下一題</div>" + relatedSynonymsHtml(item);
    showFeedback("is-bad", title, body, false);
    focusInput();
  }

  function submitAnswer() {
    if (!game || !game.cur) return;
    if (game.cur.answered) { nextQuestion(); return; }
    var cur = game.cur, item = cur.item;

    // 強制訂正重打模式
    if (cur.needsCorrection) {
      var typed = $("answerInput").value.trim().toLowerCase().replace(/\s+/g, " ");
      if (!typed) { focusInput(); return; }
      if (typed === item.word.toLowerCase()) {
        cur.needsCorrection = false;
        cur.answered = true;
        var inpOk = $("answerInput");
        inpOk.readOnly = true;
        AU.playCorrect(1);
        renderCorrectionTiles(true);
        $("qCard").classList.remove("flash-good"); void $("qCard").offsetWidth; $("qCard").classList.add("flash-good");
        toast("✅ 訂正完成！");
        var finishedCur = cur;
        setTimeout(function () { if (game && game.cur === finishedCur) nextQuestion(); }, 220);
      } else {
        AU.playWrong();
        $("qCard").classList.remove("shake"); void $("qCard").offsetWidth; $("qCard").classList.add("shake");
        toast("還沒拼對喔！請照著下排重打：" + item.word, true);
        var inpRetry = $("answerInput");
        inpRetry.focus(); inpRetry.select();
      }
      return;
    }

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

    var ok = res.status === "correct" || res.status === "synonym_correct";
    var synHtml = relatedSynonymsHtml(item);
    game.answered++;
    $("btnHint").disabled = true;
    $("btnSkip").disabled = true;

    if (ok) {
      cur.answered = true;
      $("answerInput").readOnly = true;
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
        "<div><b>" + esc(item.word) + "</b> （" + esc(item.pos) + "）" + esc(item.meaning) + "</div>" + extra + comboTxt + synHtml, true);
      updateHud();
      if (prefs.autoSpeak) AU.speak(item.word);
      focusInput();
    } else {
      game.combo = 0;
      game.wrongItems.push(item);
      recordStat(item, false);
      AU.playWrong();
      $("qCard").classList.remove("shake"); void $("qCard").offsetWidth; $("qCard").classList.add("shake");
      updateHud();
      if (prefs.autoSpeak) AU.speak(item.word);
      if (prefs.requireCorrection !== false) {
        enterCorrectionMode(item, res.input, false);
      } else {
        cur.answered = true;
        cur.wrongAttempt = res.input;
        cur.skipped = false;
        cur.wrongCount = renderWrongTopTiles(res.input, item.word, false);
        $("answerInput").readOnly = true;
        renderCorrectionTiles(true);
        showFeedback("is-bad", "✘ 答錯了（錯 " + cur.wrongCount + " 格）",
          '<div>正確拼字：<b class="corr-inline-word">' + esc(item.word) + "</b>（" + esc(item.pos) + " " + esc(item.meaning) + "）</div>" + synHtml, true);
        focusInput();
      }
    }
  }

  function skipQuestion() {
    if (!game || !game.cur || game.cur.answered || game.cur.needsCorrection) return;
    var cur = game.cur, item = cur.item;
    game.answered++;
    game.combo = 0;
    game.wrongItems.push(item);
    recordStat(item, false);
    AU.playWrong();
    updateHud();
    if (prefs.autoSpeak) AU.speak(item.word);
    if (prefs.requireCorrection !== false) {
      enterCorrectionMode(item, "", true);
    } else {
      cur.answered = true;
      cur.wrongAttempt = "";
      cur.skipped = true;
      cur.wrongCount = renderWrongTopTiles("", item.word, true);
      $("answerInput").readOnly = true;
      $("btnHint").disabled = true;
      $("btnSkip").disabled = true;
      renderCorrectionTiles(true);
      showFeedback("is-bad", "⏭ 已跳過",
        '<div>正確拼字：<b class="corr-inline-word">' + esc(item.word) + "</b>（" + esc(item.pos) + " " + esc(item.meaning) + "）</div>" + relatedSynonymsHtml(item), true);
      focusInput();
    }
  }

  function useHint() {
    if (!game || !game.cur || game.cur.answered || game.cur.needsCorrection) return;
    var cur = game.cur, t = cur.item.word;
    var candidates = [];
    for (var i = 0; i < t.length; i++) if (/[A-Za-z]/.test(t[i]) && !cur.reveal.has(i)) candidates.push(i);
    if (candidates.length <= 1) { toast("只剩最後一個字母了，加油！"); focusInput(); return; }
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
    if ((game.mode === "challenge" || game.mode === "daily") && game.idx >= game.queue.length) { finishGame(true); return; }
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
    if ((game.mode === "challenge" || game.mode === "daily") && game.score > (best.score || 0)) {
      best.score = game.score; save(KEYS.BEST, best); newBest = true;
    }
    renderStats();

    var isTimedStage = game.mode === "challenge" || game.mode === "daily";
    $("resultTitle").textContent = isTimedStage
      ? (completed ? (stars >= 2 ? (game.mode === "daily" ? "DAILY CLEAR!" : "STAGE CLEAR!") : "GAME OVER... 再接再厲") : "STAGE ENDED")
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
    lastRoundWrongs = [];
    game.wrongItems.forEach(function (it) {
      if (seen[it.id]) return; seen[it.id] = 1;
      lastRoundWrongs.push(it);
      wrongHtml += '<span class="wrong-item">' + esc(it.word) + " " + esc(it.meaning) + "</span>";
    });
    $("resultWrongList").innerHTML = wrongHtml ? "<div class='note'>這回合的錯題（已收進錯題本）：</div>" + wrongHtml : "";
    if ($("btnRetryWrong")) {
      $("btnRetryWrong").classList.toggle("hidden", lastRoundWrongs.length === 0);
      $("btnRetryWrong").textContent = "🔥 本局錯字雪恥重練（" + lastRoundWrongs.length + " 字）";
    }

    var canSubmit = isTimedStage && completed && total >= 5;
    $("submitScoreBox").classList.toggle("hidden", !canSubmit);
    var prevBox = $("classicRankPreview");
    if (prevBox) prevBox.classList.add("hidden");
    var noteEl = $("submitScoreNote");
    if (canSubmit) {
      noteEl.classList.add("hidden");
      estimateRank(game.score, false).then(function (rk) {
        if (!prevBox || !game || game.submitted) return;
        if (rk.rank === 1) {
          prevBox.textContent = "👑 上傳即登頂「經典打字榜」第 1 名！";
          prevBox.classList.remove("hidden");
        } else if (rk.rank <= 10) {
          prevBox.textContent = "🔥 上傳即衝上「經典打字榜」第 " + rk.rank + " 名！";
          prevBox.classList.remove("hidden");
        }
      });
    } else {
      noteEl.classList.remove("hidden");
      if (!isTimedStage) noteEl.textContent = "💡 「無盡練習」為自由背誦模式；完成 5 題以上的「闖關挑戰」或「每日挑戰」即可上傳排行榜！";
      else if (!completed) noteEl.textContent = "💡 提前結束的回合不計入排行榜，完成整個回合即可上榜！";
      else noteEl.textContent = "💡 單回合需至少完成 5 題才可上傳排行榜。";
    }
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
    var rk = getRankInfo().current;
    LB.submitEntry({
      playerName: chk.name, rankTag: getRankTag(), rankLevel: rk.level,
      score: game.score, accuracy: game.accuracy, correctCount: game.correct,
      totalCount: game.answered, maxCombo: game.maxCombo, difficulty: game.difficulty,
      stage: game.stage, scopeLabel: game.scope, avgMsPerQuestion: Math.round(game.elapsed / Math.max(1, game.answered))
    }).then(function (saved) {
      game.submitted = true;
      if (saved && saved._cloudSynced === false) {
        toast("⚠️ 雲端上傳失敗（" + (saved._cloudError || "請檢查設定") + "），已暫存本機排行榜", true);
      } else {
        toast(LB.isCloudEnabled() ? "🏆 已同步上傳至雲端排行榜！" : "🏆 已上傳本機排行榜！");
      }
      // 切至經典打字榜並重設篩選確保立刻看到剛上傳的成績
      setBoardTab("classic");
      $("boardStage").value = "ALL";
      $("boardDiff").value = "ALL";
      showTab("board");
    }).catch(function (err) {
      $("btnSubmitScore").disabled = false;
      toast(err && err.message ? err.message : "上傳失敗", true);
    });
  }

  function quitGame() {
    if (!game) return;
    if (game.answered === 0) { game = null; showScreen("setup"); renderSetup(); return; }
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
        (s && s.review ? '<button type="button" class="mini-btn act-clear-wrong" title="移出錯題本">✅</button>' : "") +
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

  // ------------------------------------------------------------ 排行榜（雙分頁：街機射擊榜 ｜ 經典打字榜）
  function inferArcadeMode(e) {
    if (e.arcadeMode) return e.arcadeMode;
    var s = String(e.scopeLabel || "");
    if (s.indexOf("無盡") !== -1) return "endless";
    return "stage";
  }

  function inferLoadoutTag(e) {
    if (e.loadoutTag) return e.loadoutTag;
    var s = String(e.scopeLabel || "");
    var cls = s.indexOf("重裝") !== -1 || s.indexOf("泰坦") !== -1 ? "🛡️泰坦"
      : (s.indexOf("暗影") !== -1 ? "🗡️暗影" : "🟢突擊");
    var wpn = s.indexOf("MA5") !== -1 ? "🔫MA5" : "⚡蓄力砲";
    return cls + "・" + wpn;
  }

  function cleanArcadeScope(e) {
    var s = String(e.scopeLabel || "");
    return s.replace(/^🔫\s*射擊(\[[^\]]+\]|\([^)]+\))?\s*/, "").trim() || s;
  }

  function setBoardTab(tab) {
    boardTab = tab === "classic" ? "classic" : "arcade";
    $("boardTabArcade").classList.toggle("is-active", boardTab === "arcade");
    $("boardTabClassic").classList.toggle("is-active", boardTab === "classic");
    $("boardArcadeMode").classList.toggle("hidden", boardTab !== "arcade");
    $("boardStage").classList.toggle("hidden", boardTab !== "classic");
    if ($("boardHeadScope")) {
      $("boardHeadScope").textContent = boardTab === "arcade" ? "機體／武器／範圍" : "範圍";
    }
  }

  function estimateRank(score, isArcade) {
    return LB.fetchEntries().then(function (list) {
      var relevant = list.filter(function (e) {
        var arc = inferEntryStage(e) === "arcade";
        return isArcade ? arc : !arc;
      });
      var higher = 0;
      relevant.forEach(function (e) { if ((e.score || 0) > score) higher++; });
      return { rank: higher + 1, total: relevant.length };
    }).catch(function () { return { rank: 999, total: 0 }; });
  }

  function renderBoard() {
    setBoardTab(boardTab);
    var cloud = LB.isCloudEnabled();
    $("boardMode").textContent = cloud ? "（即時同步）" : "（本機）";
    var notice = $("boardCloudNotice");
    notice.classList.toggle("is-cloud", cloud);
    notice.textContent = cloud
      ? "🌐 全站即時排行榜 — 所有手機與電腦同步更新"
      : "📱 個人排行榜（成績儲存在目前裝置）";
    document.querySelectorAll(".admin-col").forEach(function (el) { el.classList.toggle("hidden", !isAdmin); });
    $("boardBody").innerHTML = '<tr><td colspan="9" class="note">載入中…</td></tr>';
    LB.fetchEntries().then(function (list) {
      if (cloud && LB.lastCloudError) {
        notice.classList.remove("is-cloud");
        notice.textContent = "⚠️ 暫時無法連線至雲端排行榜，目前顯示此裝置紀錄" + (isAdmin ? "（" + LB.lastCloudError + "）" : "");
      }

      var myTotal = list.filter(function (e) { return LB.isMyEntry(e); }).length;
      if ($("btnRenameMyBoard")) $("btnRenameMyBoard").classList.toggle("hidden", myTotal === 0);

      var df = $("boardDiff").value;
      var st = $("boardStage").value;
      var am = $("boardArcadeMode").value;
      var dedup = !!($("boardTopPerPlayer") && $("boardTopPerPlayer").checked);

      var rows = list.filter(function (e) {
        var entryStage = inferEntryStage(e);
        var isArc = entryStage === "arcade";
        if (boardTab === "arcade") {
          if (!isArc) return false;
          if (am !== "ALL" && inferArcadeMode(e) !== am) return false;
        } else {
          // 經典打字榜（含「全部學制」）完全排除街機射擊！
          if (isArc) return false;
          if (st !== "ALL" && entryStage !== st) return false;
        }
        if (df !== "ALL" && e.difficulty !== df) return false;
        return true;
      });

      if (dedup) {
        var seenPlayers = {};
        rows = rows.filter(function (e) {
          var key = String(e.playerName || "").trim().toLowerCase();
          if (seenPlayers[key]) return false;
          seenPlayers[key] = 1;
          return true;
        });
      }

      var html = "";
      rows.slice(0, 100).forEach(function (e, i) {
        var mine = LB.isMyEntry(e);
        var warn = isAdmin && e.flaggedReason ? ' <span class="warn-tag" title="' + esc(e.flaggedReason) + '">⚠️</span>' : "";
        var rkHtml = e.rankTag
          ? '<span class="lb-rank-tag' + ((e.rankLevel || 0) >= 10 ? " is-chief" : "") + '">' + esc(e.rankTag) + "</span>"
          : "";
        var youHtml = mine ? '<span class="you-tag">YOU</span><button type="button" class="mini-btn self-ren" title="修改我的顯示名稱">✏️</button>' : "";
        var scopeHtml = boardTab === "arcade"
          ? '<span class="loadout-tag">' + esc(inferLoadoutTag(e)) + "</span>" + esc(cleanArcadeScope(e))
          : esc(e.scopeLabel);
        var trCls = (i === 0 ? "rank-1" : "") + (mine ? " row-mine" : "");
        html += '<tr class="' + trCls.trim() + '" data-id="' + esc(e.id) + '" data-name="' + esc(e.playerName) + '" data-mine="' + (mine ? "1" : "0") + '">' +
          "<td>" + (i === 0 ? "👑" : i + 1) + "</td><td>" + rkHtml + esc(e.playerName) + youHtml + warn + "</td><td>" + esc(e.score) + "</td>" +
          "<td>" + esc(e.accuracy) + "%</td><td>" + esc(e.maxCombo) + "</td><td>" + esc(DIFF_NAME[e.difficulty] || e.difficulty) + "</td>" +
          "<td>" + scopeHtml + "</td><td>" + esc(new Date(e.createdAt).toLocaleDateString()) + "</td>" +
          (isAdmin ? '<td><button type="button" class="mini-btn adm-del" title="刪除此筆">🗑</button><button type="button" class="mini-btn adm-ren" title="改名">✏️</button><button type="button" class="mini-btn adm-kick" title="踢除並封鎖">🚫</button></td>' : "") + "</tr>";
      });
      $("boardBody").innerHTML = html || '<tr><td colspan="9" class="note">這個篩選條件下還沒有紀錄，快去挑戰上榜吧！</td></tr>';
    });
  }

  // ------------------------------------------------------------ 版本更新日誌
  function openChangelog() {
    var builtIn = REG.getAllBuiltInWords();
    var jhCount = builtIn.filter(function (w) { return w.level.indexOf("jh") === 0; }).length;
    var hsCount = builtIn.filter(function (w) { return w.level.indexOf("hs") === 0; }).length;
    var toeicCount = builtIn.filter(function (w) { return w.level.indexOf("toeic") === 0; }).length;
    var semiCount = builtIn.filter(function (w) { return w.level === "semi"; }).length;
    $("changelogStats").innerHTML =
      '<div class="stat"><span class="stat-label">目前版本</span><strong class="stat-value">v' + esc(CFG.VERSION) + "</strong></div>" +
      '<div class="stat"><span class="stat-label">國中會考</span><strong class="stat-value">' + jhCount + "</strong></div>" +
      '<div class="stat"><span class="stat-label">高中學測</span><strong class="stat-value">' + hsCount + "</strong></div>" +
      '<div class="stat"><span class="stat-label">多益 TOEIC</span><strong class="stat-value">' + toeicCount + "</strong></div>" +
      '<div class="stat"><span class="stat-label">半導體製程</span><strong class="stat-value">' + semiCount + "</strong></div>" +
      '<div class="stat"><span class="stat-label">自建單字</span><strong class="stat-value">' + customWords.length + "</strong></div>";
    $("changelogList").innerHTML = (CFG.CHANGELOG || []).map(function (c) {
      return '<div class="changelog-entry"><h3>v' + esc(c.version) + " (" + esc(c.date) + ")</h3><ul>" +
        c.items.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") +
        "</ul></div>";
    }).join("");
    $("changelogModal").classList.remove("hidden");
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
    return !$("adminLoginModal").classList.contains("hidden") ||
      !$("adminPanelModal").classList.contains("hidden") ||
      !$("changelogModal").classList.contains("hidden") ||
      !$("rankModal").classList.contains("hidden") ||
      !$("previewModal").classList.contains("hidden");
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
    $("cloudTestMsg").textContent = "";
    $("newKeyInput").value = "";
    var rkSel = $("adminLevelSelect");
    rkSel.innerHTML = getRanks().map(function (r) {
      return '<option value="' + r.level + '">' + esc(r.icon) + " Lv." + r.level + " " + esc(r.title) + " (" + r.xp + " XP)</option>";
    }).join("");
    rkSel.value = String(getRankInfo().current.level);
    $("adminUnlockAll").checked = !!profile.unlockAll;
    renderBanLists();
    $("adminPanelModal").classList.remove("hidden");
  }

  // ------------------------------------------------------------ 事件綁定
  function bind() {
    $("tabArcade").addEventListener("click", function () { showTab("arcade"); });
    $("tabPlay").addEventListener("click", function () { showTab("play"); });
    $("tabVocab").addEventListener("click", function () { showTab("vocab"); });
    $("tabBoard").addEventListener("click", function () { showTab("board"); });
    $("btnStatWrongBook").addEventListener("click", function () {
      $("vocabStatus").value = "WRONG";
      vocabPage = 1;
      showTab("vocab");
    });

    $("btnVersion").textContent = "v" + CFG.VERSION;
    $("btnVersion").addEventListener("click", openChangelog);
    $("btnCloseChangelog").addEventListener("click", function () { $("changelogModal").classList.add("hidden"); });

    function syncMute() { $("btnMute").textContent = AU.isMuted() ? "🔇" : "🔊"; }
    $("btnMute").addEventListener("click", function () { AU.setMuted(!AU.isMuted()); syncMute(); if (!AU.isMuted()) { AU.unlock(); AU.playKey(); } });
    syncMute();

    $("appTitle").addEventListener("click", onTitleClick);
    $("btnAdminBadge").addEventListener("click", openAdminPanel);

    // 設定
    $("modeChallenge").addEventListener("click", function () { prefs.mode = "challenge"; savePrefs(); renderSetup(); });
    $("modeDaily").addEventListener("click", function () { prefs.mode = "daily"; savePrefs(); renderSetup(); });
    $("modeEndless").addEventListener("click", function () { prefs.mode = "endless"; savePrefs(); renderSetup(); });
    $("roundSize").addEventListener("change", function () { prefs.roundSize = parseInt($("roundSize").value, 10) || 10; savePrefs(); updateMatch(); });
    $("dailyStage").addEventListener("change", function () { prefs.dailyStage = $("dailyStage").value; savePrefs(); updateMatch(); });
    document.querySelectorAll("#viewPlay .diff-card").forEach(function (b) {
      b.addEventListener("click", function () { prefs.difficulty = b.dataset.diff; savePrefs(); renderSetup(); });
    });
    $("levelGroups").addEventListener("click", function (e) {
      var grpBtn = e.target.closest(".btn-group-toggle");
      if (grpBtn) {
        var ids = REG.getLevelsByGroup(grpBtn.dataset.group).map(function (l) { return l.id; });
        var allSelected = ids.every(function (id) { return prefs.levels.indexOf(id) !== -1; });
        if (allSelected) {
          prefs.levels = prefs.levels.filter(function (id) { return ids.indexOf(id) === -1; });
        } else {
          ids.forEach(function (id) { if (prefs.levels.indexOf(id) === -1) prefs.levels.push(id); });
        }
        if (prefs.source !== "filter") prefs.source = "filter";
        savePrefs(); renderSetup();
        return;
      }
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
    $("btnSetupResetWrong").addEventListener("click", function () {
      var ids = allWords.filter(function (w) { return stats[w.id] && stats[w.id].review; }).map(function (w) { return w.id; });
      if (!ids.length) { toast("錯題本目前是空的"); return; }
      if (!confirm("確定清空全部 " + ids.length + " 筆錯題？（將保留已精熟進度與最高分）")) return;
      var n = resetWrongByIds(ids);
      toast("🧹 已清空 " + n + " 筆錯題！");
    });
    $("requireCorrection").addEventListener("change", function () { prefs.requireCorrection = $("requireCorrection").checked; savePrefs(); });
    $("autoSpeak").addEventListener("change", function () { prefs.autoSpeak = $("autoSpeak").checked; savePrefs(); });
    $("autoSpeakOnLoad").addEventListener("change", function () { prefs.autoSpeakOnLoad = $("autoSpeakOnLoad").checked; savePrefs(); });
    $("speechRate").addEventListener("change", function () {
      var r = parseFloat($("speechRate").value) || 0.9;
      prefs.speechRate = r; AU.setSpeechRate(r); savePrefs(); syncSpeedUI();
    });
    $("btnSpeedToggle").addEventListener("click", function () {
      var next = AU.getSpeechRate() <= 0.75 ? 0.9 : 0.7;
      prefs.speechRate = next; AU.setSpeechRate(next); savePrefs(); syncSpeedUI();
      toast(next <= 0.75 ? "🐢 已切換慢速朗讀 (0.7x)" : "🔊 已切換正常語速 (0.9x)");
      if (game && game.cur) AU.speak(game.cur.item.word);
      focusInput();
    });
    $("btnStart").addEventListener("click", startGame);

    // 遊戲
    $("answerForm").addEventListener("submit", function (e) { e.preventDefault(); submitAnswer(); });
    $("answerInput").addEventListener("input", function (e) {
      if (!game || !game.cur || game.cur.answered) return;
      if (e.inputType !== "deleteContentBackward") AU.playKey();
      renderTiles();
    });
    $("qCard").addEventListener("click", function (e) {
      if (!e.target.closest("button") && !e.target.closest("input") && game && game.cur && !game.cur.answered) focusInput();
    });
    $("btnHint").addEventListener("click", useHint);
    $("btnSpeak").addEventListener("click", function () { AU.unlock(); if (game && game.cur) AU.speak(game.cur.item.word); focusInput(); });
    $("btnSkip").addEventListener("click", skipQuestion);
    $("btnNext").addEventListener("click", nextQuestion);
    $("btnQuit").addEventListener("click", quitGame);

    // 結算
    $("btnSubmitScore").addEventListener("click", submitScore);
    $("resultName").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submitScore(); } });
    $("btnPlayAgain").addEventListener("click", function () { startGame(); });
    $("btnRetryWrong").addEventListener("click", function () { if (lastRoundWrongs.length) startGame(lastRoundWrongs); });
    $("btnBackSetup").addEventListener("click", function () { game = null; showScreen("setup"); renderSetup(); });

    // 軍階與戰前預覽視窗
    $("btnRankBar").addEventListener("click", openRankModal);
    $("btnCloseRank").addEventListener("click", function () { $("rankModal").classList.add("hidden"); });
    $("btnClosePreview").addEventListener("click", function () { $("previewModal").classList.add("hidden"); });
    $("previewSearch").addEventListener("input", function () { previewPage = 1; renderPreviewModal(); });
    $("previewPrev").addEventListener("click", function () { previewPage--; renderPreviewModal(); });
    $("previewNext").addEventListener("click", function () { previewPage++; renderPreviewModal(); });
    $("previewBody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (!tr) return;
      var id = tr.dataset.id;
      if (e.target.classList.contains("prev-pick")) {
        if (e.target.checked) picked.add(id); else picked.delete(id);
        savePicked();
        $("previewPickedCount").textContent = String(picked.size);
        $("pickedCount").textContent = String(picked.size);
        if (window.ArcadeShooter && window.ArcadeShooter.refreshSetup) window.ArcadeShooter.refreshSetup();
      } else if (e.target.classList.contains("prev-speak")) {
        var w = wordById[id];
        if (w) { AU.unlock(); AU.speak(w.word); }
      }
    });
    $("btnPreviewSelectPage").addEventListener("click", function () {
      var list = getFilteredPreviewList();
      var slice = list.slice((previewPage - 1) * PREVIEW_PAGE_SIZE, previewPage * PREVIEW_PAGE_SIZE);
      slice.forEach(function (w) { picked.add(w.id); });
      savePicked();
      renderPreviewModal();
      if (window.ArcadeShooter && window.ArcadeShooter.refreshSetup) window.ArcadeShooter.refreshSetup();
    });
    $("btnPreviewClear").addEventListener("click", function () {
      picked.clear();
      savePicked();
      renderPreviewModal();
      if (window.ArcadeShooter && window.ArcadeShooter.refreshSetup) window.ArcadeShooter.refreshSetup();
    });
    $("btnPreviewFightPicked").addEventListener("click", function () {
      if (!picked.size) { toast("請先勾選至少 1 個單字！", true); return; }
      prefs.source = "picked";
      savePrefs();
      $("previewModal").classList.add("hidden");
      showTab("arcade");
      if (window.ArcadeShooter && window.ArcadeShooter.startArcade) window.ArcadeShooter.startArcade();
    });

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
        AU.unlock(); if (wordById[id]) AU.speak(wordById[id].word);
      } else if (e.target.classList.contains("act-clear-wrong")) {
        if (stats[id]) {
          stats[id].review = false;
          saveStats(); renderStats(); renderVocab(); renderSetup();
          if (wordById[id]) toast("✅ 已將「" + wordById[id].word + "」移出錯題本");
        }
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
      prefs.mode = "challenge"; prefs.source = "picked"; savePrefs();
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
    $("btnShowWrongOnly").addEventListener("click", function () {
      $("vocabStatus").value = $("vocabStatus").value === "WRONG" ? "ALL" : "WRONG";
      vocabPage = 1;
      renderVocab();
    });
    $("btnResetFilteredWrong").addEventListener("click", function () {
      var ids = vocabFiltered.filter(function (w) { return stats[w.id] && stats[w.id].review; }).map(function (w) { return w.id; });
      if (!ids.length) { toast("目前篩選條件內沒有錯題"); return; }
      if (!confirm("確定重置目前篩選範圍內的 " + ids.length + " 筆錯題？（保留已精熟進度）")) return;
      var n = resetWrongByIds(ids);
      toast("🧹 已重置篩選內 " + n + " 筆錯題！");
    });
    $("btnResetAllWrong").addEventListener("click", function () {
      var ids = allWords.filter(function (w) { return stats[w.id] && stats[w.id].review; }).map(function (w) { return w.id; });
      if (!ids.length) { toast("錯題本目前已經是空的"); return; }
      if (!confirm("確定清空全部 " + ids.length + " 筆錯題？（會保留各級精熟進度條與最高分）")) return;
      var n = resetWrongByIds(ids);
      toast("🧹 已清空全部 " + n + " 筆錯題！");
    });

    // 排行榜（雙分頁切換、去重、玩家自助改名與管理者功能）
    $("boardTabArcade").addEventListener("click", function () { setBoardTab("arcade"); renderBoard(); });
    $("boardTabClassic").addEventListener("click", function () { setBoardTab("classic"); renderBoard(); });
    $("boardArcadeMode").addEventListener("change", renderBoard);
    $("boardStage").addEventListener("change", renderBoard);
    $("boardDiff").addEventListener("change", renderBoard);
    $("boardTopPerPlayer").addEventListener("change", renderBoard);
    $("btnRefreshBoard").addEventListener("click", renderBoard);
    $("btnRenameMyBoard").addEventListener("click", function () {
      var nn = prompt("輸入新的玩家名稱（將同步更新你在此裝置上傳的所有排行榜紀錄）：", prefs.playerName || "");
      if (nn == null) return;
      var rk = getRankInfo().current;
      LB.renameAllMyEntries(nn, { rankTag: getRankTag(), rankLevel: rk.level }).then(function (res) {
        prefs.playerName = res.name;
        savePrefs();
        toast("✅ 已將 " + res.count + " 筆紀錄名稱更新為「" + res.name + "」！");
        renderBoard();
      }).catch(function (err) {
        toast(err && err.message ? err.message : "改名失敗", true);
      });
    });
    $("boardBody").addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (!tr) return;
      var id = tr.dataset.id, name = tr.dataset.name;
      // 玩家修改自己上傳的紀錄名稱
      if (e.target.classList.contains("self-ren") && tr.dataset.mine === "1") {
        var sn = prompt("修改這筆紀錄的玩家名稱：", name);
        if (sn == null) return;
        var rk = getRankInfo().current;
        LB.renameMyEntry(id, sn, { rankTag: getRankTag(), rankLevel: rk.level }).then(function (res) {
          prefs.playerName = res.name;
          savePrefs();
          toast("✅ 紀錄名稱已更新為「" + res.name + "」！");
          renderBoard();
        }).catch(function (err) {
          toast(err && err.message ? err.message : "改名失敗", true);
        });
        return;
      }
      if (!isAdmin) return;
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
      $("cloudTestMsg").textContent = "已儲存於本機（若要所有裝置自動生效，請點「複製 config.js」貼進 config.js 並推上 GitHub）。";
      toast("雲端設定已儲存"); renderBoard();
    });
    $("btnTestCloud").addEventListener("click", function () {
      var msgEl = $("cloudTestMsg");
      msgEl.textContent = "測試連線中…";
      LB.testCloudConnection({
        provider: $("cloudProvider").value,
        endpointUrl: $("cloudUrl").value.trim(),
        apiKey: $("cloudKey").value.trim()
      }).then(function (res) {
        msgEl.textContent = (res.ok ? "✅ " : "❌ ") + res.message;
        toast(res.message, !res.ok);
      });
    });
    $("btnCopyCloudConfig").addEventListener("click", function () {
      var snippet = LB.generateConfigSnippet({
        provider: $("cloudProvider").value,
        endpointUrl: $("cloudUrl").value.trim(),
        apiKey: $("cloudKey").value.trim()
      });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(snippet).then(function () {
          toast("📋 已複製 config.js 雲端設定片段！");
        }).catch(function () { prompt("請手動複製貼到 config.js：", snippet); });
      } else {
        prompt("請手動複製貼到 config.js：", snippet);
      }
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
    $("btnAdminSetLevel").addEventListener("click", function () {
      var lv = parseInt($("adminLevelSelect").value, 10) || 1;
      var rk = setExactLevel(lv);
      toast("🎖️ 已將軍階調整為 Lv." + rk.level + " " + rk.title);
    });
    $("btnAdminMaxLevel").addEventListener("click", function () {
      var rk = setExactLevel(10);
      $("adminLevelSelect").value = "10";
      toast("⚡ 已一鍵升至最高軍階 Lv.10 " + rk.title + "！");
    });
    $("btnAdminResetLevel").addEventListener("click", function () {
      profile.unlockAll = false;
      $("adminUnlockAll").checked = false;
      var rk = setExactLevel(1);
      $("adminLevelSelect").value = "1";
      toast("🔄 已重置回新手軍階 Lv.1 " + rk.title);
    });
    $("adminUnlockAll").addEventListener("change", function (e) {
      profile.unlockAll = !!e.target.checked;
      saveProfile();
      renderRankBar();
      if (window.ArcadeShooter && window.ArcadeShooter.onRankChange) window.ArcadeShooter.onRankChange();
      toast(profile.unlockAll ? "🔓 已開啟管理員全解鎖覆寫" : "🔒 已關閉全解鎖覆寫（依實際軍階解鎖）");
    });
    $("btnClearBoard").addEventListener("click", function () {
      if (!confirm("確定清空整個本機排行榜？")) return;
      LB.clearAllEntries().then(function () { toast("排行榜已清空"); renderBoard(); });
    });

    // 全域快捷鍵＋自動聚焦輸入框＋聲音解鎖
    document.addEventListener("keydown", function (e) {
      AU.unlock();
      if (e.ctrlKey && e.shiftKey && (e.key === "M" || e.key === "m")) { e.preventDefault(); openAdmin(); return; }
      if (e.key === "Escape") {
        $("adminLoginModal").classList.add("hidden");
        $("adminPanelModal").classList.add("hidden");
        $("changelogModal").classList.add("hidden");
        $("rankModal").classList.add("hidden");
        $("previewModal").classList.add("hidden");
        return;
      }
      if (anyModalOpen()) return;
      var inGame = !$("viewPlay").classList.contains("hidden") && !$("screenGame").classList.contains("hidden");
      if (!inGame || !game || !game.cur) return;

      if (e.altKey && !e.ctrlKey) {
        var k = e.key.toLowerCase();
        if (k === "h") { e.preventDefault(); useHint(); }
        else if (k === "s") { e.preventDefault(); AU.speak(game.cur.item.word); }
        else if (k === "n") { e.preventDefault(); skipQuestion(); }
        return;
      }

      var inp = $("answerInput");
      // 已答題：在畫面任何地方按 Enter 直接進下一題
      if (game.cur.answered) {
        if (e.key === "Enter" && !e.ctrlKey && !e.altKey && !e.metaKey) {
          e.preventDefault();
          nextQuestion();
        }
        return;
      }

      // 作答中：按 / 立即聚焦輸入框
      if (e.key === "/" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        inp.focus();
        return;
      }

      // 作答中：若焦點不在輸入框，直接打英文字母或 Backspace 自動聚焦並輸入，不需滑鼠點擊
      if (document.activeElement !== inp && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (/^[a-zA-Z'\-]$/.test(e.key)) {
          e.preventDefault();
          inp.focus();
          inp.value += e.key;
          AU.playKey();
          renderTiles();
        } else if (e.key === "Backspace") {
          e.preventDefault();
          inp.focus();
          inp.value = inp.value.slice(0, -1);
          renderTiles();
        }
      }
    });
    document.addEventListener("pointerdown", function () { AU.unlock(); }, { passive: true });
  }

  // ------------------------------------------------------------ 啟動
  function init() {
    if (prefs.speechRate) AU.setSpeechRate(prefs.speechRate);
    rebuildWords();
    FX.init();
    initVocabControls();
    updateAdminBadge();
    bind();
    renderStats();
    renderRankBar();
    renderSetup();
    showScreen("setup");
    if (window.ArcadeShooter && window.ArcadeShooter.init) window.ArcadeShooter.init();
    showTab("arcade");
  }

  window.AppCore = {
    prefs: prefs,
    savePrefs: savePrefs,
    getStats: function () { return stats; },
    getPicked: function () { return picked; },
    getSavedLists: function () { return savedLists; },
    applySavedList: function (idx) {
      var l = savedLists[idx];
      if (!l) return 0;
      picked.clear();
      l.ids.forEach(function (id) { if (wordById[id]) picked.add(id); });
      savePicked();
      prefs.source = "picked";
      savePrefs();
      return picked.size;
    },
    resetAllWrong: function () {
      var ids = allWords.filter(function (w) { return stats[w.id] && stats[w.id].review; }).map(function (w) { return w.id; });
      return resetWrongByIds(ids);
    },
    getAllWords: function () { return allWords; },
    getPool: function (sourceOverride) {
      var src = sourceOverride || prefs.source || "filter";
      if (src === "picked") return allWords.filter(function (w) { return picked.has(w.id); });
      if (src === "wrong") return allWords.filter(function (w) { return stats[w.id] && stats[w.id].review; });
      var lv = new Set(prefs.levels);
      var tp = new Set(prefs.topics || []);
      var ps = new Set(prefs.pos || []);
      return allWords.filter(function (w) {
        if (!lv.has(w.level)) return false;
        if (tp.size && !tp.has(w.topic)) return false;
        if (ps.size && !ps.has(w.pos)) return false;
        return true;
      });
    },
    openPreviewModal: openPreviewModal,
    getRankInfo: getRankInfo,
    getEffectiveLevel: getEffectiveLevel,
    getRankTag: getRankTag,
    addXp: addXp,
    setExactLevel: setExactLevel,
    scopeLabel: scopeLabel,
    recordStat: recordStat,
    updateBestScore: function (score) {
      if (score > (best.score || 0)) {
        best.score = score;
        save(KEYS.BEST, best);
        renderStats();
        return true;
      }
      return false;
    },
    generateClueIndices: generateClueIndices,
    evaluateSubmission: evaluateSubmission,
    patternText: patternText,
    relatedSynonymsHtml: relatedSynonymsHtml,
    computeTileSize: computeTileSize,
    countWrongSlots: countWrongSlots,
    renderStats: renderStats,
    renderSetup: renderSetup,
    renderBoard: renderBoard,
    setBoardTab: setBoardTab,
    estimateRank: estimateRank,
    showTab: showTab,
    toast: toast,
    esc: esc,
    shuffle: shuffle,
    anyModalOpen: anyModalOpen
  };

  window.MinxuanVocab = {
    generateClueIndices: generateClueIndices,
    evaluateSubmission: function (raw, item, reveal) { return evaluateSubmission(raw, item, reveal || new Set()); },
    getAllWords: function () { return allWords; },
    resetWrongByIds: resetWrongByIds,
    getDailyQueue: function (stage) {
      var sortedPool = getDailyPool(stage || "ALL").slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      return shuffle(sortedPool, seededRng(todayKey() + "|" + (stage || "ALL"))).slice(0, CFG.DAILY_COUNT || 15);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
