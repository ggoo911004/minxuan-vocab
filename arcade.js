/* 旻軒的英文單字練習室 v1.1.0 - 賽博霓虹橫向射擊模式 (Cyber Runner) */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG;
  var REG = window.VocabRegistry;
  var LB = window.LeaderboardManager;
  var AU = window.ArcadeAudio;

  function $(id) { return document.getElementById(id); }

  var SECTORS = [
    { name: "SECTOR 1 // NEON CITY", skyTop: "#05071c", skyBot: "#181042", grid: "#00f0ff", accent: "#ff2e97", tower: "#0f1538" },
    { name: "SECTOR 2 // CYBER DOCK", skyTop: "#09041f", skyBot: "#2a0c3d", grid: "#b967ff", accent: "#ffd300", tower: "#1a103b" },
    { name: "SECTOR 3 // BIO LAB", skyTop: "#031618", skyBot: "#0d3538", grid: "#39ff14", accent: "#00f0ff", tower: "#0a2428" },
    { name: "SECTOR 4 // CORE REACTOR", skyTop: "#1a050b", skyBot: "#3d0e1a", grid: "#ff5c39", accent: "#ffd300", tower: "#2b0c15" }
  ];

  var SPEED_MULT = { slow: 0.72, normal: 1.0, fast: 1.35 };
  var EMP_MAX_KILLS = 5;

  var initialized = false;
  var arcPrefs = { mode: "stage", stageSize: 10, speed: "normal" };
  var run = null;
  var rafId = null;
  var lastFrameTs = 0;

  function core() { return window.AppCore; }

  function loadArcPrefs() {
    try {
      var raw = localStorage.getItem(CFG.STORAGE_PREFIX + "arcade_prefs");
      if (raw) Object.assign(arcPrefs, JSON.parse(raw));
    } catch (e) {}
  }
  function saveArcPrefs() {
    try { localStorage.setItem(CFG.STORAGE_PREFIX + "arcade_prefs", JSON.stringify(arcPrefs)); } catch (e) {}
  }

  // ------------------------------------------------------------ 畫面切換
  function showArcScreen(name) {
    $("arcScreenSetup").classList.toggle("hidden", name !== "setup");
    $("arcScreenGame").classList.toggle("hidden", name !== "game");
    $("arcScreenResult").classList.toggle("hidden", name !== "result");
  }

  // ------------------------------------------------------------ 設定畫面
  function renderArcSetup() {
    var C = core();
    if (!C) return;
    var prefs = C.prefs;
    var stats = C.getStats();
    var allWords = C.getAllWords();

    $("arcModeStage").classList.toggle("is-active", arcPrefs.mode === "stage");
    $("arcModeEndless").classList.toggle("is-active", arcPrefs.mode === "endless");
    $("arcStageSizeRow").classList.toggle("hidden", arcPrefs.mode !== "stage");
    $("arcStageSize").value = String(arcPrefs.stageSize);

    $("arcSpeedSlow").classList.toggle("is-active", arcPrefs.speed === "slow");
    $("arcSpeedNormal").classList.toggle("is-active", arcPrefs.speed === "normal");
    $("arcSpeedFast").classList.toggle("is-active", arcPrefs.speed === "fast");

    ["easy", "medium", "hard"].forEach(function (d) {
      var el = $("arcDiff" + d.charAt(0).toUpperCase() + d.slice(1));
      if (el) el.classList.toggle("is-active", prefs.difficulty === d);
    });

    $("arcSourceSelect").value = prefs.source || "filter";
    $("arcRequireCorrection").checked = prefs.requireCorrection !== false;
    $("arcAutoSpeakOnLoad").checked = !!prefs.autoSpeakOnLoad;
    $("arcAutoSpeak").checked = !!prefs.autoSpeak;

    // 渲染分組分級（共用 AppCore.prefs.levels）
    var groupsBox = $("arcLevelGroups");
    var html = "";
    REG.GROUPS.forEach(function (g) {
      var gLevels = REG.LEVELS.filter(function (l) { return l.group === g.id && l.status === "active"; });
      if (!gLevels.length) return;
      var activeIds = gLevels.filter(function (l) {
        return l.id === "custom" ? allWords.some(function (w) { return w.level === "custom"; }) : true;
      }).map(function (l) { return l.id; });
      var allSelected = activeIds.length > 0 && activeIds.every(function (id) { return prefs.levels.indexOf(id) !== -1; });

      html += '<div class="level-group">' +
        '<div class="level-group-head">' +
          '<div class="level-group-title">' + C.esc(g.name) + ' <span class="note">' + C.esc(g.subtitle) + "</span></div>" +
          (activeIds.length > 1
            ? '<button type="button" class="btn-mini-all" data-arcgroup="' + C.esc(g.id) + '">' + (allSelected ? "取消全選" : "全選本組") + "</button>"
            : "") +
        "</div><div class=\"level-grid\">";

      gLevels.forEach(function (lv) {
        var words = allWords.filter(function (w) { return w.level === lv.id; });
        var cnt = words.length;
        var mastered = words.filter(function (w) { return stats[w.id] && stats[w.id].c > 0; }).length;
        var pct = cnt ? Math.round(mastered / cnt * 100) : 0;
        var on = prefs.levels.indexOf(lv.id) !== -1;
        html += '<button type="button" class="level-card' + (on ? " is-active" : "") + '" data-arclevel="' + C.esc(lv.id) + '">' +
          '<span class="level-badge">' + C.esc(lv.badge) + "</span>" +
          '<span class="level-name">' + C.esc(lv.name) + "</span>" +
          '<span class="level-meta">' + cnt + " 字 ・ 精熟 " + pct + "%</span>" +
          '<div class="level-prog"><div class="level-prog-fill" style="width:' + pct + '%"></div></div>' +
        "</button>";
      });
      html += "</div></div>";
    });
    groupsBox.innerHTML = html;

    var pool = C.getPool(prefs.source);
    $("arcMatchCount").textContent = String(pool.length);
    $("btnArcStart").disabled = pool.length === 0;
    $("arcStartHint").textContent = pool.length === 0
      ? (prefs.source === "wrong" ? "錯題本目前是空的！先去打一般關卡累積錯題吧。" : "目前篩選沒有單字，請至少勾選一個分級。")
      : "";
  }

  // ------------------------------------------------------------ 詞彙抽題
  function pickNextWord(preferLong) {
    var C = core();
    if (!run.queue.length) run.queue = C.shuffle(run.pool);
    if (preferLong && run.queue.length > 1) {
      for (var i = 0; i < Math.min(run.queue.length, 25); i++) {
        if (run.queue[i].word.replace(/[^A-Za-z]/g, "").length >= 6) {
          return run.queue.splice(i, 1)[0];
        }
      }
    }
    return run.queue.shift();
  }

  function enemyDuration(word, enemyType) {
    var C = core();
    var letters = word.replace(/[^A-Za-z]/g, "").length;
    var spd = SPEED_MULT[arcPrefs.speed] || 1.0;
    var diffBonus = C.prefs.difficulty === "hard" ? 2.0 : (C.prefs.difficulty === "medium" ? 0.8 : 0);
    var sectorScale = 1 + Math.min(0.36, (run.sector - 1) * 0.06);
    var typeScale = enemyType === "boss" ? 1.25 : (enemyType === "elite" ? 1.1 : 1.0);
    return Math.max(5.5, ((7.2 + letters * 0.95 + diffBonus) * typeScale) / (spd * sectorScale));
  }

  // ------------------------------------------------------------ 戰場生成
  function initScenery() {
    var stars = [];
    for (var i = 0; i < 42; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.56, r: 0.8 + Math.random() * 1.5, tw: Math.random() * 6.28 });
    }
    var towers = [];
    for (var j = 0; j < 18; j++) {
      towers.push({
        x: j / 16, w: 0.045 + Math.random() * 0.045, h: 0.2 + Math.random() * 0.34,
        winSeed: Math.floor(Math.random() * 1000)
      });
    }
    return { stars: stars, towers: towers, scroll: 0, gridScroll: 0 };
  }

  function startArcade() {
    var C = core();
    var pool = C.getPool(C.prefs.source);
    if (!pool.length) { C.toast("沒有可出戰的單字！", true); return; }
    AU.unlock();

    var stageTarget = arcPrefs.mode === "stage" ? (parseInt(arcPrefs.stageSize, 10) || 10) : 0;
    run = {
      mode: arcPrefs.mode,
      stageTarget: stageTarget,
      difficulty: C.prefs.difficulty,
      scope: "🔫 射擊(" + (arcPrefs.mode === "stage" ? "闖關" + stageTarget : "無盡") + ") " + C.scopeLabel(),
      pool: pool,
      queue: C.shuffle(pool),
      hp: 3,
      maxHp: 5,
      shield: false,
      slowTimer: 0,
      empFreezeTimer: 0,
      powerShots: 0,
      empCharge: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      kills: 0,
      bossKills: 0,
      hits: 0,
      misses: 0,
      wordsDone: 0,
      sector: 1,
      waveInSector: 0,
      wrongItems: [],
      startedAt: Date.now(),
      phase: "running", // running | frozen | paused | clearing | over
      finished: false,
      submitted: false,
      hero: { x: 0.14, runPhase: 0, dashTimer: 0, hurtTimer: 0, charge: 0, recoil: 0 },
      enemy: null,
      cur: null,
      beams: [],
      particles: [],
      shockwaves: [],
      popups: [],
      loots: [],
      shake: 0,
      redFlash: 0,
      bossBannerTimer: 0,
      autoResumeTimer: null,
      scenery: initScenery()
    };

    showArcScreen("game");
    $("arcBanner").classList.add("hidden");
    $("arcPauseMask").classList.add("hidden");
    $("arcFeedback").classList.add("hidden");
    spawnNextEnemy();
    updateArcHud();
    startLoop();
    focusArcInput();
  }

  function decideNextEnemyType() {
    if (run.mode === "stage") {
      var remaining = run.stageTarget - run.wordsDone;
      if (remaining <= 3) return { type: "boss", hp: Math.max(1, remaining), name: "巨型機甲 BOSS" };
      if (remaining >= 5 && run.waveInSector > 0 && run.waveInSector % 3 === 0) {
        return { type: "elite", hp: 2, name: "重裝護盾機兵" };
      }
      return Math.random() < 0.5 ? { type: "drone", hp: 1, name: "霓虹無人機" } : { type: "turret", hp: 1, name: "裝甲砲台" };
    }
    // 無盡模式：每 4 隻出 1 隻 BOSS
    if (run.waveInSector >= 4) {
      var bossHp = run.sector >= 3 ? 4 : 3;
      return { type: "boss", hp: bossHp, name: "SECTOR " + run.sector + " 魔王" };
    }
    if (run.waveInSector === 2) return { type: "elite", hp: 2, name: "重裝護盾機兵" };
    return Math.random() < 0.5 ? { type: "drone", hp: 1, name: "霓虹無人機" } : { type: "turret", hp: 1, name: "裝甲砲台" };
  }

  function spawnNextEnemy() {
    if (!run || run.finished) return;
    var spec = decideNextEnemyType();
    var isBoss = spec.type === "boss";
    run.enemy = {
      type: spec.type,
      name: spec.name,
      hp: spec.hp,
      maxHp: spec.hp,
      x: 0.94,
      bob: 0,
      hitFlash: 0,
      duration: 10
    };
    if (isBoss) {
      AU.playBossWarn();
      run.bossBannerTimer = 1.8;
      $("arcBanner").textContent = "⚠️ WARNING: " + spec.name + " APPROACHING!";
      $("arcBanner").classList.remove("hidden");
    }
    loadArcQuestion(isBoss || spec.type === "elite");
  }

  function loadArcQuestion(preferLong) {
    var C = core();
    var item = pickNextWord(preferLong);
    var reveal = C.generateClueIndices(item.word, run.difficulty);
    run.cur = {
      item: item, reveal: reveal, hints: 0,
      needsCorrection: false, wrongAttempt: "", wrongCount: 0, timedOut: false
    };
    if (run.enemy) {
      run.enemy.duration = enemyDuration(item.word, run.enemy.type);
    }

    var lv = REG.getLevelById(item.level);
    $("arcPos").textContent = item.pos;
    $("arcLevel").textContent = lv ? lv.badge : item.level;
    $("arcTopic").textContent = item.topic;
    var eTag = $("arcEnemyTag");
    eTag.textContent = run.enemy ? (run.enemy.name + (run.enemy.maxHp > 1 ? " (" + run.enemy.hp + "/" + run.enemy.maxHp + " HP)" : "")) : "";
    eTag.classList.toggle("is-boss", !!(run.enemy && run.enemy.type === "boss"));
    $("arcLen").textContent = item.word.replace(/[^A-Za-z]/g, "").length + " 字母";
    $("arcMeaning").textContent = item.meaning;

    var inp = $("arcInput");
    inp.value = "";
    inp.readOnly = false;
    inp.classList.remove("is-misfire");
    inp.placeholder = "直接打字蓄力，按 Enter 開火！";
    $("btnArcFire").disabled = false;
    $("btnArcFire").innerHTML = '🔫 開火 <kbd>Enter</kbd>';
    $("btnArcHint").disabled = false;
    $("arcTilesLabel").classList.add("hidden");
    $("arcTilesLabel").textContent = "";
    $("arcCorrectionRow").classList.add("hidden");
    $("arcCorrectionTiles").innerHTML = "";
    $("arcFeedback").classList.add("hidden");
    run.hero.charge = 0;

    renderArcTiles();
    updateArcHud();
    if (C.prefs.autoSpeakOnLoad) AU.speak(item.word);
    focusArcInput();
  }

  function focusArcInput() {
    var inp = $("arcInput");
    if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 0);
  }

  // ------------------------------------------------------------ 字母格渲染（含雙排反擊訂正）
  function renderArcWrongTopTiles(rawInput, target, timedOut) {
    var C = core();
    var lowerTarget = target.toLowerCase();
    var inp = String(rawInput || "").trim().toLowerCase().replace(/\s+/g, " ");
    var L = target.length;
    var total = timedOut && !inp ? L : Math.max(L, inp.length);
    var size = C.computeTileSize(total);
    var box = $("arcTiles");
    var corrBox = $("arcCorrectionTiles");
    box.style.setProperty("--tile-size", size + "px");
    corrBox.style.setProperty("--tile-size", size + "px");

    var html = "";
    for (var i = 0; i < total; i++) {
      var cls = "tile", ch = "";
      if (i >= L) {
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
      html += '<span class="' + cls + '">' + C.esc(ch) + "</span>";
    }
    box.innerHTML = html;

    var letters = target.replace(/[^A-Za-z]/g, "").length;
    var wrongCount = !inp ? letters : C.countWrongSlots(inp, target);
    var lbl = $("arcTilesLabel");
    lbl.textContent = !inp
      ? "來不及開火（共 " + letters + " 格）"
      : "原本作答（共錯 " + wrongCount + " 格）";
    lbl.classList.remove("hidden");
    return wrongCount;
  }

  function renderArcCorrectionTiles(done) {
    var C = core();
    var cur = run.cur;
    var target = cur.item.word;
    var lowerTarget = target.toLowerCase();
    var typed = $("arcInput").value.toLowerCase();
    var L = target.length;
    var wrongLen = Math.max(L, (cur.wrongAttempt || "").length);
    var total = done ? wrongLen : Math.max(wrongLen, typed.length);
    var size = C.computeTileSize(total);
    $("arcTiles").style.setProperty("--tile-size", size + "px");
    var corrBox = $("arcCorrectionTiles");
    corrBox.style.setProperty("--tile-size", size + "px");

    $("arcCorrectionLabel").textContent = done ? "反擊成功！" : "反擊訂正";
    $("arcCorrectionRow").classList.remove("hidden");

    var html = "";
    for (var i = 0; i < total; i++) {
      if (i >= L) {
        if (!done && i < typed.length) {
          html += '<span class="tile is-wrong-mark is-overflow">' + C.esc(typed[i]) + "</span>";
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
      if (!done && i === typed.length && i < L) cls += " is-cursor-cyan";
      html += '<span class="' + cls + '">' + C.esc(ch) + "</span>";
    }
    corrBox.innerHTML = html;
  }

  function renderArcTiles() {
    if (!run || !run.cur) return;
    var C = core();
    var cur = run.cur;
    if (cur.needsCorrection) {
      renderArcCorrectionTiles(false);
      return;
    }
    var target = cur.item.word;
    var typed = $("arcInput").value.toLowerCase();
    var lowerTarget = target.toLowerCase();
    var L = target.length;
    var box = $("arcTiles");
    var total = Math.max(L, typed.length);
    var size = C.computeTileSize(total);
    box.style.setProperty("--tile-size", size + "px");
    run.hero.charge = Math.min(1, typed.length / Math.max(1, L));

    var html = "";
    for (var i = 0; i < total; i++) {
      var cls = "tile", ch = "";
      if (i >= L) {
        cls += " is-overflow"; ch = typed[i];
      } else if (!/[A-Za-z]/.test(target[i])) {
        cls += " is-fixed"; ch = target[i];
      } else if (i < typed.length) {
        cls += " is-typed"; ch = typed[i];
        if (cur.reveal.has(i) && typed[i] !== lowerTarget[i]) cls += " is-conflict";
      } else if (cur.reveal.has(i)) {
        cls += " is-hint"; ch = target[i];
      } else {
        cls += " is-empty"; ch = "_";
      }
      if (i === typed.length && i < L) cls += " is-cursor";
      html += '<span class="' + cls + '">' + C.esc(ch) + "</span>";
    }
    box.innerHTML = html;
  }

  function showArcFeedback(kind, title, bodyHtml) {
    var fb = $("arcFeedback");
    fb.classList.remove("hidden", "is-good", "is-bad", "is-info");
    fb.classList.add(kind);
    $("arcFeedbackTitle").textContent = title;
    $("arcFeedbackBody").innerHTML = bodyHtml;
  }

  // ------------------------------------------------------------ HUD & 武器等級
  function weaponTier() {
    if (!run) return 1;
    if (run.combo >= 6) return 3;
    if (run.combo >= 3) return 2;
    return 1;
  }

  function updateArcHud() {
    if (!run) return;
    var hearts = "";
    for (var i = 0; i < run.hp; i++) hearts += "❤️";
    for (var j = run.hp; j < 3; j++) hearts += "🖤";
    $("arcHudHp").textContent = hearts + (run.shield ? " 🛡️" : "");
    $("arcHudScore").textContent = String(run.score);

    var tier = weaponTier();
    var wNames = { 1: "LV.1 電漿砲", 2: "LV.2 雙管雷射", 3: "LV.3 過載巨砲" };
    $("arcHudWeapon").textContent = wNames[tier];
    var comboEl = $("arcHudCombo");
    comboEl.textContent = run.combo + " COMBO";
    comboEl.classList.toggle("combo-hot", run.combo >= 3);

    $("arcHudSector").textContent = "SECTOR " + run.sector;
    $("arcHudWave").textContent = run.mode === "stage"
      ? (Math.min(run.wordsDone + 1, run.stageTarget) + " / " + run.stageTarget)
      : ("擊破 " + run.kills);

    var pct = Math.min(100, Math.round((run.empCharge / EMP_MAX_KILLS) * 100));
    $("arcEmpFill").style.width = pct + "%";
    var ready = pct >= 100 && run.phase === "running";
    $("btnArcEmp").disabled = !ready;
    $("btnArcEmp").classList.toggle("is-ready", ready);
    $("arcEmpText").textContent = ready ? "⚡ EMP 就緒!" : ("⚡ EMP " + pct + "%");

    // Buff pills
    var buffs = [];
    if (run.shield) buffs.push('<span class="arc-buff-pill">🛡️ 能量護盾</span>');
    if (run.empFreezeTimer > 0) buffs.push('<span class="arc-buff-pill buff-slow">⚡ EMP 凍結 ' + Math.ceil(run.empFreezeTimer) + "s</span>");
    if (run.slowTimer > 0) buffs.push('<span class="arc-buff-pill buff-slow">⏱️ 時間緩速 ' + Math.ceil(run.slowTimer) + "s</span>");
    if (run.powerShots > 0) buffs.push('<span class="arc-buff-pill buff-power">⚡ 雙倍火力 x' + run.powerShots + "</span>");
    if (tier >= 3) buffs.push('<span class="arc-buff-pill buff-overdrive">🔥 OVERDRIVE 過載</span>');
    $("arcBuffBar").innerHTML = buffs.join("");
  }

  // ------------------------------------------------------------ 戰鬥視覺特效生成
  function spawnExplosion(nx, ny, color, count, big) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (0.12 + Math.random() * (big ? 0.55 : 0.35));
      run.particles.push({
        x: nx, y: ny, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.08,
        life: 0.45 + Math.random() * 0.4, maxLife: 0.85,
        size: (big ? 4 : 2.5) + Math.random() * 4,
        color: i % 3 === 0 ? "#ffffff" : color
      });
    }
    run.shockwaves.push({ x: nx, y: ny, r: 0.01, maxR: big ? 0.24 : 0.12, life: 0.38, maxLife: 0.38, color: color });
  }

  function addPopup(nx, ny, text, color) {
    run.popups.push({ x: nx, y: ny, text: text, color: color || "#ffd300", life: 1.05, maxLife: 1.05 });
  }

  function maybeDropLoot(ex, ey, enemyType) {
    var chance = enemyType === "boss" ? 1.0 : (enemyType === "elite" ? 0.6 : 0.34);
    if (Math.random() > chance) return;
    var kinds;
    if (run.hp < 3) kinds = ["hp", "hp", "shield", "slow", "power"];
    else if (!run.shield) kinds = ["shield", "shield", "slow", "power", "hp"];
    else kinds = ["power", "slow", "hp", "shield"];
    var kind = kinds[Math.floor(Math.random() * kinds.length)];
    run.loots.push({ kind: kind, x: ex, y: ey, sx: ex, sy: ey, t: 0 });
  }

  function applyLoot(kind) {
    AU.playPickup();
    if (kind === "hp") {
      if (run.hp < run.maxHp) {
        run.hp++;
        addPopup(0.18, 0.42, "❤️ +1 HP!", "#ff4d79");
      } else {
        run.score += 150;
        addPopup(0.18, 0.42, "❤️ 滿血 +150!", "#ffd300");
      }
    } else if (kind === "shield") {
      run.shield = true;
      addPopup(0.18, 0.42, "🛡️ 獲得護盾!", "#00f0ff");
    } else if (kind === "slow") {
      run.slowTimer = Math.max(run.slowTimer, 12);
      addPopup(0.18, 0.42, "⏱️ 敵人緩速 12s!", "#7ee8ff");
    } else if (kind === "power") {
      run.powerShots += 2;
      addPopup(0.18, 0.42, "⚡ 雙倍火力 x2!", "#ffd300");
    }
    updateArcHud();
  }

  // ------------------------------------------------------------ 開火與命中結算
  function fireShot() {
    if (!run || !run.cur || run.finished || run.phase === "paused" || run.phase === "clearing") return;
    var C = core();
    var cur = run.cur;
    var item = cur.item;

    // 撞擊時間暫停 → 反擊訂正模式
    if (run.phase === "frozen" && cur.needsCorrection) {
      var typed = $("arcInput").value.trim().toLowerCase().replace(/\s+/g, " ");
      if (!typed) { focusArcInput(); return; }
      if (typed === item.word.toLowerCase()) {
        cur.needsCorrection = false;
        renderArcCorrectionTiles(true);
        $("arcInput").readOnly = true;
        AU.playLaser(2);
        AU.playExplosion(false);
        var ex = run.enemy ? run.enemy.x : 0.4;
        run.beams.push({ x1: 0.2, y1: 0.62, x2: ex, y2: 0.58, tier: 2, life: 0.25, maxLife: 0.25, color: "#39ff14" });
        spawnExplosion(ex, 0.58, "#39ff14", 24, false);
        addPopup(ex, 0.4, "⚡ 反擊擊破！", "#39ff14");
        run.hero.dashTimer = 0.45;
        run.shake = 0.22;
        run.phase = "clearing";
        setTimeout(function () {
          if (!run || run.finished) return;
          run.phase = "running";
          afterEnemyCleared(false);
        }, 320);
      } else {
        AU.playMisfire();
        $("arcQCard").classList.remove("shake"); void $("arcQCard").offsetWidth; $("arcQCard").classList.add("shake");
        C.toast("反擊拼錯了！請照著下排重打：" + item.word, true);
        var inp = $("arcInput"); inp.focus(); inp.select();
      }
      return;
    }

    if (run.phase !== "running") return;

    var res = C.evaluateSubmission($("arcInput").value, item, cur.reveal);
    if (res.status === "empty") { focusArcInput(); return; }

    // 同義字重試（不加速敵人、不斷連擊）
    if (res.status === "synonym_retry") {
      AU.playSynonymRetry();
      showArcFeedback("is-info", "💡 同義字！請換本題拼法",
        "<b>" + C.esc(res.input) + "</b> 是同義字，本題提示：<span class='diff-line'>" + C.esc(C.patternText(item, cur.reveal)) + "</span>");
      var inpSyn = $("arcInput"); inpSyn.focus(); inpSyn.select();
      return;
    }

    var ok = res.status === "correct" || res.status === "synonym_correct";
    if (!ok) {
      // 卡彈！敵人微加速逼近，玩家可立刻修改重射
      AU.playMisfire();
      run.misses++;
      if (run.enemy) {
        run.enemy.x = Math.max(0.20, run.enemy.x - 0.08);
      }
      var inpBad = $("arcInput");
      inpBad.classList.add("is-misfire");
      setTimeout(function () { inpBad.classList.remove("is-misfire"); }, 280);
      $("arcQCard").classList.remove("shake"); void $("arcQCard").offsetWidth; $("arcQCard").classList.add("shake");
      addPopup(0.24, 0.48, "卡彈! MISFIRE", "#ff4d4d");
      showArcFeedback("is-bad", "💥 卡彈！敵人加速逼近中", "剛才拼的是 <b>" + C.esc(res.input) + "</b>，快修正再按 Enter 開火！");
      inpBad.focus(); inpBad.select();
      return;
    }

    // 命中！！
    run.hits++;
    run.wordsDone++;
    if (!cur.hints) {
      run.combo++;
      if (run.combo > run.maxCombo) run.maxCombo = run.combo;
    }
    C.recordStat(item, true);

    var tier = weaponTier();
    var hasPower = run.powerShots > 0;
    if (hasPower) run.powerShots--;
    var dmg = 1 + (tier >= 3 ? 1 : 0) + (hasPower ? 1 : 0);
    run.empCharge = Math.min(EMP_MAX_KILLS, run.empCharge + 1);

    var sc = CFG.SCORING;
    var diffMult = sc.diffMultiplier[run.difficulty] || 1;
    var tierMult = tier >= 3 ? 1.8 : (tier === 2 ? 1.35 : 1.0);
    var pwrMult = hasPower ? 1.5 : 1.0;
    var hintMult = cur.hints ? Math.max(0.3, 1 - 0.25 * cur.hints) : 1.0;
    var pts = Math.round((sc.base + Math.min(200, run.combo * 20)) * diffMult * tierMult * pwrMult * hintMult);
    run.score += pts;

    var ex2 = run.enemy ? run.enemy.x : 0.7;
    var ey2 = run.enemy && run.enemy.type === "boss" ? 0.50 : 0.60;
    var beamColor = tier >= 3 ? "#ff2e97" : (tier === 2 ? "#b967ff" : "#00f0ff");
    run.beams.push({ x1: 0.20, y1: 0.62, x2: ex2, y2: ey2, tier: tier, life: 0.24, maxLife: 0.24, color: beamColor });
    run.hero.recoil = 0.16;
    AU.playLaser(tier);
    if (run.combo === 3 || run.combo === 6) AU.playCombo(run.combo);
    if (C.prefs.autoSpeak) AU.speak(item.word);

    run.enemy.hp -= dmg;
    run.enemy.hitFlash = 0.25;

    if (run.enemy.hp <= 0) {
      // 擊破敵人！
      var isBoss = run.enemy.type === "boss";
      run.kills++;
      AU.playExplosion(isBoss);
      spawnExplosion(ex2, ey2, isBoss ? "#ffd300" : beamColor, isBoss ? 48 : 26, isBoss);
      run.shake = isBoss ? 0.45 : 0.22;
      run.hero.dashTimer = isBoss ? 0.85 : 0.5;
      maybeDropLoot(ex2, ey2, run.enemy.type);

      if (isBoss) {
        run.bossKills++;
        run.score += 500;
        if (run.hp < run.maxHp) run.hp++;
        addPopup(ex2, 0.34, "💥 BOSS 擊墜! +500 ❤️", "#ffd300");
        run.sector++;
        run.waveInSector = 0;
      } else {
        addPopup(ex2, 0.42, (dmg >= 2 ? "CRIT! " : "") + "+" + pts, tier >= 3 ? "#ff2e97" : "#39ff14");
        run.waveInSector++;
      }

      if (res.status === "synonym_correct") {
        showArcFeedback("is-good", "✨ 同義字命中！ +" + pts, "輸入 <b>" + C.esc(res.input) + "</b>（原字：" + C.esc(item.word) + "）" + C.relatedSynonymsHtml(item));
      } else {
        $("arcFeedback").classList.add("hidden");
      }

      run.phase = "clearing";
      run.enemy = null;
      updateArcHud();

      setTimeout(function () {
        if (!run || run.finished) return;
        run.phase = "running";
        afterEnemyCleared(isBoss);
      }, isBoss ? 520 : 280);
    } else {
      // Boss / 精英怪受創但還沒死：擊退＋換下一題繼續猛攻！
      AU.playExplosion(false);
      spawnExplosion(ex2, ey2, "#ffd300", 18, false);
      run.shake = 0.18;
      run.enemy.x = Math.min(0.84, run.enemy.x + 0.22);
      addPopup(ex2, 0.38, (dmg >= 2 ? "過載重擊 -" + dmg + "!" : "命中 -" + dmg + "!") + " +" + pts, "#ffd300");
      if (run.mode === "stage" && run.wordsDone >= run.stageTarget) {
        // 避免 stageTarget 與實際剩餘血量不一致
        run.enemy.hp = 0;
        run.kills++;
        run.bossKills++;
        run.enemy = null;
        finishArcade(true);
        return;
      }
      loadArcQuestion(true);
    }
  }

  function afterEnemyCleared(wasBoss) {
    if (run.mode === "stage" && (wasBoss || run.wordsDone >= run.stageTarget)) {
      finishArcade(true);
      return;
    }
    spawnNextEnemy();
  }

  // ------------------------------------------------------------ 撞擊處理
  function handleCollision() {
    if (!run || !run.enemy || run.phase !== "running") return;
    var C = core();
    var cur = run.cur;
    var item = cur.item;

    // 有護盾 → 免費擋下並擊退敵人！
    if (run.shield) {
      run.shield = false;
      AU.playEmp();
      run.shockwaves.push({ x: 0.18, y: 0.6, r: 0.02, maxR: 0.28, life: 0.45, maxLife: 0.45, color: "#00f0ff" });
      run.enemy.x = 0.68;
      run.shake = 0.2;
      addPopup(0.24, 0.38, "🛡️ 護盾擋下攻擊！", "#00f0ff");
      updateArcHud();
      return;
    }

    // 直接受擊扣血
    run.hp--;
    run.combo = 0;
    run.misses++;
    run.wordsDone++;
    run.hero.hurtTimer = 0.55;
    run.shake = 0.4;
    run.redFlash = 0.45;
    AU.playDamage();
    C.recordStat(item, false);
    run.wrongItems.push(item);
    addPopup(0.2, 0.36, "💔 -1 HP!", "#ff4d4d");
    updateArcHud();

    if (run.hp <= 0) {
      spawnExplosion(0.16, 0.6, "#ff4d4d", 40, true);
      run.phase = "over";
      setTimeout(function () { if (run && !run.finished) finishArcade(false); }, 450);
      return;
    }

    // 進入時間凍結（訂正反擊或 1.5 秒顯示正解）
    run.phase = "frozen";
    var rawTyped = $("arcInput").value;
    if (C.prefs.autoSpeak) AU.speak(item.word);

    if (C.prefs.requireCorrection !== false) {
      cur.needsCorrection = true;
      cur.wrongAttempt = rawTyped.trim().toLowerCase().replace(/\s+/g, " ");
      cur.timedOut = true;
      cur.wrongCount = renderArcWrongTopTiles(cur.wrongAttempt, item.word, true);
      renderArcCorrectionTiles(false);

      var inp = $("arcInput");
      inp.value = "";
      inp.readOnly = false;
      inp.placeholder = "時間暫停！照著下排打「" + item.word + "」發射反擊砲";
      $("btnArcFire").innerHTML = '⚡ 反擊 <kbd>Enter</kbd>';
      $("btnArcHint").disabled = true;
      showArcFeedback("is-bad", "⏸ 遭受撞擊！時間暫停 — 反擊訂正",
        '<div>請重打正確拼字 <b class="corr-inline-word">' + C.esc(item.word) + "</b>（" + C.esc(item.pos) + " " + C.esc(item.meaning) + "）發射反擊砲繼續衝刺！</div>" + C.relatedSynonymsHtml(item));
      focusArcInput();
    } else {
      cur.wrongAttempt = rawTyped.trim().toLowerCase().replace(/\s+/g, " ");
      renderArcWrongTopTiles(cur.wrongAttempt, item.word, true);
      renderArcCorrectionTiles(true);
      $("arcInput").readOnly = true;
      showArcFeedback("is-bad", "💔 遭受撞擊 — 正確拼字",
        '<div><b class="corr-inline-word">' + C.esc(item.word) + "</b>（" + C.esc(item.pos) + " " + C.esc(item.meaning) + "）</div>" + C.relatedSynonymsHtml(item));
      var enemyRef = run.enemy;
      run.autoResumeTimer = setTimeout(function () {
        if (!run || run.finished || run.enemy !== enemyRef) return;
        run.enemy = null;
        run.phase = "running";
        afterEnemyCleared(false);
      }, 1500);
    }
  }

  // ------------------------------------------------------------ 雷達提示 & EMP 大招 & 暫停
  function useArcHint() {
    if (!run || !run.cur || run.phase !== "running" || run.cur.needsCorrection) return;
    var C = core();
    var cur = run.cur, t = cur.item.word;
    var cands = [];
    for (var i = 0; i < t.length; i++) if (/[A-Za-z]/.test(t[i]) && !cur.reveal.has(i)) cands.push(i);
    if (cands.length <= 1) { C.toast("只剩最後一個字母了，快開火！"); focusArcInput(); return; }
    cur.reveal.add(cands[Math.floor(Math.random() * cands.length)]);
    cur.hints++;
    AU.playHint();
    renderArcTiles();
    addPopup(0.24, 0.45, "💡 雷達揭開 1 字母", "#ffd300");
    focusArcInput();
  }

  function triggerEmp() {
    if (!run || run.phase !== "running" || run.empCharge < EMP_MAX_KILLS) return;
    run.empCharge = 0;
    run.empFreezeTimer = 6.0;
    AU.playEmp();
    run.shockwaves.push({ x: 0.16, y: 0.58, r: 0.02, maxR: 0.95, life: 0.65, maxLife: 0.65, color: "#00f0ff" });
    addPopup(0.5, 0.32, "⚡ EMP 脈衝！凍結 6s + 2 提示", "#00f0ff");

    // 額外揭開 2 個字母（不扣連擊）
    if (run.cur && !run.cur.needsCorrection) {
      var t = run.cur.item.word, cands = [];
      for (var i = 0; i < t.length; i++) if (/[A-Za-z]/.test(t[i]) && !run.cur.reveal.has(i)) cands.push(i);
      core().shuffle(cands).slice(0, 2).forEach(function (idx) { run.cur.reveal.add(idx); });
      renderArcTiles();
    }
    updateArcHud();
    focusArcInput();
  }

  function togglePause(forcePause) {
    if (!run || run.finished || run.phase === "over") return;
    if (forcePause === true && run.phase !== "running") return;
    if (run.phase === "paused") {
      run.phase = run._prevPhase || "running";
      $("arcPauseMask").classList.add("hidden");
      lastFrameTs = performance.now();
      focusArcInput();
    } else if (run.phase === "running" || run.phase === "frozen") {
      run._prevPhase = run.phase;
      run.phase = "paused";
      $("arcPauseMask").classList.remove("hidden");
    }
  }

  // ------------------------------------------------------------ 結算與上榜
  function finishArcade(victory) {
    if (!run || run.finished) return;
    run.finished = true;
    run.phase = "over";
    if (run.autoResumeTimer) clearTimeout(run.autoResumeTimer);
    stopLoop();

    var C = core();
    var total = run.hits + run.misses;
    var acc = total ? Math.round((run.hits / total) * 100) : 0;
    var stars = victory ? (run.hp >= 3 ? 3 : 2) : (run.kills >= 5 ? 2 : (run.kills >= 1 ? 1 : 0));
    run.accuracy = acc;
    run.elapsed = Date.now() - run.startedAt;

    var newBest = C.updateBestScore(run.score);
    AU.playRoundClear(stars);

    $("arcResultTitle").textContent = victory
      ? (newBest ? "🎉 MISSION CLEAR + NEW BEST!" : "🎯 MISSION CLEAR!")
      : (newBest ? "🔥 NEW HIGH SCORE!" : "💥 SYSTEM DOWN");
    $("arcResultStars").innerHTML = [1, 2, 3].map(function (n) {
      return '<span class="' + (n <= stars ? "star-on" : "star-off") + '">★</span>';
    }).join("");
    $("arcResultScore").textContent = String(run.score);
    $("arcResultKills").textContent = run.kills + " / " + run.bossKills;
    $("arcResultAcc").textContent = acc + "%";
    $("arcResultCombo").textContent = String(run.maxCombo);

    if (run.wrongItems.length) {
      var uniq = [], seen = {};
      run.wrongItems.forEach(function (w) { if (!seen[w.id]) { seen[w.id] = 1; uniq.push(w); } });
      $("arcResultWrongList").innerHTML = "<div>本次失誤／未擊破單字（已收入錯題本）：</div>" +
        uniq.map(function (w) { return '<span class="wrong-item">' + C.esc(w.word) + " ・ " + C.esc(w.meaning) + "</span>"; }).join("");
    } else {
      $("arcResultWrongList").innerHTML = "<div>🔥 零失誤完美通關！全彈命中！</div>";
    }

    var canSubmit = run.score > 0 && run.hits >= 1;
    $("arcSubmitScoreBox").classList.toggle("hidden", !canSubmit);
    var noteEl = $("arcSubmitScoreNote");
    noteEl.classList.toggle("hidden", canSubmit);
    if (!canSubmit) noteEl.textContent = "💡 至少擊中 1 題得分後即可上傳排行榜。";
    $("arcResultName").value = C.prefs.playerName || "";
    $("btnArcSubmitScore").disabled = false;
    $("btnArcSubmitScore").textContent = LB.isCloudEnabled() ? "🏆 上傳雲端排行榜" : "🏆 上傳排行榜";

    showArcScreen("result");
  }

  function submitArcScore() {
    if (!run || run.submitted) return;
    var C = core();
    var chk = LB.checkName($("arcResultName").value);
    if (!chk.ok) { C.toast(chk.reason, true); return; }
    C.prefs.playerName = chk.name;
    C.savePrefs();
    $("btnArcSubmitScore").disabled = true;

    LB.submitEntry({
      playerName: chk.name,
      score: run.score,
      accuracy: run.accuracy,
      correctCount: run.hits,
      totalCount: Math.max(1, run.hits + run.misses),
      maxCombo: run.maxCombo,
      difficulty: run.difficulty,
      stage: "arcade",
      scopeLabel: run.scope,
      avgMsPerQuestion: Math.round(run.elapsed / Math.max(1, run.hits + run.misses))
    }).then(function (saved) {
      run.submitted = true;
      if (saved && saved._cloudSynced === false) {
        C.toast("⚠️ 雲端上傳失敗，已暫存本機排行榜", true);
      } else {
        C.toast(LB.isCloudEnabled() ? "🏆 射擊戰績已同步至全站排行榜！" : "🏆 已上傳本機排行榜！");
      }
      $("boardStage").value = "arcade";
      $("boardDiff").value = "ALL";
      C.showTab("board");
    }).catch(function (err) {
      $("btnArcSubmitScore").disabled = false;
      C.toast(err && err.message ? err.message : "上傳失敗", true);
    });
  }

  // ------------------------------------------------------------ 60 FPS Canvas 引擎
  function startLoop() {
    stopLoop();
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function tick(now) {
    if (!run || run.finished) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
    lastFrameTs = now;
    updateWorld(dt);
    drawWorld();
    rafId = requestAnimationFrame(tick);
  }

  function updateWorld(dt) {
    if (run.phase === "paused") return;

    // 更新景深背景捲動（衝刺與過載時高速加速！）
    var dashBoost = run.hero.dashTimer > 0 ? 2.8 : (weaponTier() >= 3 ? 1.55 : 1.0);
    var scrollMult = run.phase === "frozen" ? 0.08 : dashBoost;
    run.scenery.scroll = (run.scenery.scroll + dt * 0.11 * scrollMult) % 1;
    run.scenery.gridScroll = (run.scenery.gridScroll + dt * 1.45 * scrollMult) % 1;

    if (run.hero.dashTimer > 0) run.hero.dashTimer = Math.max(0, run.hero.dashTimer - dt);
    if (run.hero.hurtTimer > 0) run.hero.hurtTimer = Math.max(0, run.hero.hurtTimer - dt);
    if (run.hero.recoil > 0) run.hero.recoil = Math.max(0, run.hero.recoil - dt);
    if (run.phase !== "frozen") run.hero.runPhase += dt * (11 * scrollMult);
    if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 1.6);
    if (run.redFlash > 0) run.redFlash = Math.max(0, run.redFlash - dt * 1.6);

    if (run.bossBannerTimer > 0) {
      run.bossBannerTimer -= dt;
      if (run.bossBannerTimer <= 0) $("arcBanner").classList.add("hidden");
    }

    // 狀態計時器
    var hudDirty = false;
    if (run.phase === "running") {
      if (run.slowTimer > 0) {
        var prevS = Math.ceil(run.slowTimer);
        run.slowTimer = Math.max(0, run.slowTimer - dt);
        if (Math.ceil(run.slowTimer) !== prevS) hudDirty = true;
      }
      if (run.empFreezeTimer > 0) {
        var prevE = Math.ceil(run.empFreezeTimer);
        run.empFreezeTimer = Math.max(0, run.empFreezeTimer - dt);
        if (Math.ceil(run.empFreezeTimer) !== prevE) hudDirty = true;
      }
    }
    if (hudDirty) updateArcHud();

    // 敵人推進
    if (run.enemy && run.phase === "running") {
      run.enemy.bob += dt * 4.5;
      if (run.enemy.hitFlash > 0) run.enemy.hitFlash = Math.max(0, run.enemy.hitFlash - dt);
      if (run.empFreezeTimer <= 0) {
        var slowFactor = run.slowTimer > 0 ? 0.45 : 1.0;
        var dx = (0.76 / run.enemy.duration) * slowFactor * dt;
        run.enemy.x -= dx;
        if (run.enemy.x <= 0.18) {
          run.enemy.x = 0.18;
          handleCollision();
        }
      }
    }

    // 戰利品磁吸飛向主角
    for (var li = run.loots.length - 1; li >= 0; li--) {
      var l = run.loots[li];
      l.t += dt * 1.55;
      if (l.t >= 1) {
        applyLoot(l.kind);
        run.loots.splice(li, 1);
      } else {
        var ease = l.t * l.t;
        l.x = l.sx + (0.16 - l.sx) * ease;
        l.y = l.sy + (0.60 - l.sy) * ease - Math.sin(l.t * Math.PI) * 0.22;
      }
    }

    // 光束、粒子、震波、飄字
    for (var bi = run.beams.length - 1; bi >= 0; bi--) {
      run.beams[bi].life -= dt;
      if (run.beams[bi].life <= 0) run.beams.splice(bi, 1);
    }
    for (var pi = run.particles.length - 1; pi >= 0; pi--) {
      var p = run.particles[pi];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 0.55 * dt;
      if (p.life <= 0) run.particles.splice(pi, 1);
    }
    for (var si = run.shockwaves.length - 1; si >= 0; si--) {
      var sw = run.shockwaves[si];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) run.shockwaves.splice(si, 1);
    }
    for (var fi = run.popups.length - 1; fi >= 0; fi--) {
      var pp = run.popups[fi];
      pp.life -= dt;
      pp.y -= dt * 0.14;
      if (pp.life <= 0) run.popups.splice(fi, 1);
    }
  }

  function drawWorld() {
    var cv = $("arcadeCanvas");
    if (!cv) return;
    var rect = cv.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(320, Math.round((rect.width || 840) * dpr));
    var H = Math.max(130, Math.round((rect.height || 230) * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = cv.getContext("2d");
    var sec = SECTORS[(run.sector - 1) % SECTORS.length];

    ctx.save();
    if (run.shake > 0) {
      var mag = run.shake * 10 * dpr;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. 賽博夜空漸層
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, sec.skyTop);
    grad.addColorStop(0.72, sec.skyBot);
    grad.addColorStop(1, "#050612");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. 閃爍星空
    run.scenery.stars.forEach(function (st) {
      var sx = ((st.x - run.scenery.scroll * 0.25 + 1) % 1) * W;
      var sy = st.y * H;
      ctx.globalAlpha = 0.4 + 0.5 * Math.sin(st.tw + run.hero.runPhase * 0.25);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx, sy, st.r * dpr, st.r * dpr);
    });
    ctx.globalAlpha = 1;

    // 3. 霓虹合成波太陽
    var sunX = W * 0.78, sunY = H * 0.42, sunR = H * 0.24;
    var sunG = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
    sunG.addColorStop(0, "#ffd300");
    sunG.addColorStop(1, sec.accent);
    ctx.fillStyle = sunG;
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // 4. 遠景賽博城市高樓捲動
    var horizonY = H * 0.74;
    run.scenery.towers.forEach(function (tw) {
      var tx = ((tw.x - run.scenery.scroll + 1.2) % 1.15 - 0.08) * W;
      var bw = tw.w * W, bh = tw.h * H;
      ctx.fillStyle = sec.tower;
      ctx.fillRect(tx, horizonY - bh, bw, bh);
      ctx.strokeStyle = sec.grid;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(tx, horizonY - bh, bw, bh);
      // 霓虹窗燈
      ctx.fillStyle = tw.winSeed % 2 ? sec.grid : sec.accent;
      ctx.globalAlpha = 0.35;
      for (var wy = horizonY - bh + 6 * dpr; wy < horizonY - 8 * dpr; wy += 10 * dpr) {
        if (((tw.winSeed + Math.floor(wy)) % 3) !== 0) {
          ctx.fillRect(tx + 4 * dpr, wy, bw - 8 * dpr, 3 * dpr);
        }
      }
    });
    ctx.globalAlpha = 1;

    // 5. 透視霓虹網格賽道地板
    ctx.fillStyle = "#06081a";
    ctx.fillRect(0, horizonY, W, H - horizonY);
    ctx.strokeStyle = sec.grid;
    ctx.lineWidth = Math.max(1, 1.3 * dpr);
    ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.moveTo(0, horizonY); ctx.lineTo(W, horizonY); ctx.stroke();
    // 橫線
    for (var gy = 1; gy <= 4; gy++) {
      var py = horizonY + Math.pow(gy / 4, 1.6) * (H - horizonY);
      ctx.globalAlpha = 0.25 + gy * 0.1;
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
    }
    // 捲動縱線
    ctx.globalAlpha = 0.32;
    for (var gx = -2; gx <= 14; gx++) {
      var topX = ((gx - run.scenery.gridScroll) / 12) * W;
      var botX = W * 0.5 + (topX - W * 0.5) * 1.9;
      ctx.beginPath(); ctx.moveTo(topX, horizonY); ctx.lineTo(botX, H); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 緩速或 EMP 全場濾鏡
    if (run.empFreezeTimer > 0 || run.slowTimer > 0) {
      ctx.fillStyle = run.empFreezeTimer > 0 ? "rgba(0, 240, 255, 0.12)" : "rgba(126, 232, 255, 0.08)";
      ctx.fillRect(0, 0, W, H);
    }

    // 6. 繪製主角（賽博特工）
    drawHero(ctx, W, H, horizonY, dpr);

    // 7. 繪製敵人＋鎖定瞄準框＋血條
    if (run.enemy) drawEnemy(ctx, W, H, horizonY, dpr);

    // 8. 繪製雷射光束
    run.beams.forEach(function (b) {
      var a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = "round";
      var thick = (b.tier >= 3 ? 14 : (b.tier === 2 ? 8 : 5)) * dpr;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 18 * dpr;
      if (b.tier === 2) {
        ctx.strokeStyle = b.color; ctx.lineWidth = thick * 0.65;
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H - 5 * dpr); ctx.lineTo(b.x2 * W, b.y2 * H - 5 * dpr); ctx.stroke();
        ctx.strokeStyle = "#00f0ff";
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H + 5 * dpr); ctx.lineTo(b.x2 * W, b.y2 * H + 5 * dpr); ctx.stroke();
      } else {
        ctx.strokeStyle = b.color; ctx.lineWidth = thick;
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H); ctx.lineTo(b.x2 * W, b.y2 * H); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = thick * 0.4;
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H); ctx.lineTo(b.x2 * W, b.y2 * H); ctx.stroke();
      }
      ctx.restore();
    });

    // 9. 震波圈
    run.shockwaves.forEach(function (sw) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3 * dpr;
      ctx.beginPath();
      ctx.arc(sw.x * W, sw.y * H, sw.r * W, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 10. 戰利品光球
    var lootIcon = { hp: "❤️", shield: "🛡️", slow: "⏱️", power: "⚡" };
    run.loots.forEach(function (l) {
      var lx = l.x * W, ly = l.y * H;
      ctx.save();
      ctx.fillStyle = "rgba(0, 240, 255, 0.25)";
      ctx.beginPath(); ctx.arc(lx, ly, 14 * dpr, 0, Math.PI * 2); ctx.fill();
      ctx.font = Math.round(16 * dpr) + "px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(lootIcon[l.kind] || "★", lx, ly);
      ctx.restore();
    });

    // 11. 粒子火花
    run.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * W, p.y * H, p.size * dpr, p.size * dpr);
    });
    ctx.globalAlpha = 1;

    // 12. 浮動傷害／戰利品文字
    run.popups.forEach(function (pp) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
      ctx.font = "700 " + Math.round(14 * dpr) + "px 'Chakra Petch', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(pp.text, pp.x * W + 1.5 * dpr, pp.y * H + 1.5 * dpr);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x * W, pp.y * H);
      ctx.restore();
    });

    // 受傷紅閃
    if (run.redFlash > 0) {
      ctx.fillStyle = "rgba(255, 40, 60, " + (run.redFlash * 0.45) + ")";
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  function drawHero(ctx, W, H, groundY, dpr) {
    var h = run.hero;
    var dashOff = h.dashTimer > 0 ? Math.sin(h.dashTimer * 6) * 0.05 : 0;
    var hx = (h.x + dashOff - h.recoil * 0.08) * W;
    var s = Math.min(H / 220, 1.15) * dpr;
    var bob = Math.abs(Math.sin(h.runPhase)) * 5 * s;
    var hy = groundY - bob;
    var tier = weaponTier();

    ctx.save();
    // 衝刺殘影
    if (h.dashTimer > 0 || tier >= 3) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = tier >= 3 ? "#ff2e97" : "#00f0ff";
      ctx.fillRect(hx - 24 * s, hy - 42 * s, 16 * s, 32 * s);
      ctx.globalAlpha = 1;
    }

    // 受傷閃爍
    if (h.hurtTimer > 0 && Math.floor(h.hurtTimer * 20) % 2 === 0) ctx.globalAlpha = 0.35;

    // 霓虹披風
    var capeWave = Math.sin(h.runPhase * 1.4) * 6 * s;
    ctx.fillStyle = tier >= 3 ? "#ff2e97" : "#b967ff";
    ctx.beginPath();
    ctx.moveTo(hx - 4 * s, hy - 34 * s);
    ctx.lineTo(hx - 28 * s, hy - 22 * s + capeWave);
    ctx.lineTo(hx - 22 * s, hy - 12 * s + capeWave);
    ctx.lineTo(hx - 2 * s, hy - 20 * s);
    ctx.closePath(); ctx.fill();

    // 雙腿奔跑動畫
    var leg = Math.sin(h.runPhase) * 11 * s;
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 4.5 * s;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx, hy - 16 * s); ctx.lineTo(hx + leg, hy); ctx.stroke();
    ctx.strokeStyle = "#5c6bff";
    ctx.beginPath(); ctx.moveTo(hx, hy - 16 * s); ctx.lineTo(hx - leg, hy); ctx.stroke();

    // 身體盔甲
    ctx.fillStyle = "#16204d";
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 2 * s;
    ctx.fillRect(hx - 8 * s, hy - 36 * s, 17 * s, 21 * s);
    ctx.strokeRect(hx - 8 * s, hy - 36 * s, 17 * s, 21 * s);

    // 賽博頭盔＋發光目鏡
    ctx.fillStyle = "#1c2860";
    ctx.beginPath(); ctx.arc(hx + 1 * s, hy - 44 * s, 10 * s, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tier >= 3 ? "#ffd300" : "#00f0ff";
    ctx.fillRect(hx + 2 * s, hy - 47 * s, 9 * s, 4.5 * s);

    // 電漿步槍
    ctx.fillStyle = "#2b3575";
    ctx.fillRect(hx + 6 * s, hy - 30 * s, 22 * s, 7 * s);
    ctx.fillStyle = tier >= 3 ? "#ff2e97" : (tier === 2 ? "#b967ff" : "#00f0ff");
    ctx.fillRect(hx + 20 * s, hy - 29 * s, 9 * s, 4 * s);

    // 蓄力能量光球（隨打字進度放大！）
    if (h.charge > 0 || run.powerShots > 0) {
      var cr = (4 + h.charge * 10) * s;
      var cColor = run.powerShots > 0 ? "#ffd300" : (tier >= 3 ? "#ff2e97" : "#00f0ff");
      ctx.shadowColor = cColor;
      ctx.shadowBlur = 14 * s;
      ctx.fillStyle = cColor;
      ctx.globalAlpha = 0.75;
      ctx.beginPath(); ctx.arc(hx + 31 * s, hy - 27 * s, cr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(hx + 31 * s, hy - 27 * s, cr * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    // 能量護盾罩
    if (run.shield) {
      ctx.strokeStyle = "#00f0ff";
      ctx.fillStyle = "rgba(0, 240, 255, 0.14)";
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath(); ctx.arc(hx + 4 * s, hy - 28 * s, 32 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemy(ctx, W, H, groundY, dpr) {
    var e = run.enemy;
    var ex = e.x * W;
    var s = Math.min(H / 220, 1.15) * dpr;
    var bob = Math.sin(e.bob) * 6 * s;
    var isBoss = e.type === "boss";
    var ey = isBoss ? (groundY - 52 * s + bob * 0.6) : (e.type === "drone" ? groundY - 46 * s + bob : groundY - 26 * s);

    ctx.save();
    var primary = e.hitFlash > 0 ? "#ffffff" : (isBoss ? "#ff2e55" : (e.type === "elite" ? "#ffd300" : (e.type === "drone" ? "#ff2e97" : "#ff7b29")));

    if (isBoss) {
      // 巨型機甲 BOSS
      ctx.fillStyle = "#260919";
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3 * s;
      ctx.shadowColor = primary; ctx.shadowBlur = 16 * s;
      ctx.fillRect(ex - 36 * s, ey - 38 * s, 72 * s, 68 * s);
      ctx.strokeRect(ex - 36 * s, ey - 38 * s, 72 * s, 68 * s);
      // 肩砲
      ctx.fillRect(ex - 48 * s, ey - 28 * s, 14 * s, 18 * s);
      ctx.strokeRect(ex - 48 * s, ey - 28 * s, 14 * s, 18 * s);
      // 核心反應爐
      ctx.fillStyle = "#ffd300";
      ctx.beginPath(); ctx.arc(ex - 4 * s, ey - 6 * s, 14 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(ex - 4 * s, ey - 6 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
      // 上方 Boss 血條
      ctx.shadowBlur = 0;
      var bw = 90 * s, bh = 8 * s, bx = ex - bw / 2, by = ey - 54 * s;
      ctx.fillStyle = "#120612"; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "#ff2e55"; ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.2 * s; ctx.strokeRect(bx, by, bw, bh);
    } else if (e.type === "elite") {
      // 重裝護盾機兵
      ctx.fillStyle = "#2b2009";
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5 * s;
      ctx.fillRect(ex - 18 * s, ey - 26 * s, 36 * s, 44 * s);
      ctx.strokeRect(ex - 18 * s, ey - 26 * s, 36 * s, 44 * s);
      ctx.fillStyle = "#ff4d4d";
      ctx.fillRect(ex - 13 * s, ey - 16 * s, 12 * s, 6 * s);
      if (e.hp >= 2) {
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 3 * s;
        ctx.beginPath(); ctx.arc(ex - 20 * s, ey - 4 * s, 24 * s, Math.PI * 0.65, Math.PI * 1.35); ctx.stroke();
      }
    } else if (e.type === "drone") {
      // 霓虹懸浮無人機
      ctx.fillStyle = "#260c29";
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath(); ctx.arc(ex, ey, 18 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd300";
      ctx.beginPath(); ctx.arc(ex - 6 * s, ey, 6 * s, 0, Math.PI * 2); ctx.fill();
      // 雙翼
      ctx.strokeStyle = "#00f0ff";
      ctx.beginPath(); ctx.moveTo(ex - 26 * s, ey - 14 * s); ctx.lineTo(ex + 26 * s, ey - 14 * s); ctx.stroke();
    } else {
      // 裝甲砲台
      ctx.fillStyle = "#2b1408";
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5 * s;
      ctx.fillRect(ex - 20 * s, ey - 12 * s, 40 * s, 28 * s);
      ctx.strokeRect(ex - 20 * s, ey - 12 * s, 40 * s, 28 * s);
      ctx.fillStyle = primary;
      ctx.fillRect(ex - 32 * s, ey - 4 * s, 14 * s, 7 * s);
    }

    // EMP 凍結電流效果
    if (run.empFreezeTimer > 0) {
      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 2 * s;
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.beginPath(); ctx.arc(ex, ey, (isBoss ? 50 : 28) * s, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 雷射瞄準鎖定框（隨輸入字數收緊！）
    var lockR = ((isBoss ? 52 : 30) - run.hero.charge * 10) * s;
    ctx.strokeStyle = run.hero.charge >= 0.95 ? "#39ff14" : "#00f0ff";
    ctx.lineWidth = 2 * s;
    ctx.globalAlpha = 0.75;
    var cs = 8 * s;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      var cx = ex + c[0] * lockR, cy = ey + c[1] * lockR;
      ctx.beginPath();
      ctx.moveTo(cx - c[0] * cs, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - c[1] * cs);
      ctx.stroke();
    });

    // 逼近危險進度條（貼地）
    var danger = Math.max(0, Math.min(1, (0.94 - e.x) / (0.94 - 0.18)));
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = danger > 0.72 ? "#ff4d4d" : "#00f0ff";
    ctx.fillRect(ex - 20 * s, groundY + 4 * s, 40 * s * (1 - danger), 3 * s);
    ctx.restore();
  }

  // ------------------------------------------------------------ 事件綁定
  function bindArcade() {
    var C = core();
    $("arcModeStage").addEventListener("click", function () { arcPrefs.mode = "stage"; saveArcPrefs(); renderArcSetup(); });
    $("arcModeEndless").addEventListener("click", function () { arcPrefs.mode = "endless"; saveArcPrefs(); renderArcSetup(); });
    $("arcStageSize").addEventListener("change", function (e) { arcPrefs.stageSize = parseInt(e.target.value, 10) || 10; saveArcPrefs(); });

    ["slow", "normal", "fast"].forEach(function (sp) {
      $("arcSpeed" + sp.charAt(0).toUpperCase() + sp.slice(1)).addEventListener("click", function () {
        arcPrefs.speed = sp; saveArcPrefs(); renderArcSetup();
      });
    });

    ["easy", "medium", "hard"].forEach(function (d) {
      $("arcDiff" + d.charAt(0).toUpperCase() + d.slice(1)).addEventListener("click", function () {
        C.prefs.difficulty = d; C.savePrefs(); renderArcSetup(); C.renderSetup();
      });
    });

    $("arcLevelGroups").addEventListener("click", function (e) {
      var allBtn = e.target.closest("[data-arcgroup]");
      if (allBtn) {
        var gid = allBtn.dataset.arcgroup;
        var gIds = REG.LEVELS.filter(function (l) { return l.group === gid && l.status === "active"; }).map(function (l) { return l.id; });
        var allOn = gIds.every(function (id) { return C.prefs.levels.indexOf(id) !== -1; });
        if (allOn) {
          C.prefs.levels = C.prefs.levels.filter(function (id) { return gIds.indexOf(id) === -1; });
          if (!C.prefs.levels.length) C.prefs.levels = [gIds[0]];
        } else {
          gIds.forEach(function (id) { if (C.prefs.levels.indexOf(id) === -1) C.prefs.levels.push(id); });
        }
        C.savePrefs(); renderArcSetup(); C.renderSetup();
        return;
      }
      var card = e.target.closest("[data-arclevel]");
      if (!card) return;
      var id = card.dataset.arclevel;
      var i = C.prefs.levels.indexOf(id);
      if (i === -1) C.prefs.levels.push(id);
      else if (C.prefs.levels.length > 1) C.prefs.levels.splice(i, 1);
      else C.toast("至少需要保留一個分級");
      C.savePrefs(); renderArcSetup(); C.renderSetup();
    });

    $("arcSourceSelect").addEventListener("change", function (e) {
      C.prefs.source = e.target.value; C.savePrefs(); renderArcSetup(); C.renderSetup();
    });
    $("arcRequireCorrection").addEventListener("change", function (e) {
      C.prefs.requireCorrection = e.target.checked; C.savePrefs(); C.renderSetup();
    });
    $("arcAutoSpeakOnLoad").addEventListener("change", function (e) {
      C.prefs.autoSpeakOnLoad = e.target.checked; C.savePrefs(); C.renderSetup();
    });
    $("arcAutoSpeak").addEventListener("change", function (e) {
      C.prefs.autoSpeak = e.target.checked; C.savePrefs(); C.renderSetup();
    });

    $("btnArcStart").addEventListener("click", startArcade);
    $("arcForm").addEventListener("submit", function (e) { e.preventDefault(); fireShot(); });
    $("arcInput").addEventListener("input", function () { AU.playKey(); renderArcTiles(); });
    $("btnArcHint").addEventListener("click", useArcHint);
    $("btnArcSpeak").addEventListener("click", function () { if (run && run.cur) AU.speak(run.cur.item.word); focusArcInput(); });
    $("btnArcEmp").addEventListener("click", triggerEmp);
    $("btnArcPause").addEventListener("click", function () { togglePause(); });
    $("btnArcResume").addEventListener("click", function () { togglePause(); });
    $("btnArcQuit").addEventListener("click", function () {
      if (!run) return;
      if (run.hits === 0 && run.misses === 0) {
        stopLoop(); run = null; showArcScreen("setup"); renderArcSetup();
      } else {
        finishArcade(false);
      }
    });

    $("btnArcSubmitScore").addEventListener("click", submitArcScore);
    $("arcResultName").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submitArcScore(); } });
    $("btnArcPlayAgain").addEventListener("click", startArcade);
    $("btnArcBackSetup").addEventListener("click", function () { showArcScreen("setup"); renderArcSetup(); });

    // 射擊模式專用快捷鍵與直接打字自動聚焦
    document.addEventListener("keydown", function (e) {
      if (C.anyModalOpen()) return;
      var inArc = !$("viewArcade").classList.contains("hidden") && !$("arcScreenGame").classList.contains("hidden");
      if (!inArc || !run || run.finished) return;

      if (e.key === "Escape") { e.preventDefault(); togglePause(); return; }
      if (run.phase === "paused") return;

      if (e.altKey && !e.ctrlKey) {
        var k = e.key.toLowerCase();
        if (k === "h") { e.preventDefault(); useArcHint(); }
        else if (k === "s") { e.preventDefault(); if (run.cur) AU.speak(run.cur.item.word); }
        else if (k === "q") { e.preventDefault(); triggerEmp(); }
        return;
      }

      var inp = $("arcInput");
      if (e.key === "/" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault(); inp.focus(); return;
      }
      if (document.activeElement !== inp && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (/^[a-zA-Z'\-]$/.test(e.key)) {
          e.preventDefault();
          inp.focus();
          inp.value += e.key;
          AU.playKey();
          renderArcTiles();
        } else if (e.key === "Backspace") {
          e.preventDefault();
          inp.focus();
          inp.value = inp.value.slice(0, -1);
          renderArcTiles();
        }
      }
    });
  }

  function init() {
    if (!core()) return;
    if (!initialized) {
      initialized = true;
      loadArcPrefs();
      bindArcade();
      showArcScreen("setup");
    }
    renderArcSetup();
  }

  window.ArcadeShooter = {
    init: init,
    onTabShow: function () {
      if (!initialized) init();
      if (!run || run.finished) renderArcSetup();
      else if (!$("arcScreenGame").classList.contains("hidden")) focusArcInput();
    },
    onTabHide: function () {
      if (run && !run.finished && run.phase === "running") togglePause(true);
    },
    // 測試用輔助接口
    _getRun: function () { return run; },
    _forceCollide: function () { if (run && run.enemy) { run.enemy.x = 0.17; handleCollision(); } }
  };

  if (document.readyState !== "loading" && window.AppCore && window.AppCore.getAllWords().length > 0) init();
})();
