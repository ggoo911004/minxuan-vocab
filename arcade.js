/* 旻軒的英文單字練習室 v1.1.4 - Halo 風格賽博斯巴達橫向射擊模式 (Cyber Spartan) */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG;
  var REG = window.VocabRegistry;
  var LB = window.LeaderboardManager;
  var AU = window.ArcadeAudio;

  function $(id) { return document.getElementById(id); }

  var SECTORS = [
    { name: "SECTOR 1 // HALO RING ALPHA", skyTop: "#04081c", skyBot: "#141847", grid: "#00f0ff", accent: "#ff2e97", tower: "#0d1436", ring: "#5ce6ff" },
    { name: "SECTOR 2 // HIGH CHARITY DOCK", skyTop: "#0b0420", skyBot: "#290d42", grid: "#b967ff", accent: "#ffd300", tower: "#19103b", ring: "#d18cff" },
    { name: "SECTOR 3 // FORERUNNER ARK", skyTop: "#03161a", skyBot: "#0c333b", grid: "#39ff14", accent: "#00f0ff", tower: "#092329", ring: "#7dffb3" },
    { name: "SECTOR 4 // GLASSING FRONT", skyTop: "#1a050b", skyBot: "#3d0e1a", grid: "#ff5c39", accent: "#ffd300", tower: "#290c14", ring: "#ff9d66" }
  ];

  var SPARTAN_CLASSES = {
    spartan: {
      id: "spartan", name: "斯巴達突擊型", badge: "UNSC-117", unlockLv: 1,
      hp: 3, maxHp: 5, startShield: false, autoRechargeHits: 0,
      dodgeStart: 2, dodgeMax: 3, dodgeReloadKills: 3, empMax: 5,
      scoreMult: 1.0, speedMult: 1.0,
      armorMain: "#486b3d", armorLight: "#6f9c5f", armorDark: "#23361d",
      visor1: "#ffb700", visor2: "#fff3ad", trim: "#eab308",
      hasSword: false, heavyPauldron: false
    },
    titan: {
      id: "titan", name: "重裝泰坦型", badge: "HEAVY-052", unlockLv: 5,
      hp: 4, maxHp: 5, startShield: true, autoRechargeHits: 4,
      dodgeStart: 1, dodgeMax: 2, dodgeReloadKills: 4, empMax: 5,
      scoreMult: 1.0, speedMult: 0.92,
      armorMain: "#3a506e", armorLight: "#6789b5", armorDark: "#1b2738",
      visor1: "#ff7714", visor2: "#ffe09e", trim: "#00f0ff",
      hasSword: false, heavyPauldron: true
    },
    phantom: {
      id: "phantom", name: "暗影特戰型", badge: "SPEC-OPS", unlockLv: 8,
      hp: 2, maxHp: 4, startShield: false, autoRechargeHits: 0,
      dodgeStart: 3, dodgeMax: 3, dodgeReloadKills: 2, empMax: 4,
      scoreMult: 1.2, speedMult: 1.0,
      armorMain: "#241c38", armorLight: "#4d3c73", armorDark: "#120d1f",
      visor1: "#ff2e63", visor2: "#a6f9ff", trim: "#ff2e97",
      hasSword: true, heavyPauldron: false
    }
  };

  var SUPPLY_DROPS = [
    { id: "repair", title: "🩸 奈米裝甲修復", desc: "立即回復 2 點生命（溢出滿血轉為 +250 分）" },
    { id: "overshield", title: "🛡️ 蜂巢超載護盾", desc: "立即展開六角能量護盾，並附贈 1 發雙倍火力" },
    { id: "thruster", title: "🌀 推進燃料擴充", desc: "滑鏟閃避上限 +1，並立即補滿全部閃避格數" },
    { id: "overclock", title: "🔥 磁軌武器超頻", desc: "本局後續得分 +25%，並獲得 3 發雙倍火力" }
  ];

  var WEAPONS = {
    plasma: { id: "plasma", name: "電漿蓄力砲", unlockLv: 1, scoreMult: 1.0 },
    rifle: { id: "rifle", name: "UNSC MA5 突擊步槍", unlockLv: 3, scoreMult: 0.9 }
  };

  var SPEED_MULT = { slow: 0.72, normal: 1.0, fast: 1.35 };

  var initialized = false;
  var arcPrefs = { mode: "stage", stageSize: 10, speed: "normal", heroClass: "spartan", weapon: "plasma" };
  var run = null;
  var lastArcWrongs = [];
  var medalTimer = null;
  var rafId = null;
  var lastFrameTs = 0;

  function core() { return window.AppCore; }
  function effLv() { var C = core(); return C && C.getEffectiveLevel ? C.getEffectiveLevel() : 1; }
  function getHeroClass(id) {
    var c = SPARTAN_CLASSES[id] || SPARTAN_CLASSES.spartan;
    return effLv() >= c.unlockLv ? c : SPARTAN_CLASSES.spartan;
  }
  function getWeapon(id) {
    var w = WEAPONS[id] || WEAPONS.plasma;
    return effLv() >= w.unlockLv ? w : WEAPONS.plasma;
  }

  function loadArcPrefs() {
    try {
      var raw = localStorage.getItem(CFG.STORAGE_PREFIX + "arcade_prefs");
      if (raw) Object.assign(arcPrefs, JSON.parse(raw));
      if (!SPARTAN_CLASSES[arcPrefs.heroClass]) arcPrefs.heroClass = "spartan";
      if (!WEAPONS[arcPrefs.weapon]) arcPrefs.weapon = "plasma";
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

  // ------------------------------------------------------------ 設定畫面（含軍階鎖定與完整字彙挑選）
  function renderArcChips(box, items, selected) {
    box.innerHTML = "";
    items.forEach(function (v) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (selected.indexOf(v) !== -1 ? " is-active" : "");
      b.textContent = v;
      b.dataset.val = v;
      box.appendChild(b);
    });
  }

  function renderArcSetup() {
    var C = core();
    if (!C) return;
    var prefs = C.prefs;
    var stats = C.getStats();
    var allWords = C.getAllWords();
    var lvNow = effLv();

    // 若目前選取的機體因等級重置而未解鎖，自動退回突擊型
    if (SPARTAN_CLASSES[arcPrefs.heroClass] && lvNow < SPARTAN_CLASSES[arcPrefs.heroClass].unlockLv) {
      arcPrefs.heroClass = "spartan";
      saveArcPrefs();
    }

    ["spartan", "titan", "phantom"].forEach(function (cid) {
      var el = $("arcClass" + cid.charAt(0).toUpperCase() + cid.slice(1));
      if (!el) return;
      var locked = lvNow < SPARTAN_CLASSES[cid].unlockLv;
      el.classList.toggle("is-locked", locked);
      el.classList.toggle("is-active", !locked && arcPrefs.heroClass === cid);
    });
    if ($("arcLockTitan")) $("arcLockTitan").classList.toggle("hidden", lvNow >= 5);
    if ($("arcLockPhantom")) $("arcLockPhantom").classList.toggle("hidden", lvNow >= 8);

    // 主武器解鎖狀態同步（Lv.3 解鎖 MA5 突擊步槍）
    if (WEAPONS[arcPrefs.weapon] && lvNow < WEAPONS[arcPrefs.weapon].unlockLv) {
      arcPrefs.weapon = "plasma";
      saveArcPrefs();
    }
    ["plasma", "rifle"].forEach(function (wid) {
      var el = $("arcWeapon" + wid.charAt(0).toUpperCase() + wid.slice(1));
      if (!el) return;
      var locked = lvNow < WEAPONS[wid].unlockLv;
      el.classList.toggle("is-locked", locked);
      el.classList.toggle("is-active", !locked && arcPrefs.weapon === wid);
    });
    if ($("arcLockRifle")) $("arcLockRifle").classList.toggle("hidden", lvNow >= 3);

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

    // 計算各分級字數與已精熟數（修復 l.groupId 比對，完整渲染彩色分級卡片！）
    var countByLv = {}, masteredByLv = {}, reviewCount = 0;
    allWords.forEach(function (w) {
      countByLv[w.level] = (countByLv[w.level] || 0) + 1;
      var st = stats[w.id];
      if (st && st.c > 0 && !st.review) masteredByLv[w.level] = (masteredByLv[w.level] || 0) + 1;
      if (st && st.review) reviewCount++;
    });

    var groupsBox = $("arcLevelGroups");
    groupsBox.innerHTML = "";
    REG.GROUPS.forEach(function (grp) {
      var groupLevels = REG.LEVELS.filter(function (l) { return l.groupId === grp.id; });
      if (!groupLevels.length) return;
      var activeIds = groupLevels.filter(function (l) { return l.status === "active"; }).map(function (l) { return l.id; });
      var allSelected = activeIds.length > 0 && activeIds.every(function (id) { return prefs.levels.indexOf(id) !== -1; });

      var wrap = document.createElement("div");
      wrap.className = "level-group";

      var head = document.createElement("div");
      head.className = "level-group-head";
      head.innerHTML = '<span class="level-group-title">' + C.esc(grp.name) + "</span>" +
        (grp.selectable
          ? '<button type="button" class="btn btn-secondary btn-sm" data-arcgroup="' + C.esc(grp.id) + '">' +
            (allSelected ? "取消全選" : "一鍵全選") + "</button>"
          : "");
      wrap.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "level-grid";
      groupLevels.forEach(function (lv) {
        var count = countByLv[lv.id] || 0;
        var mastered = masteredByLv[lv.id] || 0;
        var pct = count ? Math.round((mastered / count) * 100) : 0;
        var locked = lv.status !== "active";
        var b = document.createElement("button");
        b.type = "button";
        b.className = "level-card" + (locked ? " is-locked" : "") + (!locked && prefs.levels.indexOf(lv.id) !== -1 ? " is-active" : "");
        b.style.setProperty("--lv-color", lv.color);
        b.dataset.arclevel = lv.id;
        b.innerHTML = '<span class="lv-badge" style="background:' + lv.color + '">' + C.esc(lv.badge) + "</span>" +
          '<span class="lv-name">' + C.esc(lv.name) + "</span>" +
          '<span class="lv-desc">' + C.esc(lv.description) + "</span>" +
          '<span class="lv-count">' + (locked ? "🔒 即將推出" : count + " 字") + "</span>" +
          (!locked && count > 0
            ? '<div class="lv-mastery"><div class="lv-mastery-text"><span>精熟進度</span><span>' + mastered + "/" + count + " (" + pct + '%)</span></div>' +
              '<div class="lv-bar"><div class="lv-bar-fill" style="width:' + pct + '%"></div></div></div>'
            : "");
        grid.appendChild(b);
      });
      wrap.appendChild(grid);
      groupsBox.appendChild(wrap);
    });

    // 進階篩選：已存清單、主題、詞性
    var lists = C.getSavedLists ? C.getSavedLists() : [];
    var selList = $("arcSavedListSelect");
    var prevVal = selList.value;
    selList.innerHTML = '<option value="">（選擇已存清單）</option>' +
      lists.map(function (l, i) { return '<option value="' + i + '">' + C.esc(l.name) + "（" + l.ids.length + " 字）</option>"; }).join("");
    selList.value = prevVal;

    renderArcChips($("arcTopicChips"), REG.TOPICS, prefs.topics || []);
    renderArcChips($("arcPosChips"), REG.POS_LIST, prefs.pos || []);
    $("btnArcResetWrong").classList.toggle("hidden", prefs.source !== "wrong" || reviewCount === 0);

    var pool = C.getPool(prefs.source);
    $("arcMatchCount").textContent = String(pool.length);
    $("btnArcStart").disabled = pool.length === 0;
    $("btnArcPreview").disabled = pool.length === 0 && C.getPicked().size === 0;
    var hint = "";
    if (pool.length === 0) {
      if (prefs.source === "picked") hint = "尚未勾選單字，請點「🔍 預覽／挑字」或套用已存清單！";
      else if (prefs.source === "wrong") hint = "錯題本目前是空的！先去挑戰一般分級吧。";
      else hint = "目前篩選條件下沒有符合的單字，請調整分級／主題／詞性。";
    }
    $("arcStartHint").textContent = hint;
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
    var spd = (SPEED_MULT[arcPrefs.speed] || 1.0) * (run.cls.speedMult || 1.0);
    var diffBonus = C.prefs.difficulty === "hard" ? 2.0 : (C.prefs.difficulty === "medium" ? 0.8 : 0);
    var sectorScale = 1 + Math.min(0.36, (run.sector - 1) * 0.06);
    var typeScale = enemyType === "boss" ? 1.28 : (enemyType === "elite" ? 1.1 : 1.0);
    return Math.max(5.5, ((7.2 + letters * 0.95 + diffBonus) * typeScale) / (spd * sectorScale));
  }

  // ------------------------------------------------------------ 戰場生成與啟動
  function initScenery() {
    var stars = [];
    for (var i = 0; i < 46; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.58, r: 0.8 + Math.random() * 1.5, tw: Math.random() * 6.28 });
    }
    var towers = [];
    for (var j = 0; j < 18; j++) {
      towers.push({
        x: j / 16, w: 0.042 + Math.random() * 0.045, h: 0.18 + Math.random() * 0.32,
        winSeed: Math.floor(Math.random() * 1000)
      });
    }
    return { stars: stars, towers: towers, scroll: 0, gridScroll: 0 };
  }

  function startArcade(revengeWords) {
    var C = core();
    var isRevenge = Array.isArray(revengeWords) && revengeWords.length > 0;
    var pool = isRevenge ? revengeWords.slice() : C.getPool(C.prefs.source);
    if (!pool.length) { C.toast("沒有可出戰的單字！", true); return; }
    AU.unlock();

    var lvNow = effLv();
    var cls = getHeroClass(arcPrefs.heroClass);
    var wpn = getWeapon(arcPrefs.weapon);
    var hpBonus = lvNow >= 9 ? 1 : 0; // Lv.9 少校解鎖：強化體質 HP+1
    var stageTarget = isRevenge
      ? Math.max(4, pool.length)
      : (arcPrefs.mode === "stage" ? (parseInt(arcPrefs.stageSize, 10) || 10) : 0);

    run = {
      cls: cls,
      weapon: wpn.id,
      weaponSpec: wpn,
      isRevenge: isRevenge,
      mode: isRevenge ? "stage" : arcPrefs.mode,
      stageTarget: stageTarget,
      difficulty: C.prefs.difficulty,
      scope: isRevenge
        ? "🔫 雪恥戰(" + pool.length + "字)"
        : ("🔫 射擊[" + cls.name.slice(0, 2) + (wpn.id === "rifle" ? "/MA5/" : "/") + (arcPrefs.mode === "stage" ? "闖關" + stageTarget : "無盡") + "] " + C.scopeLabel()),
      pool: pool,
      queue: C.shuffle(pool),
      hp: cls.hp + hpBonus,
      baseHp: cls.hp + hpBonus,
      maxHp: cls.maxHp + hpBonus,
      shield: !!cls.startShield,
      shieldCleanHits: 0,
      dodges: lvNow >= 2 ? cls.dodgeStart : 0,
      dodgeMax: lvNow >= 2 ? cls.dodgeMax : 0,
      dodgeKillProg: 0,
      dodgesUsed: 0,
      empMax: cls.empMax,
      empCharge: 0,
      slowTimer: 0,
      empFreezeTimer: 0,
      powerShots: 0,
      dropScoreMult: 1.0,
      midDropGiven: false,
      dropOptions: [],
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
      medals: {},
      lastCleanHitAt: 0,
      multiChain: 0,
      startedAt: Date.now(),
      phase: "running", // running | frozen | paused | drop | clearing | over
      finished: false,
      submitted: false,
      hero: {
        x: 0.14, runPhase: 0, dashTimer: 0, slideTimer: 0, hurtTimer: 0,
        charge: 0, recoil: 0, muzzleFlash: 0, scanTimer: 0, shieldBreakFlash: 0, shieldRechargeAnim: 0, lastStepSign: 1
      },
      enemy: null,
      cur: null,
      beams: [],
      bullets: [],
      casings: [],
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
    $("arcDropMask").classList.add("hidden");
    $("arcMedalToast").classList.add("hidden");
    $("arcFeedback").classList.add("hidden");
    spawnNextEnemy();
    updateArcHud();
    startLoop();
    focusArcInput();
  }

  // ------------------------------------------------------------ Halo 連殺勳章與 ODST 軌道空投
  function awardMedal(key, label) {
    if (!run || effLv() < 3) return;
    run.medals[label] = (run.medals[label] || 0) + 1;
    AU.playMedal();
    var box = $("arcMedalToast");
    box.textContent = label;
    box.classList.remove("hidden");
    if (medalTimer) clearTimeout(medalTimer);
    medalTimer = setTimeout(function () { box.classList.add("hidden"); }, 1850);
  }

  function shouldTriggerSupplyDrop(wasBoss) {
    if (!run || run.finished || effLv() < 6) return false;
    if (run.mode === "endless" && wasBoss) return true;
    if (run.mode === "stage" && !run.isRevenge && !run.midDropGiven && run.stageTarget >= 15) {
      var half = Math.floor((run.stageTarget - 3) / 2);
      if (run.wordsDone >= half && run.wordsDone < run.stageTarget - 3) {
        run.midDropGiven = true;
        return true;
      }
    }
    return false;
  }

  function openSupplyDrop(wasBoss) {
    var C = core();
    run.phase = "drop";
    run._dropWasBoss = !!wasBoss;
    AU.playSupplyDrop();
    var choices = C.shuffle(SUPPLY_DROPS).slice(0, 3);
    // 若尚未解鎖閃避（理論上 Lv.6 已解鎖），確保安全
    run.dropOptions = choices;
    $("arcDropCards").innerHTML = choices.map(function (ch, idx) {
      return '<button type="button" class="arc-drop-card" data-dropidx="' + idx + '">' +
        "<strong>[" + (idx + 1) + "] " + C.esc(ch.title) + "</strong>" +
        "<span>" + C.esc(ch.desc) + "</span></button>";
    }).join("");
    $("arcDropMask").classList.remove("hidden");
  }

  function pickSupplyDrop(idx) {
    if (!run || run.phase !== "drop") return;
    var opt = run.dropOptions[idx];
    if (!opt) return;
    AU.playPickup();
    if (opt.id === "repair") {
      var healed = 0;
      for (var i = 0; i < 2; i++) {
        if (run.hp < run.maxHp) { run.hp++; healed++; } else run.score += 125;
      }
      addPopup(0.22, 0.36, healed ? ("🩸 修復 +" + healed + " HP!") : "🩸 滿血 +250!", "#ff4d79");
    } else if (opt.id === "overshield") {
      run.shield = true;
      run.shieldCleanHits = 0;
      run.hero.shieldRechargeAnim = 0.65;
      run.powerShots += 1;
      addPopup(0.22, 0.36, "🛡️ 超載護盾 + 火力!", "#00f0ff");
    } else if (opt.id === "thruster") {
      run.dodgeMax++;
      run.dodges = run.dodgeMax;
      run.dodgeKillProg = 0;
      addPopup(0.22, 0.36, "🌀 閃避擴充並補滿!", "#d8b4fe");
    } else if (opt.id === "overclock") {
      run.dropScoreMult = +(run.dropScoreMult + 0.25).toFixed(2);
      run.powerShots += 3;
      addPopup(0.22, 0.36, "🔥 武器超頻 +25%!", "#ffd300");
    }
    $("arcDropMask").classList.add("hidden");
    var wb = run._dropWasBoss;
    run.phase = "running";
    lastFrameTs = performance.now();
    updateArcHud();
    proceedAfterEnemyCleared(wb);
  }

  // ------------------------------------------------------------ 敵人生成
  function decideNextEnemyType() {
    if (run.mode === "stage") {
      var remaining = run.stageTarget - run.wordsDone;
      if (remaining <= 3) return { type: "boss", hp: Math.max(1, remaining), name: "聖甲蟲巨型機甲 BOSS" };
      if (remaining >= 5 && run.waveInSector > 0 && run.waveInSector % 3 === 0) {
        return { type: "elite", hp: 2, name: "菁英光刃戰士" };
      }
      return Math.random() < 0.5 ? { type: "drone", hp: 1, name: "先行者哨兵機" } : { type: "turret", hp: 1, name: "星盟電漿砲台" };
    }
    if (run.waveInSector >= 4) {
      var bossHp = run.sector >= 3 ? 4 : 3;
      return { type: "boss", hp: bossHp, name: "SECTOR " + run.sector + " 聖甲蟲 BOSS" };
    }
    if (run.waveInSector === 2) return { type: "elite", hp: 2, name: "菁英光刃戰士" };
    return Math.random() < 0.5 ? { type: "drone", hp: 1, name: "先行者哨兵機" } : { type: "turret", hp: 1, name: "星盟電漿砲台" };
  }

  function spawnNextEnemy() {
    if (!run || run.finished) return;
    var spec = decideNextEnemyType();
    var isBoss = spec.type === "boss";
    var canCoreCharge = isBoss && (effLv() >= 3 || run.sector >= 2);
    run.enemy = {
      type: spec.type,
      name: spec.name,
      hp: spec.hp,
      maxHp: spec.hp,
      x: 0.94,
      bob: 0,
      hitFlash: 0,
      smokeTimer: 0,
      coreCharge: 0,
      coreMax: 5.2,
      coreCooldown: canCoreCharge ? 3.5 : 9999,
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

  function countHiddenLetters(word, reveal) {
    var n = 0;
    for (var i = 0; i < word.length; i++) {
      if (/[A-Za-z]/.test(word[i]) && !reveal.has(i)) n++;
    }
    return n;
  }

  function syncHintButton() {
    if (!run || !run.cur) return;
    var cur = run.cur;
    var btn = $("btnArcHint");
    if (run.phase === "frozen" || cur.needsCorrection) {
      btn.disabled = true;
      btn.classList.remove("btn-decipher");
      btn.innerHTML = '💡 雷達 <kbd>1</kbd>';
      return;
    }
    if (cur.deciphered) {
      btn.disabled = true;
      btn.classList.add("btn-decipher");
      btn.innerHTML = "🔍 破譯投影中";
      return;
    }
    btn.disabled = false;
    var hiddenLeft = countHiddenLetters(cur.item.word, cur.reveal);
    if (cur.hints === 0 && hiddenLeft > 1) {
      btn.classList.remove("btn-decipher");
      btn.innerHTML = '💡 雷達 <kbd>1</kbd>';
    } else {
      btn.classList.add("btn-decipher");
      btn.innerHTML = '🔍 全字破譯 <kbd>1</kbd>';
    }
  }

  function loadArcQuestion(preferLong) {
    var C = core();
    var item = pickNextWord(preferLong);
    var reveal = C.generateClueIndices(item.word, run.difficulty);
    run.cur = {
      item: item, reveal: reveal, hints: 0, deciphered: false,
      needsCorrection: false, wrongAttempt: "", wrongCount: 0, timedOut: false,
      prevTyped: "", hitSlots: {}, uniqueHits: 0, totalSlots: Math.max(1, item.word.length), chipDamage: 0,
      rifleHitsCount: 0, rifleStrayCount: 0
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
    inp.placeholder = run.weapon === "rifle"
      ? "逐字開火！（看彈道有無打偏辨別對錯，拼完按 Enter 點射收頭）"
      : ("直接打字蓄力，按 Enter 開火！（不會拼可按兩下 1 破譯" + (effLv() >= 2 ? "或按 2 閃避" : "") + "）");
    $("btnArcFire").disabled = false;
    $("btnArcFire").innerHTML = '🔫 開火 <kbd>Enter</kbd>';
    $("arcTilesLabel").classList.add("hidden");
    $("arcTilesLabel").textContent = "";
    $("arcCorrectionRow").classList.add("hidden");
    $("arcCorrectionTiles").innerHTML = "";
    $("arcFeedback").classList.add("hidden");
    run.hero.charge = 0;

    syncHintButton();
    renderArcTiles();
    updateArcHud();
    if (C.prefs.autoSpeakOnLoad) AU.speak(item.word);
    focusArcInput();
  }

  function focusArcInput() {
    var inp = $("arcInput");
    if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 0);
  }

  // ------------------------------------------------------------ 字母格渲染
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

    var isRifleStealth = run.weapon === "rifle" && !cur.deciphered;
    var html = "";
    for (var i = 0; i < total; i++) {
      var cls = "tile", ch = "";
      if (i >= L) {
        // MA5 突擊步槍：下方字卡絕不變紅提示，全靠觀察戰場彈道是否打偏！
        cls += cur.deciphered ? " is-wrong-mark is-overflow" : (isRifleStealth ? " is-typed" : " is-overflow");
        ch = typed[i];
      } else if (!/[A-Za-z]/.test(target[i])) {
        cls += " is-fixed"; ch = target[i];
      } else if (cur.deciphered) {
        if (i < typed.length) {
          cls += typed[i] === lowerTarget[i] ? " is-correct" : " is-wrong-mark";
          ch = typed[i];
        } else {
          cls += " is-guide-cool";
          ch = target[i];
        }
      } else if (i < typed.length) {
        cls += " is-typed"; ch = typed[i];
        if (!isRifleStealth && cur.reveal.has(i) && typed[i] !== lowerTarget[i]) cls += " is-conflict";
      } else if (cur.reveal.has(i)) {
        cls += " is-hint"; ch = target[i];
      } else {
        cls += " is-empty"; ch = "_";
      }
      if (i === typed.length && i < L) cls += cur.deciphered ? " is-cursor-cyan" : " is-cursor";
      html += '<span class="' + cls + '">' + C.esc(ch) + "</span>";
    }
    box.innerHTML = html;
  }

  // ------------------------------------------------------------ MA5 突擊步槍逐字實彈射擊與防刷血機制
  function fireRifleRound(isHit, alreadyDamaged) {
    if (!run) return;
    var tier = weaponTier();
    var ex = run.enemy ? run.enemy.x : 0.72;
    var ey = run.enemy ? (run.enemy.type === "boss" ? 0.50 : 0.58) : 0.58;
    var tracerCol = tier >= 3 ? "#fb923c" : (tier === 2 ? "#38bdf8" : "#fde047");

    run.hero.muzzleFlash = 0.075;
    run.hero.recoil = 0.065;

    // 拋出旋轉黃銅彈殼
    run.casings.push({
      x: 0.19, y: 0.55,
      vx: -0.09 - Math.random() * 0.08,
      vy: -0.24 - Math.random() * 0.09,
      rot: Math.random() * 3, vrot: 14 + Math.random() * 8,
      life: 0.52, maxLife: 0.52
    });

    if (isHit) {
      run.cur.rifleHitsCount++;
      AU.playRifleHit(tier);
      var ty = ey + (Math.random() - 0.5) * 0.06;
      run.bullets.push({
        x1: 0.23, y1: 0.57, x2: ex - 0.01, y2: ty,
        hit: true, ricochet: false, color: alreadyDamaged ? "#cbd5e1" : tracerCol,
        life: 0.11, maxLife: 0.11
      });
      if (run.enemy) run.enemy.hitFlash = alreadyDamaged ? 0.05 : 0.11;
      // 命中火花（首次擊碎該格護甲火花更亮；退格重打同一格僅微光確認命中、不重複扣血）
      var spCount = alreadyDamaged ? 4 : 9;
      for (var i = 0; i < spCount; i++) {
        var ang = Math.PI * 0.6 + Math.random() * Math.PI * 0.8;
        var spd = 0.12 + Math.random() * 0.25;
        run.particles.push({
          x: ex - 0.015, y: ty,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.05,
          life: 0.22 + Math.random() * 0.15, maxLife: 0.37,
          size: alreadyDamaged ? 2 : 3,
          color: alreadyDamaged ? "#94a3b8" : tracerCol
        });
      }
    } else {
      // 打錯字母：下方字格不變紅，但戰場上子彈明顯隨機打偏（高空掠過或擦地跳彈！）
      run.cur.rifleStrayCount++;
      AU.playRifleMiss();
      var groundRicochet = Math.random() < 0.5;
      var tx, ty2, rx = 0, ry = 0;
      if (groundRicochet) {
        tx = 0.35 + Math.random() * Math.max(0.14, ex - 0.42);
        ty2 = 0.76;
        rx = Math.min(0.98, tx + 0.12 + Math.random() * 0.08);
        ry = 0.52 - Math.random() * 0.16;
        // 擦地跳彈火花
        for (var j = 0; j < 6; j++) {
          run.particles.push({
            x: tx, y: ty2,
            vx: 0.08 + Math.random() * 0.18, vy: -0.14 - Math.random() * 0.16,
            life: 0.25, maxLife: 0.25, size: 2.4, color: "#fde047"
          });
        }
      } else {
        tx = Math.min(0.99, ex + 0.10 + Math.random() * 0.08);
        ty2 = 0.08 + Math.random() * 0.21;
      }
      run.bullets.push({
        x1: 0.23, y1: 0.57, x2: tx, y2: ty2,
        hit: false, ricochet: groundRicochet, rx: rx, ry: ry,
        color: "#cbd5e1", life: 0.17, maxLife: 0.17
      });
    }
  }

  function onArcTypingInput() {
    if (!run || !run.cur) return;
    var cur = run.cur;
    var typed = $("arcInput").value.toLowerCase();
    var canRifleFire = run.weapon === "rifle" && (run.phase === "running" || (run.phase === "frozen" && cur.needsCorrection));

    if (!canRifleFire) {
      cur.prevTyped = typed;
      AU.playKey();
      renderArcTiles();
      return;
    }

    var prev = cur.prevTyped || "";
    cur.prevTyped = typed;

    // 按退格鍵（Backspace）刪除時不開槍，也不回復已削掉的護甲
    if (typed.length <= prev.length) {
      AU.playKey();
      renderArcTiles();
      return;
    }

    var lowerTarget = cur.item.word.toLowerCase();
    var visualOnly = cur.needsCorrection || cur.deciphered;
    var startIdx = Math.max(prev.length, typed.length - 3);
    for (var k = startIdx; k < typed.length; k++) {
      var prefixOk = (k < lowerTarget.length) && (typed.slice(0, k + 1) === lowerTarget.slice(0, k + 1));
      if (prefixOk) {
        if (visualOnly) {
          // 反擊訂正／全字破譯期間同樣維持 MA5 突擊步槍實彈與拋殼手感（不重複刷血）
          fireRifleRound(true, true);
        } else {
          var firstHitOnSlot = !cur.hitSlots[k];
          if (firstHitOnSlot) {
            cur.hitSlots[k] = true;
            cur.uniqueHits++;
            cur.chipDamage = Math.min(0.88, (cur.uniqueHits / cur.totalSlots) * 0.88);
            // 首次命中該字母護甲：微幅壓制擊退敵人！
            if (run.enemy) {
              var tierBoost = weaponTier() >= 3 ? 1.35 : (weaponTier() === 2 ? 1.15 : 1.0);
              var push = (run.enemy.type === "boss" ? 0.011 : 0.021) * tierBoost;
              run.enemy.x = Math.min(0.94, run.enemy.x + push);
            }
          }
          fireRifleRound(true, !firstHitOnSlot);
        }
      } else {
        fireRifleRound(false, false);
      }
    }
    renderArcTiles();
  }

  function showArcFeedback(kind, title, bodyHtml) {
    var fb = $("arcFeedback");
    fb.classList.remove("hidden", "is-good", "is-bad", "is-info");
    fb.classList.add(kind);
    $("arcFeedbackTitle").textContent = title;
    $("arcFeedbackBody").innerHTML = bodyHtml;
  }

  // ------------------------------------------------------------ HUD & 武器軍階解鎖
  function weaponTier() {
    if (!run) return 1;
    var lv = effLv();
    if (run.combo >= 6 && lv >= 7) return 3; // Lv.7 少尉解鎖 M6 斯巴達雷射
    if (run.combo >= 3 && lv >= 3) return 2; // Lv.3 下士解鎖雙管針刺砲
    return 1;
  }

  function updateArcHud() {
    if (!run) return;
    var lv = effLv();
    var hearts = "";
    var slots = Math.max(run.baseHp, run.hp);
    for (var i = 0; i < run.hp; i++) hearts += "❤️";
    for (var j = run.hp; j < slots; j++) hearts += "🖤";
    $("arcHudHp").textContent = hearts + (run.shield ? " 🛡️" : "");
    $("arcHudScore").textContent = String(run.score);

    var tier = weaponTier();
    var wNames = run.weapon === "rifle"
      ? { 1: "LV.1 MA5 突擊步槍", 2: "LV.2 穿甲曳光步槍", 3: "LV.3 超頻火神步槍" }
      : { 1: "LV.1 電漿蓄力砲", 2: "LV.2 雙管針刺砲", 3: "LV.3 斯巴達雷射" };
    $("arcHudWeapon").textContent = wNames[tier];
    var comboEl = $("arcHudCombo");
    comboEl.textContent = run.combo + " COMBO";
    comboEl.classList.toggle("combo-hot", run.combo >= 3);

    $("arcHudSector").textContent = "SECTOR " + run.sector;
    $("arcHudWave").textContent = run.mode === "stage"
      ? (Math.min(run.wordsDone + 1, run.stageTarget) + " / " + run.stageTarget)
      : ("擊破 " + run.kills);

    // 極簡解鎖顯示：未達 Lv.2 隱藏閃避鈕、未達 Lv.4 隱藏 EMP 鈕！
    var dodgeBtn = $("btnArcDodge");
    if (dodgeBtn) {
      var dodgeUnlocked = lv >= 2;
      dodgeBtn.classList.toggle("hidden", !dodgeUnlocked);
      if (dodgeUnlocked) {
        if (run.dodgeMax === 0) { run.dodgeMax = run.cls.dodgeMax; run.dodges = Math.max(1, run.cls.dodgeStart); }
        var canDodge = run.phase === "running" && run.dodges > 0 && !!run.enemy;
        dodgeBtn.disabled = !canDodge;
        var progTxt = run.dodges < run.dodgeMax ? " (" + run.dodgeKillProg + "/" + run.cls.dodgeReloadKills + ")" : "";
        dodgeBtn.innerHTML = "🌀 閃避 ×" + run.dodges + progTxt + ' <kbd>2</kbd>';
      }
    }

    var empBtn = $("btnArcEmp");
    if (empBtn) {
      var empUnlocked = lv >= 4;
      empBtn.classList.toggle("hidden", !empUnlocked);
      if (empUnlocked) {
        var pct = Math.min(100, Math.round((run.empCharge / run.empMax) * 100));
        $("arcEmpFill").style.width = pct + "%";
        var ready = pct >= 100 && run.phase === "running";
        empBtn.disabled = !ready;
        empBtn.classList.toggle("is-ready", ready);
        $("arcEmpText").innerHTML = (ready ? "⚡ EMP 就緒!" : ("⚡ EMP " + pct + "%")) + ' <kbd>3</kbd>';
      }
    }

    var buffs = ['<span class="arc-buff-pill">' + core().esc(run.cls.badge) + "</span>"];
    if (run.shield) {
      buffs.push('<span class="arc-buff-pill">🛡️ 蜂巢護盾</span>');
    } else if (run.cls.autoRechargeHits > 0) {
      buffs.push('<span class="arc-buff-pill buff-slow">🛡️ 護盾充能 ' + run.shieldCleanHits + "/" + run.cls.autoRechargeHits + "</span>");
    }
    if (run.cur && run.cur.deciphered) buffs.push('<span class="arc-buff-pill buff-power">🔍 VISR 破譯投影</span>');
    if (run.empFreezeTimer > 0) buffs.push('<span class="arc-buff-pill buff-slow">⚡ EMP 凍結 ' + Math.ceil(run.empFreezeTimer) + "s</span>");
    if (run.slowTimer > 0) buffs.push('<span class="arc-buff-pill buff-slow">⏱️ 時間緩速 ' + Math.ceil(run.slowTimer) + "s</span>");
    if (run.powerShots > 0) buffs.push('<span class="arc-buff-pill buff-power">⚡ 雙倍火力 x' + run.powerShots + "</span>");
    if (run.dropScoreMult > 1) buffs.push('<span class="arc-buff-pill buff-power">🔥 超頻 +' + Math.round((run.dropScoreMult - 1) * 100) + "%</span>");
    if (tier >= 3) {
      buffs.push('<span class="arc-buff-pill buff-overdrive">' + (run.weapon === "rifle" ? "🔥 超頻火神" : "🔥 斯巴達雷射") + "</span>");
    }
    $("arcBuffBar").innerHTML = buffs.join("");
  }

  // ------------------------------------------------------------ 戰鬥特效與掉寶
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

  function maybeDropLoot(ex, ey, enemyType, forceDrop) {
    var chance = forceDrop ? 1.0 : (enemyType === "boss" ? 1.0 : (enemyType === "elite" ? 0.6 : 0.34));
    if (Math.random() > chance) return;
    var kinds;
    if (run.hp < run.baseHp) kinds = ["hp", "hp", "shield", "slow", "power"];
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
        addPopup(0.18, 0.40, "❤️ +1 HP!", "#ff4d79");
      } else {
        run.score += 150;
        addPopup(0.18, 0.40, "❤️ 滿血 +150!", "#ffd300");
      }
    } else if (kind === "shield") {
      run.shield = true;
      run.shieldCleanHits = 0;
      run.hero.shieldRechargeAnim = 0.55;
      addPopup(0.18, 0.40, "🛡️ 獲得蜂巢護盾!", "#00f0ff");
    } else if (kind === "slow") {
      run.slowTimer = Math.max(run.slowTimer, 12);
      addPopup(0.18, 0.40, "⏱️ 敵人緩速 12s!", "#7ee8ff");
    } else if (kind === "power") {
      run.powerShots += 2;
      addPopup(0.18, 0.40, "⚡ 雙倍火力 x2!", "#ffd300");
    }
    updateArcHud();
  }

  // ------------------------------------------------------------ 開火與命中結算
  function fireShot() {
    if (!run || !run.cur || run.finished || run.phase === "paused" || run.phase === "drop" || run.phase === "clearing") return;
    var C = core();
    var cur = run.cur;
    var item = cur.item;

    // 撞擊時間暫停 → 反擊訂正模式
    if (run.phase === "frozen" && cur.needsCorrection) {
      var typed = $("arcInput").value.trim().toLowerCase().replace(/\s+/g, " ");
      if (!typed) { focusArcInput(); return; }
      if (typed === item.word.toLowerCase()) {
        cur.needsCorrection = false;
        cur.chipDamage = 0;
        renderArcCorrectionTiles(true);
        $("arcInput").readOnly = true;
        var ex = run.enemy ? run.enemy.x : 0.4;
        if (run.weapon === "rifle") {
          // 修正：持 MA5 突擊步槍訂正反擊時維持步槍實彈三連發＋槍口火光＋拋殼（不再變回電漿雷射！）
          run.hero.muzzleFlash = 0.14;
          run.hero.recoil = 0.14;
          [-0.03, 0, 0.03].forEach(function (dy) {
            run.bullets.push({
              x1: 0.23, y1: 0.57, x2: ex, y2: 0.56 + dy,
              hit: true, ricochet: false, color: "#39ff14", life: 0.18, maxLife: 0.18
            });
            run.casings.push({
              x: 0.19, y: 0.55, vx: -0.09 - Math.random() * 0.08, vy: -0.24 - Math.random() * 0.08,
              rot: Math.random() * 3, vrot: 15, life: 0.52, maxLife: 0.52
            });
          });
          AU.playRifleBurst(2);
        } else {
          AU.playLaser(2);
          run.beams.push({ x1: 0.21, y1: 0.58, x2: ex, y2: 0.56, tier: 2, life: 0.25, maxLife: 0.25, color: "#39ff14" });
        }
        AU.playExplosion(false);
        spawnExplosion(ex, 0.56, "#39ff14", 24, false);
        addPopup(ex, 0.38, "⚡ 反擊擊破！", "#39ff14");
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
        cur.prevTyped = "";
      }
      return;
    }

    if (run.phase !== "running") return;

    var res = C.evaluateSubmission($("arcInput").value, item, cur.reveal);
    if (res.status === "empty") { focusArcInput(); return; }

    if (res.status === "synonym_retry") {
      AU.playSynonymRetry();
      showArcFeedback("is-info", "💡 同義字！請換本題拼法",
        "<b>" + C.esc(res.input) + "</b> 是同義字，本題提示：<span class='diff-line'>" + C.esc(C.patternText(item, cur.reveal)) + "</span>");
      var inpSyn = $("arcInput"); inpSyn.focus(); inpSyn.select();
      return;
    }

    var ok = res.status === "correct" || res.status === "synonym_correct";
    if (!ok) {
      AU.playMisfire();
      run.misses++;
      if (run.enemy) {
        run.enemy.x = Math.max(0.20, run.enemy.x - 0.08);
      }
      var inpBad = $("arcInput");
      inpBad.classList.add("is-misfire");
      setTimeout(function () { inpBad.classList.remove("is-misfire"); }, 280);
      $("arcQCard").classList.remove("shake"); void $("arcQCard").offsetWidth; $("arcQCard").classList.add("shake");
      addPopup(0.25, 0.46, "卡彈! MISFIRE", "#ff4d4d");
      showArcFeedback("is-bad", "💥 卡彈！敵人加速逼近中", "剛才拼的是 <b>" + C.esc(res.input) + "</b>，快修正再按 Enter 開火！");
      inpBad.focus(); inpBad.select();
      cur.prevTyped = "";
      return;
    }

    var usedDecipher = !!cur.deciphered;
    var lv = effLv();
    run.hits++;
    run.wordsDone++;

    var sc = CFG.SCORING;
    var diffMult = sc.diffMultiplier[run.difficulty] || 1;
    var isRifle = run.weapon === "rifle";
    var wpnScoreMult = isRifle ? 0.9 : 1.0;
    var clsMult = (run.cls.scoreMult || 1.0) * (run.dropScoreMult || 1.0) * wpnScoreMult;
    var tier, dmg, pts, beamColor;
    var coreBroken = false;
    var wasCloseCall = run.enemy && run.enemy.x <= 0.31;

    if (usedDecipher) {
      run.combo = 0;
      run.multiChain = 0;
      run.shieldCleanHits = 0;
      C.recordStat(item, false);
      run.wrongItems.push(item);
      tier = 1;
      dmg = 1;
      pts = Math.max(15, Math.round(sc.base * diffMult * clsMult * 0.25));
      beamColor = "#7ee8ff";
    } else {
      if (!cur.hints) {
        run.combo++;
        if (run.combo > run.maxCombo) run.maxCombo = run.combo;
      }
      C.recordStat(item, true);
      tier = weaponTier();
      var hasPower = run.powerShots > 0;
      if (hasPower) run.powerShots--;
      // 突擊步槍威力較小：對 BOSS 單題基礎固定扣 1 大格血（蓄力斯巴達雷射 LV.3 則可扣 2 格血）
      dmg = 1 + (!isRifle && tier >= 3 ? 1 : 0) + (hasPower ? 1 : 0);
      if (lv >= 4) run.empCharge = Math.min(run.empMax, run.empCharge + 1);

      var nowTs = Date.now();
      if (nowTs - run.lastCleanHitAt <= 6500) run.multiChain++; else run.multiChain = 1;
      run.lastCleanHitAt = nowTs;

      if (run.enemy && run.enemy.type === "boss" && run.enemy.coreCharge > 0) {
        coreBroken = true;
        run.enemy.coreCharge = 0;
        run.enemy.coreCooldown = 6.2;
        dmg += (!isRifle && lv >= 7 ? 2 : 1);
        maybeDropLoot(run.enemy.x, 0.48, "elite", true);
        awardMedal("core", "💥 核心斷招 CORE BREAKER!");
      } else if (wasCloseCall) {
        awardMedal("close", "🎯 極限反殺 CLOSE CALL!");
      } else if (run.multiChain === 2) {
        awardMedal("double", "⚡ 雙連殺 DOUBLE KILL!");
      } else if (run.multiChain === 3) {
        awardMedal("triple", "🔥 三連殺 TRIPLE KILL!");
      } else if (run.multiChain >= 4) {
        awardMedal("overkill", "💀 暴走連殺 OVERKILL!");
      }

      if (run.cls.autoRechargeHits > 0 && !run.shield) {
        run.shieldCleanHits++;
        if (run.shieldCleanHits >= run.cls.autoRechargeHits) {
          run.shield = true;
          run.shieldCleanHits = 0;
          run.hero.shieldRechargeAnim = 0.7;
          AU.playShieldRecharge();
          run.shockwaves.push({ x: 0.16, y: 0.58, r: 0.01, maxR: 0.22, life: 0.45, maxLife: 0.45, color: "#00f0ff" });
          addPopup(0.18, 0.30, "🛡️ 護盾自動回充！", "#00f0ff");
        }
      }

      var tierMult = isRifle
        ? (tier >= 3 ? 1.5 : (tier === 2 ? 1.25 : 1.0))
        : (tier >= 3 ? 1.8 : (tier === 2 ? 1.35 : 1.0));
      var pwrMult = hasPower ? 1.5 : 1.0;
      var hintMult = cur.hints ? Math.max(0.3, 1 - 0.25 * cur.hints) : 1.0;
      pts = Math.round((sc.base + Math.min(200, run.combo * 20)) * diffMult * clsMult * tierMult * pwrMult * hintMult) + (coreBroken ? 150 : 0);
      beamColor = isRifle
        ? (tier >= 3 ? "#fb923c" : (tier === 2 ? "#38bdf8" : "#fde047"))
        : (tier >= 3 ? "#ff3b2e" : (tier === 2 ? "#d946ef" : "#00f0ff"));
    }

    run.score += pts;
    cur.chipDamage = 0;

    var ex2 = run.enemy ? run.enemy.x : 0.7;
    var ey2 = run.enemy && run.enemy.type === "boss" ? 0.50 : 0.58;
    if (isRifle) {
      // MA5 三連發收頭點射彈幕（包含全字破譯開火也維持突擊步槍手感，絕不變回電漿砲！）
      run.hero.muzzleFlash = 0.14;
      run.hero.recoil = 0.14;
      [-0.03, 0, 0.03].forEach(function (dy) {
        run.bullets.push({
          x1: 0.23, y1: 0.57, x2: ex2, y2: ey2 + dy,
          hit: true, ricochet: false, color: beamColor, life: 0.18, maxLife: 0.18
        });
        run.casings.push({
          x: 0.19, y: 0.55, vx: -0.09 - Math.random() * 0.08, vy: -0.24 - Math.random() * 0.08,
          rot: Math.random() * 3, vrot: 15, life: 0.52, maxLife: 0.52
        });
      });
      AU.playRifleBurst(usedDecipher ? 1 : tier);
    } else {
      run.beams.push({ x1: 0.22, y1: tier >= 3 ? 0.52 : 0.58, x2: ex2, y2: ey2, tier: tier, life: 0.26, maxLife: 0.26, color: beamColor });
      run.hero.recoil = tier >= 3 ? 0.24 : 0.15;
      AU.playLaser(tier);
    }
    if (!usedDecipher && (run.combo === 3 || run.combo === 6)) AU.playCombo(run.combo);
    if (C.prefs.autoSpeak) AU.speak(item.word);

    run.enemy.hp -= dmg;
    run.enemy.hitFlash = 0.25;

    if (run.enemy.hp <= 0) {
      var isBoss = run.enemy.type === "boss";
      run.kills++;

      if (lv >= 2 && run.dodges < run.dodgeMax) {
        run.dodgeKillProg++;
        if (run.dodgeKillProg >= run.cls.dodgeReloadKills) {
          run.dodgeKillProg = 0;
          run.dodges++;
          addPopup(0.18, 0.34, "🌀 閃避充能 +1!", "#d8b4fe");
        }
      } else {
        run.dodgeKillProg = 0;
      }

      AU.playExplosion(isBoss);
      spawnExplosion(ex2, ey2, isBoss ? "#ffd300" : beamColor, isBoss ? 52 : 28, isBoss);
      run.shake = isBoss ? 0.48 : 0.22;
      run.hero.dashTimer = isBoss ? 0.85 : 0.5;
      if (!usedDecipher) maybeDropLoot(ex2, ey2, run.enemy.type, false);

      if (isBoss) {
        run.bossKills++;
        var bossBonus = Math.round(500 * clsMult);
        run.score += bossBonus;
        if (run.hp < run.maxHp) run.hp++;
        if (C.addXp) C.addXp(25, false);
        awardMedal("boss", "👑 聖甲蟲獵手 SCARAB SLAYER!");
        addPopup(ex2, 0.32, "💥 聖甲蟲擊墜! +" + bossBonus + " ❤️", "#ffd300");
        run.sector++;
        run.waveInSector = 0;
      } else {
        var popTxt = usedDecipher ? ("🔍 破譯保命 +" + pts) : ((dmg >= 2 ? "SPARTAN LASER! " : "") + "+" + pts);
        addPopup(ex2, 0.42, popTxt, usedDecipher ? "#7ee8ff" : (tier >= 3 ? "#ffd300" : "#39ff14"));
        run.waveInSector++;
      }

      if (usedDecipher) {
        showArcFeedback("is-info", "🔍 破譯副武器擊破！ +" + pts,
          "已將 <b>" + C.esc(item.word) + "</b>（" + C.esc(item.pos) + " " + C.esc(item.meaning) + "）加入錯題本方便課後複習！");
      } else if (res.status === "synonym_correct") {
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
      AU.playExplosion(false);
      spawnExplosion(ex2, ey2, coreBroken ? "#39ff14" : "#ffd300", coreBroken ? 30 : 18, coreBroken);
      run.shake = coreBroken ? 0.32 : 0.18;
      run.enemy.x = Math.min(0.86, run.enemy.x + (coreBroken ? 0.30 : 0.22));
      addPopup(ex2, 0.38, (coreBroken ? "💥 核心斷招 -" + dmg + "! +" : (usedDecipher ? "破譯射擊 -1! +" : (dmg >= 2 ? "雷射重擊 -" + dmg + "! +" : "命中 -" + dmg + "! +"))) + pts, coreBroken ? "#39ff14" : "#ffd300");
      if (run.mode === "stage" && run.wordsDone >= run.stageTarget) {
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

  function proceedAfterEnemyCleared(wasBoss) {
    if (run.mode === "stage" && (wasBoss || run.wordsDone >= run.stageTarget)) {
      finishArcade(true);
      return;
    }
    spawnNextEnemy();
  }

  function afterEnemyCleared(wasBoss) {
    if (run && run.enemy && run.enemy.type === "boss" && run.enemy.hp > 0) {
      run.enemy.x = 0.84;
      loadArcQuestion(true);
      return;
    }
    if (run.mode === "stage" && (wasBoss || run.wordsDone >= run.stageTarget)) {
      finishArcade(true);
      return;
    }
    if (shouldTriggerSupplyDrop(wasBoss)) {
      openSupplyDrop(wasBoss);
      return;
    }
    proceedAfterEnemyCleared(wasBoss);
  }

  // ------------------------------------------------------------ 技能 1：雷達→全字破譯 ／ 技能 2：極限滑鏟閃避
  function activateDecipher() {
    if (!run || !run.cur || run.phase !== "running" || run.cur.deciphered || run.cur.needsCorrection) return;
    var C = core();
    var cur = run.cur;
    cur.deciphered = true;
    run.hero.scanTimer = 1.1;
    AU.playDecipher();

    if (run.enemy) {
      run.enemy.x = Math.min(0.90, run.enemy.x + 0.16);
    }
    run.shockwaves.push({ x: 0.18, y: 0.52, r: 0.02, maxR: 0.45, life: 0.42, maxLife: 0.42, color: "#00f0ff" });
    addPopup(0.30, 0.36, "🔍 VISR 全字破譯！快照打保命", "#7ee8ff");

    var inp = $("arcInput");
    inp.value = "";
    cur.prevTyped = "";
    inp.placeholder = "照著上方淡青色字母快打「" + cur.item.word + "」按 Enter 保命！";
    syncHintButton();
    renderArcTiles();
    updateArcHud();
    showArcFeedback("is-info", "🔍 VISR 破譯投影已啟動（斷連擊・25% 保底分・收進錯題本）",
      '<div>趁敵人撞上前照打 <b class="corr-inline-word">' + C.esc(cur.item.word) + "</b>（" + C.esc(cur.item.pos) + " " + C.esc(cur.item.meaning) + "）開火保命！</div>");
    focusArcInput();
  }

  function useArcHint() {
    if (!run || !run.cur || run.phase !== "running" || run.cur.needsCorrection || run.cur.deciphered) return;
    var cur = run.cur, t = cur.item.word;
    var cands = [];
    for (var i = 0; i < t.length; i++) if (/[A-Za-z]/.test(t[i]) && !cur.reveal.has(i)) cands.push(i);

    if (cur.hints === 0 && cands.length > 1) {
      cur.reveal.add(cands[Math.floor(Math.random() * cands.length)]);
      cur.hints++;
      AU.playHint();
      syncHintButton();
      renderArcTiles();
      addPopup(0.24, 0.44, "💡 雷達揭開 1 字（再按 [1] 全字破譯）", "#ffd300");
      focusArcInput();
      return;
    }
    activateDecipher();
  }

  function useArcDodge() {
    if (!run || !run.cur || !run.enemy || run.phase !== "running") return;
    var C = core();
    if (effLv() < 2) { C.toast("🔒 升至 Lv.2（二等兵）即可解鎖「極限滑鏟閃避」！", true); return; }
    if (run.dodges <= 0) { C.toast("滑鏟能量耗盡！擊破敵人可自動回充", true); return; }
    var cur = run.cur;
    var item = cur.item;
    var isBoss = run.enemy.type === "boss";

    run.dodges--;
    run.dodgesUsed++;
    run.combo = 0;
    run.multiChain = 0;
    run.shieldCleanHits = 0;
    run.hero.slideTimer = 0.62;
    run.hero.dashTimer = 0.62;
    AU.playDodge(run.cls.hasSword);
    C.recordStat(item, false);
    run.wrongItems.push(item);

    spawnExplosion(0.18, 0.72, run.cls.hasSword ? "#ff2e97" : "#00f0ff", 18, false);

    if (isBoss) {
      var dodgedCannon = run.enemy.coreCharge > 0;
      run.enemy.coreCharge = 0;
      run.enemy.coreCooldown = 6.0;
      run.enemy.x = 0.86;
      addPopup(0.28, 0.36, (dodgedCannon ? "🌀 閃過 BOSS 主砲！" : (run.cls.hasSword ? "🗡️ 光刃閃避！" : "🌀 噴射閃避！")) + " 換新單字", "#d8b4fe");
      loadArcQuestion(true);
      showArcFeedback("is-info", "🌀 極限閃避 BOSS！（已拉開距離並切換新單字）",
        '<div>剛才閃過的單字：<b class="corr-inline-word">' + C.esc(item.word) + "</b>（" + C.esc(item.pos) + " " + C.esc(item.meaning) + "，已收入錯題本）</div>");
    } else {
      addPopup(0.26, 0.36, run.cls.hasSword ? "🗡️ 光刃幻影閃避！" : "🌀 極限滑鏟閃避！", "#00f0ff");
      run.waveInSector++;
      if (run.mode === "stage") {
        var maxVanguard = Math.max(0, run.stageTarget - 3);
        if (run.wordsDone < maxVanguard) run.wordsDone++;
      }
      run.phase = "clearing";
      run.enemy = null;
      updateArcHud();
      var missedWord = item;
      setTimeout(function () {
        if (!run || run.finished) return;
        run.phase = "running";
        spawnNextEnemy();
        showArcFeedback("is-info", "🌀 滑鏟閃過敵人！（未扣血・已收入錯題本）",
          '<div>剛才閃過的單字：<b class="corr-inline-word">' + C.esc(missedWord.word) + "</b>（" + C.esc(missedWord.pos) + " " + C.esc(missedWord.meaning) + "）</div>");
      }, 300);
    }
  }

  // ------------------------------------------------------------ BOSS 主砲發射 & 撞擊處理
  function fireBossCoreMortar() {
    if (!run || !run.enemy || run.phase !== "running") return;
    run.enemy.coreCharge = 0;
    run.enemy.coreCooldown = 6.8;
    run.beams.push({ x1: run.enemy.x - 0.04, y1: 0.42, x2: 0.16, y2: 0.58, tier: 3, life: 0.32, maxLife: 0.32, color: "#39ff14" });

    if (run.shield) {
      run.shield = false;
      run.shieldCleanHits = 0;
      run.hero.shieldBreakFlash = 0.65;
      AU.playShieldBreak();
      spawnExplosion(0.18, 0.56, "#00f0ff", 20, false);
      addPopup(0.24, 0.34, "🛡️ 護盾擋下 BOSS 電漿砲！", "#00f0ff");
      updateArcHud();
      return;
    }

    run.hp--;
    run.combo = 0;
    run.multiChain = 0;
    run.hero.hurtTimer = 0.55;
    run.shake = 0.38;
    run.redFlash = 0.42;
    AU.playDamage();
    addPopup(0.22, 0.34, "💥 遭 BOSS 電漿砲擊中 -1 HP!", "#ff4d4d");
    updateArcHud();
    if (run.hp <= 0) {
      spawnExplosion(0.16, 0.6, "#ff4d4d", 40, true);
      run.phase = "over";
      setTimeout(function () { if (run && !run.finished) finishArcade(false); }, 450);
    }
  }

  function handleCollision() {
    if (!run || !run.enemy || run.phase !== "running") return;
    var C = core();
    var cur = run.cur;
    var item = cur.item;

    if (run.shield) {
      run.shield = false;
      run.shieldCleanHits = 0;
      run.hero.shieldBreakFlash = 0.65;
      AU.playShieldBreak();
      spawnExplosion(0.18, 0.56, "#00f0ff", 22, false);
      run.shockwaves.push({ x: 0.18, y: 0.58, r: 0.02, maxR: 0.30, life: 0.45, maxLife: 0.45, color: "#00f0ff" });
      run.enemy.x = 0.70;
      run.shake = 0.24;
      addPopup(0.26, 0.36, "🛡️ 護盾破碎擋下攻擊！", "#00f0ff");
      updateArcHud();
      return;
    }

    run.hp--;
    run.combo = 0;
    run.multiChain = 0;
    run.shieldCleanHits = 0;
    run.misses++;
    if (run.enemy.type !== "boss") run.wordsDone++;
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

    run.phase = "frozen";
    var rawTyped = $("arcInput").value;
    if (C.prefs.autoSpeak) AU.speak(item.word);

    if (C.prefs.requireCorrection !== false) {
      cur.needsCorrection = true;
      cur.deciphered = false;
      cur.wrongAttempt = rawTyped.trim().toLowerCase().replace(/\s+/g, " ");
      cur.timedOut = true;
      cur.wrongCount = renderArcWrongTopTiles(cur.wrongAttempt, item.word, true);
      renderArcCorrectionTiles(false);

      var inp = $("arcInput");
      inp.value = "";
      cur.prevTyped = "";
      inp.readOnly = false;
      inp.placeholder = "時間暫停！照著下排打「" + item.word + "」發射反擊" + (run.weapon === "rifle" ? "連射" : "砲");
      $("btnArcFire").innerHTML = '⚡ 反擊 <kbd>Enter</kbd>';
      syncHintButton();
      updateArcHud();
      showArcFeedback("is-bad", "⏸ 遭受撞擊！時間暫停 — 反擊訂正",
        '<div>請重打正確拼字 <b class="corr-inline-word">' + C.esc(item.word) + "</b>（" + C.esc(item.pos) + " " + C.esc(item.meaning) + "）發射反擊砲！</div>" + C.relatedSynonymsHtml(item));
      focusArcInput();
    } else {
      cur.wrongAttempt = rawTyped.trim().toLowerCase().replace(/\s+/g, " ");
      renderArcWrongTopTiles(cur.wrongAttempt, item.word, true);
      renderArcCorrectionTiles(true);
      $("arcInput").readOnly = true;
      syncHintButton();
      updateArcHud();
      showArcFeedback("is-bad", "💔 遭受撞擊 — 正確拼字",
        '<div><b class="corr-inline-word">' + C.esc(item.word) + "</b>（" + C.esc(item.pos) + " " + C.esc(item.meaning) + "）</div>" + C.relatedSynonymsHtml(item));
      var enemyRef = run.enemy;
      run.autoResumeTimer = setTimeout(function () {
        if (!run || run.finished || run.enemy !== enemyRef) return;
        if (run.enemy && run.enemy.type === "boss") {
          run.enemy.x = 0.84;
          run.phase = "running";
          loadArcQuestion(true);
        } else {
          run.enemy = null;
          run.phase = "running";
          afterEnemyCleared(false);
        }
      }, 1500);
    }
  }

  // ------------------------------------------------------------ 技能 3：EMP 大招 & 暫停
  function triggerEmp() {
    if (!run || run.phase !== "running") return;
    var C = core();
    if (effLv() < 4) { C.toast("🔒 升至 Lv.4（中士）即可解鎖「⚡ EMP 脈衝」！", true); return; }
    if (run.empCharge < run.empMax) {
      C.toast("EMP 充能中（" + run.empCharge + "/" + run.empMax + " 命中）", true);
      return;
    }
    run.empCharge = 0;
    run.empFreezeTimer = 6.0;
    if (run.enemy && run.enemy.coreCharge > 0) {
      run.enemy.coreCharge = 0;
      run.enemy.coreCooldown = 6.5;
    }
    AU.playEmp();
    run.shockwaves.push({ x: 0.16, y: 0.58, r: 0.02, maxR: 0.95, life: 0.65, maxLife: 0.65, color: "#00f0ff" });
    addPopup(0.5, 0.30, "⚡ EMP 脈衝！凍結 6s + 2 提示", "#00f0ff");

    if (run.cur && !run.cur.needsCorrection && !run.cur.deciphered) {
      var t = run.cur.item.word, cands = [];
      for (var i = 0; i < t.length; i++) if (/[A-Za-z]/.test(t[i]) && !run.cur.reveal.has(i)) cands.push(i);
      C.shuffle(cands).slice(0, 2).forEach(function (idx) { run.cur.reveal.add(idx); });
      syncHintButton();
      renderArcTiles();
    }
    updateArcHud();
    focusArcInput();
  }

  function togglePause(forcePause) {
    if (!run || run.finished || run.phase === "over" || run.phase === "drop") return;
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
    $("arcDropMask").classList.add("hidden");
    stopLoop();

    var C = core();
    var total = run.hits + run.misses;
    var acc = total ? Math.round((run.hits / total) * 100) : 0;
    var stars = victory ? (run.hp >= run.baseHp ? 3 : 2) : (run.kills >= 5 ? 2 : (run.kills >= 1 ? 1 : 0));
    run.accuracy = acc;
    run.elapsed = Date.now() - run.startedAt;

    var newBest = C.updateBestScore(run.score);
    AU.playRoundClear(stars);

    $("arcResultTitle").textContent = victory
      ? (newBest ? "🎉 MISSION CLEAR + NEW BEST!" : "🎯 MISSION CLEAR!")
      : (newBest ? "🔥 NEW HIGH SCORE!" : "💥 SPARTAN DOWN");
    $("arcResultStars").innerHTML = [1, 2, 3].map(function (n) {
      return '<span class="' + (n <= stars ? "star-on" : "star-off") + '">★</span>';
    }).join("");
    $("arcResultScore").textContent = String(run.score);
    $("arcResultKills").textContent = run.kills + " / " + run.bossKills;
    $("arcResultAcc").textContent = acc + "%";
    $("arcResultCombo").textContent = String(run.maxCombo);

    var medalKeys = Object.keys(run.medals || {});
    var medalBox = $("arcResultMedals");
    medalBox.classList.toggle("hidden", medalKeys.length === 0);
    medalBox.innerHTML = medalKeys.map(function (m) {
      return '<span class="medal-chip">' + C.esc(m) + " ×" + run.medals[m] + "</span>";
    }).join("");

    lastArcWrongs = [];
    if (run.wrongItems.length) {
      var seen = {};
      run.wrongItems.forEach(function (w) { if (!seen[w.id]) { seen[w.id] = 1; lastArcWrongs.push(w); } });
      $("arcResultWrongList").innerHTML = "<div>本次破譯／閃避／受擊單字（已自動加入錯題本）：</div>" +
        lastArcWrongs.map(function (w) { return '<span class="wrong-item">' + C.esc(w.word) + " ・ " + C.esc(w.meaning) + "</span>"; }).join("");
    } else {
      $("arcResultWrongList").innerHTML = "<div>🔥 斯巴達傳奇！零破譯零失誤完美通關！</div>";
    }

    var retryBtn = $("btnArcRetryWrong");
    retryBtn.classList.toggle("hidden", lastArcWrongs.length === 0);
    retryBtn.textContent = "🔥 本局錯字雪恥重戰（" + lastArcWrongs.length + " 字）";

    var canSubmit = run.score > 0 && run.hits >= 1 && !run.isRevenge;
    $("arcSubmitScoreBox").classList.toggle("hidden", !canSubmit);
    var prevBox = $("arcRankPreview");
    if (prevBox) prevBox.classList.add("hidden");
    var noteEl = $("arcSubmitScoreNote");
    noteEl.classList.toggle("hidden", canSubmit);
    if (canSubmit && C.estimateRank) {
      var finishedRun = run;
      C.estimateRank(run.score, true).then(function (rk) {
        if (!prevBox || run !== finishedRun || finishedRun.submitted) return;
        if (rk.rank === 1) {
          prevBox.textContent = "👑 上傳即登頂「街機射擊榜」第 1 名！";
          prevBox.classList.remove("hidden");
        } else if (rk.rank <= 10) {
          prevBox.textContent = "🔥 上傳即衝上「街機射擊榜」第 " + rk.rank + " 名！";
          prevBox.classList.remove("hidden");
        }
      });
    } else if (!canSubmit) {
      noteEl.textContent = run.isRevenge
        ? "💡 雪恥特訓局專注消滅錯字（不計入正式榜單），按「再戰一局」即可挑戰正式榜單！"
        : "💡 至少擊中 1 題得分後即可上傳排行榜。";
    }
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

    var rk = C.getRankInfo ? C.getRankInfo().current : { level: 1 };
    var clsShort = run.cls.id === "titan" ? "🛡️泰坦" : (run.cls.id === "phantom" ? "🗡️暗影" : "🟢突擊");
    var wpnShort = run.weapon === "rifle" ? "🔫MA5" : "⚡蓄力砲";
    LB.submitEntry({
      playerName: chk.name,
      rankTag: C.getRankTag ? C.getRankTag() : "",
      rankLevel: rk.level,
      arcadeMode: run.mode,
      heroClass: run.cls.id,
      weapon: run.weapon,
      loadoutTag: clsShort + "・" + wpnShort,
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
      if (C.setBoardTab) C.setBoardTab("arcade");
      if ($("boardArcadeMode")) $("boardArcadeMode").value = "ALL";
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
    if (run.phase === "paused" || run.phase === "drop") return;

    var h = run.hero;
    var dashBoost = h.dashTimer > 0 ? 2.8 : (weaponTier() >= 3 ? 1.55 : 1.0);
    var scrollMult = run.phase === "frozen" ? 0.08 : dashBoost;
    run.scenery.scroll = (run.scenery.scroll + dt * 0.11 * scrollMult) % 1;
    run.scenery.gridScroll = (run.scenery.gridScroll + dt * 1.45 * scrollMult) % 1;

    if (h.dashTimer > 0) h.dashTimer = Math.max(0, h.dashTimer - dt);
    if (h.slideTimer > 0) h.slideTimer = Math.max(0, h.slideTimer - dt);
    if (h.hurtTimer > 0) h.hurtTimer = Math.max(0, h.hurtTimer - dt);
    if (h.recoil > 0) h.recoil = Math.max(0, h.recoil - dt);
    if (h.muzzleFlash > 0) h.muzzleFlash = Math.max(0, h.muzzleFlash - dt);
    if (h.scanTimer > 0) h.scanTimer = Math.max(0, h.scanTimer - dt);
    if (h.shieldBreakFlash > 0) h.shieldBreakFlash = Math.max(0, h.shieldBreakFlash - dt);
    if (h.shieldRechargeAnim > 0) h.shieldRechargeAnim = Math.max(0, h.shieldRechargeAnim - dt);

    if (run.phase !== "frozen") {
      h.runPhase += dt * (10.5 * scrollMult);
      var stepSign = Math.sin(h.runPhase) >= 0 ? 1 : -1;
      if (stepSign !== h.lastStepSign && h.slideTimer <= 0) {
        h.lastStepSign = stepSign;
        run.particles.push({
          x: h.x - 0.01, y: 0.74, vx: -0.14 - Math.random() * 0.1, vy: -0.06 - Math.random() * 0.08,
          life: 0.22, maxLife: 0.22, size: 2, color: "#00f0ff"
        });
      }
    }
    if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 1.6);
    if (run.redFlash > 0) run.redFlash = Math.max(0, run.redFlash - dt * 1.6);

    if (run.bossBannerTimer > 0) {
      run.bossBannerTimer -= dt;
      if (run.bossBannerTimer <= 0) $("arcBanner").classList.add("hidden");
    }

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

    // 敵人推進 ＋ BOSS 核心蓄力斷招機制
    if (run.enemy && run.phase === "running") {
      run.enemy.bob += dt * 4.5;
      if (run.enemy.hitFlash > 0) run.enemy.hitFlash = Math.max(0, run.enemy.hitFlash - dt);
      if (run.enemy.type === "boss" && run.enemy.hp <= run.enemy.maxHp * 0.55) {
        run.enemy.smokeTimer -= dt;
        if (run.enemy.smokeTimer <= 0) {
          run.enemy.smokeTimer = 0.14;
          run.particles.push({
            x: run.enemy.x + (Math.random() - 0.5) * 0.06, y: 0.42,
            vx: 0.04 + Math.random() * 0.06, vy: -0.18 - Math.random() * 0.1,
            life: 0.45, maxLife: 0.45, size: 3.2, color: Math.random() < 0.4 ? "#ffd300" : "#ff5c39"
          });
        }
      }
      if (run.empFreezeTimer <= 0) {
        var slowFactor = run.slowTimer > 0 ? 0.45 : 1.0;
        // BOSS 核心蓄力倒數
        if (run.enemy.type === "boss") {
          if (run.enemy.coreCharge > 0) {
            run.enemy.coreCharge -= dt * slowFactor;
            if (run.enemy.coreCharge <= 0) {
              fireBossCoreMortar();
              if (!run || run.phase !== "running" || !run.enemy) return;
            }
          } else if (run.enemy.coreCooldown < 900) {
            run.enemy.coreCooldown -= dt * slowFactor;
            if (run.enemy.coreCooldown <= 0 && run.enemy.x > 0.36) {
              run.enemy.coreCharge = run.enemy.coreMax;
              AU.playCoreWarn();
              addPopup(run.enemy.x - 0.04, 0.26, "⚠️ 核心蓄力！快命中斷招！", "#39ff14");
            }
          }
        }
        var dx = (0.76 / run.enemy.duration) * slowFactor * dt;
        run.enemy.x -= dx;
        if (run.enemy.x <= 0.18) {
          run.enemy.x = 0.18;
          handleCollision();
        }
      }
    }

    for (var li = run.loots.length - 1; li >= 0; li--) {
      var l = run.loots[li];
      l.t += dt * 1.55;
      if (l.t >= 1) {
        applyLoot(l.kind);
        run.loots.splice(li, 1);
      } else {
        var ease = l.t * l.t;
        l.x = l.sx + (0.16 - l.sx) * ease;
        l.y = l.sy + (0.58 - l.sy) * ease - Math.sin(l.t * Math.PI) * 0.22;
      }
    }

    for (var bi = run.beams.length - 1; bi >= 0; bi--) {
      run.beams[bi].life -= dt;
      if (run.beams[bi].life <= 0) run.beams.splice(bi, 1);
    }
    for (var bli = run.bullets.length - 1; bli >= 0; bli--) {
      run.bullets[bli].life -= dt;
      if (run.bullets[bli].life <= 0) run.bullets.splice(bli, 1);
    }
    for (var ci = run.casings.length - 1; ci >= 0; ci--) {
      var cs = run.casings[ci];
      cs.life -= dt;
      cs.x += cs.vx * dt;
      cs.y += cs.vy * dt;
      cs.vy += 0.95 * dt;
      cs.rot += cs.vrot * dt;
      if (cs.y > 0.76) { cs.y = 0.76; cs.vy *= -0.35; cs.vx *= 0.6; }
      if (cs.life <= 0) run.casings.splice(ci, 1);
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

  // ------------------------------------------------------------ Halo 星環與高精細場景繪製
  function drawHaloRing(ctx, W, H, horizonY, sec, dpr) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W * 0.56, horizonY);
    ctx.quadraticCurveTo(W * 0.72, H * 0.34, W * 0.90, -H * 0.06);
    ctx.lineTo(W * 0.945, -H * 0.06);
    ctx.quadraticCurveTo(W * 0.79, H * 0.38, W * 0.65, horizonY);
    ctx.closePath();

    var rg = ctx.createLinearGradient(W * 0.60, horizonY, W * 0.92, 0);
    rg.addColorStop(0, "rgba(0, 240, 255, 0.04)");
    rg.addColorStop(0.45, "rgba(92, 230, 255, 0.26)");
    rg.addColorStop(1, "rgba(255, 255, 255, 0.38)");
    ctx.fillStyle = rg;
    ctx.fill();

    ctx.strokeStyle = sec.ring || "#5ce6ff";
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6 * dpr;
    ctx.beginPath();
    ctx.moveTo(W * 0.56, horizonY);
    ctx.quadraticCurveTo(W * 0.72, H * 0.34, W * 0.90, -H * 0.06);
    ctx.stroke();

    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(W * 0.65, horizonY);
    ctx.quadraticCurveTo(W * 0.79, H * 0.38, W * 0.945, -H * 0.06);
    ctx.stroke();
    ctx.restore();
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
    var horizonY = H * 0.76;

    ctx.save();
    if (run.shake > 0) {
      var mag = run.shake * 10 * dpr;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, sec.skyTop);
    grad.addColorStop(0.74, sec.skyBot);
    grad.addColorStop(1, "#050612");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    run.scenery.stars.forEach(function (st) {
      var sx = ((st.x - run.scenery.scroll * 0.22 + 1) % 1) * W;
      var sy = st.y * H;
      ctx.globalAlpha = 0.38 + 0.52 * Math.sin(st.tw + run.hero.runPhase * 0.22);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx, sy, st.r * dpr, st.r * dpr);
    });
    ctx.globalAlpha = 1;

    drawHaloRing(ctx, W, H, horizonY, sec, dpr);

    run.scenery.towers.forEach(function (tw) {
      var tx = ((tw.x - run.scenery.scroll + 1.2) % 1.15 - 0.08) * W;
      var bw = tw.w * W, bh = tw.h * H;
      ctx.fillStyle = sec.tower;
      ctx.fillRect(tx, horizonY - bh, bw, bh);
      ctx.strokeStyle = sec.grid;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(tx, horizonY - bh, bw, bh);
      ctx.fillStyle = tw.winSeed % 2 ? sec.grid : sec.accent;
      ctx.globalAlpha = 0.32;
      for (var wy = horizonY - bh + 6 * dpr; wy < horizonY - 8 * dpr; wy += 10 * dpr) {
        if (((tw.winSeed + Math.floor(wy)) % 3) !== 0) {
          ctx.fillRect(tx + 4 * dpr, wy, bw - 8 * dpr, 3 * dpr);
        }
      }
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#06081a";
    ctx.fillRect(0, horizonY, W, H - horizonY);
    ctx.strokeStyle = sec.grid;
    ctx.lineWidth = Math.max(1, 1.3 * dpr);
    ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(0, horizonY); ctx.lineTo(W, horizonY); ctx.stroke();
    for (var gy = 1; gy <= 4; gy++) {
      var py = horizonY + Math.pow(gy / 4, 1.6) * (H - horizonY);
      ctx.globalAlpha = 0.24 + gy * 0.1;
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
    }
    ctx.globalAlpha = 0.32;
    for (var gx = -2; gx <= 14; gx++) {
      var topX = ((gx - run.scenery.gridScroll) / 12) * W;
      var botX = W * 0.5 + (topX - W * 0.5) * 1.9;
      ctx.beginPath(); ctx.moveTo(topX, horizonY); ctx.lineTo(botX, H); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (run.empFreezeTimer > 0 || run.slowTimer > 0) {
      ctx.fillStyle = run.empFreezeTimer > 0 ? "rgba(0, 240, 255, 0.12)" : "rgba(126, 232, 255, 0.08)";
      ctx.fillRect(0, 0, W, H);
    }

    drawHero(ctx, W, H, horizonY, dpr);
    if (run.enemy) drawEnemy(ctx, W, H, horizonY, dpr);

    run.beams.forEach(function (b) {
      var a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = "round";
      var thick = (b.tier >= 3 ? 16 : (b.tier === 2 ? 9 : 5.5)) * dpr;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 20 * dpr;
      if (b.tier === 2) {
        ctx.strokeStyle = b.color; ctx.lineWidth = thick * 0.65;
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H - 5 * dpr); ctx.lineTo(b.x2 * W, b.y2 * H - 5 * dpr); ctx.stroke();
        ctx.strokeStyle = "#00f0ff";
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H + 5 * dpr); ctx.lineTo(b.x2 * W, b.y2 * H + 5 * dpr); ctx.stroke();
      } else {
        ctx.strokeStyle = b.color; ctx.lineWidth = thick;
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H); ctx.lineTo(b.x2 * W, b.y2 * H); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = thick * 0.42;
        ctx.beginPath(); ctx.moveTo(b.x1 * W, b.y1 * H); ctx.lineTo(b.x2 * W, b.y2 * H); ctx.stroke();
      }
      ctx.restore();
    });

    // MA5 突擊步槍高速曳光彈道與打偏跳彈軌跡
    run.bullets.forEach(function (bl) {
      var a = Math.max(0, bl.life / bl.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = "round";
      ctx.shadowColor = bl.color;
      ctx.shadowBlur = (bl.hit ? 10 : 6) * dpr;
      ctx.strokeStyle = bl.color;
      ctx.lineWidth = (bl.hit ? 3.2 : 2.2) * dpr;
      if (!bl.hit) ctx.setLineDash([7 * dpr, 5 * dpr]);
      ctx.beginPath();
      ctx.moveTo(bl.x1 * W, bl.y1 * H);
      ctx.lineTo(bl.x2 * W, bl.y2 * H);
      if (bl.ricochet) ctx.lineTo(bl.rx * W, bl.ry * H);
      ctx.stroke();
      ctx.restore();
    });

    // 拋出的旋轉黃銅彈殼
    run.casings.forEach(function (cs) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, cs.life / cs.maxLife);
      ctx.translate(cs.x * W, cs.y * H);
      ctx.rotate(cs.rot);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(-2.5 * dpr, -1.1 * dpr, 5 * dpr, 2.2 * dpr);
      ctx.restore();
    });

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

    run.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * W, p.y * H, p.size * dpr, p.size * dpr);
    });
    ctx.globalAlpha = 1;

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

    if (run.redFlash > 0) {
      ctx.fillStyle = "rgba(255, 40, 60, " + (run.redFlash * 0.45) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ 高精細多關節斯巴達特工
  function drawArticulatedLimb(ctx, x1, y1, x2, y2, x3, y3, w1, w2, darkCol, mainCol, lightCol) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111625";
    ctx.lineWidth = w1 + 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = w1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = lightCol;
    ctx.lineWidth = w2;
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    ctx.fillStyle = darkCol;
    ctx.beginPath(); ctx.arc(x2, y2, w2 * 0.62, 0, Math.PI * 2); ctx.fill();
  }

  function drawEnergySword(ctx, ox, oy, scale, angle) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(angle);
    ctx.shadowColor = "#00f0ff";
    ctx.shadowBlur = 12 * scale;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-3 * scale, -4 * scale, 6 * scale, 8 * scale);
    ctx.fillStyle = "#a5f3fc";
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.moveTo(3 * scale, -4.5 * scale);
    ctx.lineTo(14 * scale, -6 * scale);
    ctx.lineTo(28 * scale, -1.2 * scale);
    ctx.lineTo(7 * scale, -1.2 * scale);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3 * scale, 4.5 * scale);
    ctx.lineTo(14 * scale, 6 * scale);
    ctx.lineTo(28 * scale, 1.2 * scale);
    ctx.lineTo(7 * scale, 1.2 * scale);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawHero(ctx, W, H, groundY, dpr) {
    var h = run.hero;
    var cls = run.cls;
    var sliding = h.slideTimer > 0;
    var dashOff = h.dashTimer > 0 ? Math.sin(h.dashTimer * 6) * 0.055 : 0;
    var hx = (h.x + dashOff - h.recoil * 0.07) * W;
    var s = Math.min(H / 220, 1.18) * dpr;
    var bob = sliding ? 0 : Math.abs(Math.sin(h.runPhase)) * 4.5 * s;
    var hy = groundY - bob + (sliding ? 11 * s : 0);
    var tier = weaponTier();

    ctx.save();

    if (h.dashTimer > 0 || sliding || tier >= 3) {
      for (var ai = 1; ai <= 2; ai++) {
        ctx.globalAlpha = 0.18 / ai;
        ctx.fillStyle = cls.hasSword ? "#ff2e97" : (tier >= 3 ? "#ffd300" : "#00f0ff");
        ctx.beginPath();
        ctx.ellipse(hx - ai * 16 * s, hy - 26 * s, 14 * s, (sliding ? 14 : 24) * s, sliding ? -0.45 : 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (h.hurtTimer > 0 && Math.floor(h.hurtTimer * 20) % 2 === 0) ctx.globalAlpha = 0.35;

    var packX = hx - 11 * s, packY = hy - 37 * s;
    ctx.fillStyle = cls.armorDark;
    ctx.strokeStyle = cls.armorLight;
    ctx.lineWidth = 1.4 * s;
    ctx.fillRect(packX, packY, 8 * s, 17 * s);
    ctx.strokeRect(packX, packY, 8 * s, 17 * s);
    var flameLen = (sliding || h.dashTimer > 0 ? 28 : (11 + Math.sin(h.runPhase * 3) * 4)) * s;
    var fg = ctx.createLinearGradient(packX, packY + 13 * s, packX - flameLen, packY + 18 * s);
    fg.addColorStop(0, "#ffffff");
    fg.addColorStop(0.35, "#00f0ff");
    fg.addColorStop(1, "rgba(0, 240, 255, 0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(packX, packY + 10 * s);
    ctx.lineTo(packX - flameLen, packY + 17 * s);
    ctx.lineTo(packX, packY + 16 * s);
    ctx.closePath(); ctx.fill();

    if (cls.hasSword || tier >= 3) {
      var wave = Math.sin(h.runPhase * 1.6) * 6 * s;
      ctx.fillStyle = cls.hasSword ? "rgba(255, 46, 151, 0.72)" : "rgba(255, 211, 0, 0.65)";
      ctx.beginPath();
      ctx.moveTo(hx - 6 * s, hy - 38 * s);
      ctx.quadraticCurveTo(hx - 22 * s, hy - 32 * s + wave, hx - 34 * s, hy - 22 * s + wave);
      ctx.lineTo(hx - 26 * s, hy - 15 * s + wave);
      ctx.closePath(); ctx.fill();
    }

    var hipX = hx, hipY = hy - 20 * s;
    var p1 = h.runPhase, p2 = h.runPhase + Math.PI;
    function drawLeg(phase, isBack) {
      var kX, kY, fX, fY;
      if (sliding) {
        if (isBack) { kX = hipX - 10 * s; kY = hipY + 9 * s; fX = hipX - 22 * s; fY = hipY + 8 * s; }
        else { kX = hipX + 13 * s; kY = hipY + 6 * s; fX = hipX + 27 * s; fY = hipY + 9 * s; }
      } else {
        var sw = Math.sin(phase);
        var lift = Math.max(0, -Math.cos(phase));
        kX = hipX + sw * 10 * s + 3 * s;
        kY = hipY + 10 * s - lift * 4 * s;
        fX = hipX + sw * 14 * s - lift * 4 * s;
        fY = groundY - lift * 7 * s;
      }
      var mCol = isBack ? cls.armorDark : cls.armorMain;
      var lCol = isBack ? cls.armorMain : cls.armorLight;
      drawArticulatedLimb(ctx, hipX, hipY, kX, kY, fX, fY, 6.2 * s, 5.2 * s, cls.armorDark, mCol, lCol);
      ctx.fillStyle = lCol;
      ctx.strokeStyle = cls.armorDark;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.rect(fX - 3 * s, fY - 4.2 * s, 9.5 * s, 4.5 * s);
      ctx.fill(); ctx.stroke();
    }
    drawLeg(p2, true);
    drawLeg(p1, false);

    ctx.save();
    if (sliding) { ctx.translate(hx, hy - 22 * s); ctx.rotate(-0.28); ctx.translate(-hx, -(hy - 22 * s)); }

    ctx.fillStyle = "#121826";
    ctx.fillRect(hx - 6.5 * s, hy - 28 * s, 13 * s, 10 * s);
    ctx.fillStyle = cls.armorMain;
    ctx.strokeStyle = cls.armorLight;
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(hx - 9.5 * s, hy - 40 * s);
    ctx.lineTo(hx + 10.5 * s, hy - 40 * s);
    ctx.lineTo(hx + 7.5 * s, hy - 25 * s);
    ctx.lineTo(hx - 7.5 * s, hy - 25 * s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cls.trim;
    ctx.fillRect(hx + 1 * s, hy - 35 * s, 6 * s, 2.5 * s);

    var headX = hx + 1 * s, headY = hy - 48 * s;
    ctx.fillStyle = cls.armorMain;
    ctx.strokeStyle = cls.armorLight;
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(headX - 8.5 * s, headY + 6 * s);
    ctx.lineTo(headX - 9 * s, headY - 4 * s);
    ctx.lineTo(headX - 3 * s, headY - 9.5 * s);
    ctx.lineTo(headX + 8 * s, headY - 8.5 * s);
    ctx.lineTo(headX + 10.5 * s, headY - 3 * s);
    ctx.lineTo(headX + 9.5 * s, headY + 6.5 * s);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    var vg = ctx.createLinearGradient(headX, headY - 5 * s, headX + 9 * s, headY + 3 * s);
    vg.addColorStop(0, cls.visor1);
    vg.addColorStop(0.55, cls.visor2);
    vg.addColorStop(1, cls.visor1);
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.moveTo(headX + 1 * s, headY - 4.5 * s);
    ctx.lineTo(headX + 9.5 * s, headY - 3.5 * s);
    ctx.lineTo(headX + 8.5 * s, headY + 2.5 * s);
    ctx.lineTo(headX + 2 * s, headY + 1.5 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = cls.armorDark;
    ctx.fillRect(headX + 2 * s, headY + 2.8 * s, 7.5 * s, 3.5 * s);

    if (run.cur && run.cur.deciphered) {
      var sg = ctx.createLinearGradient(headX + 10 * s, headY, headX + 120 * s, headY + 20 * s);
      sg.addColorStop(0, "rgba(0, 240, 255, 0.36)");
      sg.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(headX + 9 * s, headY - 1 * s);
      ctx.lineTo(headX + 125 * s, headY - 26 * s);
      ctx.lineTo(headX + 125 * s, headY + 34 * s);
      ctx.closePath(); ctx.fill();
    }

    var gunX = hx + 5 * s, gunY = hy - 34 * s;
    var muzX = gunX + 28 * s, muzY = gunY + 2 * s;
    var isRifle = run.weapon === "rifle";

    if (isRifle) {
      // === UNSC MA5 全自動突擊步槍（犢牛式槍身＋數位彈藥螢幕＋戰術槍燈／榴彈器） ===
      ctx.fillStyle = tier >= 3 ? "#3b2316" : "#242c3d";
      ctx.strokeStyle = tier >= 3 ? "#fb923c" : (tier === 2 ? "#38bdf8" : "#94a3b8");
      ctx.lineWidth = 1.3 * s;
      ctx.beginPath();
      ctx.moveTo(gunX - 4 * s, gunY + 7 * s);
      ctx.lineTo(gunX + 2 * s, gunY - 2 * s);
      ctx.lineTo(gunX + 22 * s, gunY - 2 * s);
      ctx.lineTo(gunX + 29 * s, gunY + 2.5 * s);
      ctx.lineTo(gunX + 28 * s, gunY + 6.5 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // MA5 招牌青藍彈藥計數螢幕
      ctx.fillStyle = tier >= 3 ? "#ffd300" : "#00f0ff";
      ctx.fillRect(gunX + 8 * s, gunY - 3.2 * s, 6 * s, 2.4 * s);
      // 槍管與下掛榴彈器
      ctx.fillStyle = "#111827";
      ctx.fillRect(gunX + 27 * s, gunY + 1.5 * s, 6 * s, 2.6 * s);
      if (tier >= 2) {
        ctx.fillStyle = tier >= 3 ? "#ea580c" : "#0284c7";
        ctx.fillRect(gunX + 16 * s, gunY + 5.5 * s, 11 * s, 3 * s);
      }
      muzX = gunX + 33 * s; muzY = gunY + 2.8 * s;

      // 擊發星芒槍口火光！
      if (h.muzzleFlash > 0) {
        ctx.save();
        ctx.fillStyle = tier >= 3 ? "#ffedd5" : "#fef08a";
        ctx.shadowColor = tier >= 3 ? "#fb923c" : "#fde047";
        ctx.shadowBlur = 14 * s;
        ctx.beginPath();
        ctx.moveTo(muzX, muzY - 3 * s);
        ctx.lineTo(muzX + 13 * s, muzY);
        ctx.lineTo(muzX, muzY + 3 * s);
        ctx.lineTo(muzX + 5 * s, muzY - 7 * s);
        ctx.lineTo(muzX + 5 * s, muzY + 7 * s);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else if (tier >= 3) {
      gunX = hx - 8 * s; gunY = hy - 44 * s;
      muzX = gunX + 42 * s; muzY = gunY + 4 * s;
      ctx.fillStyle = "#333d29";
      ctx.strokeStyle = "#9ca3af";
      ctx.lineWidth = 1.4 * s;
      ctx.fillRect(gunX, gunY, 38 * s, 10 * s);
      ctx.strokeRect(gunX, gunY, 38 * s, 10 * s);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(gunX + 10 * s, gunY + 2 * s, 18 * s, 3 * s);
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(gunX + 36 * s, gunY + 1.5 * s, 7 * s, 7 * s);
      if (run.enemy && run.phase === "running") {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 50, 50, 0.55)";
        ctx.lineWidth = 1.3 * s;
        ctx.setLineDash([5 * s, 4 * s]);
        ctx.beginPath();
        ctx.moveTo(muzX, muzY);
        ctx.lineTo(run.enemy.x * W, run.enemy.type === "boss" ? H * 0.50 : H * 0.58);
        ctx.stroke();
        ctx.restore();
      }
    } else if (tier === 2) {
      ctx.fillStyle = "#29234a";
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 1.3 * s;
      ctx.fillRect(gunX, gunY - 1 * s, 26 * s, 4 * s);
      ctx.fillRect(gunX, gunY + 4.5 * s, 26 * s, 3.5 * s);
      ctx.fillStyle = "#f472b6";
      for (var ni = 0; ni < 4; ni++) {
        ctx.beginPath();
        ctx.moveTo(gunX + (6 + ni * 4.5) * s, gunY - 1 * s);
        ctx.lineTo(gunX + (7.5 + ni * 4.5) * s, gunY - 6.5 * s);
        ctx.lineTo(gunX + (9 + ni * 4.5) * s, gunY - 1 * s);
        ctx.closePath(); ctx.fill();
      }
      muzX = gunX + 27 * s; muzY = gunY + 3 * s;
    } else {
      // LV.1 電漿蓄力砲（發光電漿導軌線圈）
      ctx.fillStyle = "#172554";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.3 * s;
      ctx.fillRect(gunX, gunY, 26 * s, 7 * s);
      ctx.strokeRect(gunX, gunY, 26 * s, 7 * s);
      ctx.fillStyle = "#00f0ff";
      ctx.fillRect(gunX + 6 * s, gunY + 2 * s, 14 * s, 2.5 * s);
      muzX = gunX + 27 * s; muzY = gunY + 3.2 * s;
    }

    var shX = hx - 2 * s, shY = hy - 36 * s;
    drawArticulatedLimb(ctx, shX, shY, hx + 5 * s, hy - 27 * s, gunX + 11 * s, gunY + 5 * s, 5.2 * s, 4.5 * s, cls.armorDark, cls.armorMain, cls.armorLight);

    ctx.fillStyle = cls.heavyPauldron ? cls.trim : cls.armorLight;
    ctx.strokeStyle = cls.armorDark;
    ctx.lineWidth = 1.4 * s;
    var pw = (cls.heavyPauldron ? 13 : 9.5) * s, ph = (cls.heavyPauldron ? 11 : 8) * s;
    ctx.fillRect(shX - pw * 0.45, shY - ph * 0.45, pw, ph);
    ctx.strokeRect(shX - pw * 0.45, shY - ph * 0.45, pw, ph);

    if (cls.hasSword) {
      drawEnergySword(ctx, hx + 12 * s, hy - 26 * s, s * (sliding ? 1.25 : 0.85), sliding ? -0.15 : 0.35);
      if (sliding) {
        ctx.save();
        ctx.strokeStyle = "#00f0ff";
        ctx.shadowColor = "#ff2e97";
        ctx.shadowBlur = 16 * s;
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.arc(hx + 22 * s, hy - 24 * s, 26 * s, -0.9, 0.85);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 電漿蓄力砲槍口蓄力球（突擊步槍不蓄力球，改為擊發火光；但有雙倍火力時仍顯示金光）
    if ((!isRifle && h.charge > 0) || run.powerShots > 0) {
      var cr = (3.8 + (isRifle ? 0.35 : h.charge) * (tier >= 3 ? 12 : 9)) * s;
      var cColor = run.powerShots > 0 ? "#ffd300" : (tier >= 3 ? "#ff3b2e" : "#00f0ff");
      ctx.shadowColor = cColor;
      ctx.shadowBlur = 15 * s;
      ctx.fillStyle = cColor;
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(muzX + 2 * s, muzY, cr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(muzX + 2 * s, muzY, cr * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (run.shield || h.shieldBreakFlash > 0 || h.shieldRechargeAnim > 0) {
      ctx.save();
      var cx = hx + 3 * s, cy = hy - 28 * s, rx = 26 * s, ry = 32 * s;
      if (h.shieldBreakFlash > 0) {
        ctx.strokeStyle = "#7ee8ff";
        ctx.lineWidth = 2.5 * s;
        ctx.globalAlpha = h.shieldBreakFlash / 0.65;
        ctx.setLineDash([5 * s, 6 * s]);
        ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.1, ry * 1.05, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        var pulse = 0.13 + 0.05 * Math.sin(h.runPhase * 0.8);
        if (h.shieldRechargeAnim > 0) pulse = 0.34;
        ctx.fillStyle = "rgba(0, 240, 255, " + pulse + ")";
        ctx.strokeStyle = "rgba(92, 238, 255, 0.82)";
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(180, 250, 255, 0.32)";
        ctx.lineWidth = 1 * s;
        for (var hi = -1; hi <= 1; hi++) {
          ctx.beginPath();
          ctx.arc(cx + hi * 9 * s, cy + (hi % 2) * 8 * s, 6 * s, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ 高精細 Halo 敵人軍團
  function drawEnemy(ctx, W, H, groundY, dpr) {
    var e = run.enemy;
    var ex = e.x * W;
    var s = Math.min(H / 220, 1.18) * dpr;
    var bob = Math.sin(e.bob) * 5.5 * s;
    var isBoss = e.type === "boss";
    var ey = isBoss ? (groundY - 56 * s + bob * 0.4) : (e.type === "drone" ? groundY - 48 * s + bob : (e.type === "elite" ? groundY - 34 * s : groundY - 26 * s));
    var flash = e.hitFlash > 0;

    ctx.save();

    if (isBoss) {
      var hullMain = flash ? "#ffffff" : "#3a1245";
      var hullTrim = flash ? "#ffffff" : "#c084fc";

      [-28, -10, 12, 30].forEach(function (offX, idx) {
        var step = Math.sin(e.bob * 1.4 + idx * 1.6) * 7 * s;
        var jx = ex + (offX + (offX < 0 ? -12 : 12)) * s;
        var jy = ey + 14 * s - Math.abs(step) * 0.3;
        var fx = ex + (offX * 1.25) * s + step;
        drawArticulatedLimb(ctx, ex + offX * s, ey + 16 * s, jx, jy, fx, groundY, 7 * s, 5.5 * s, "#190724", "#4c1d6e", hullTrim);
      });

      ctx.fillStyle = "#260b33";
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(ex + 18 * s, ey - 28 * s);
      ctx.lineTo(ex - 26 * s, ey - 46 * s);
      ctx.lineTo(ex - 38 * s, ey - 38 * s);
      ctx.lineTo(ex - 6 * s, ey - 22 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      var corePct = e.coreCharge > 0 ? (1 - e.coreCharge / e.coreMax) : 0;
      ctx.fillStyle = "#39ff14";
      ctx.shadowColor = "#39ff14"; ctx.shadowBlur = (12 + corePct * 18) * s;
      ctx.beginPath(); ctx.arc(ex - 36 * s, ey - 41 * s, (5.5 + corePct * 6) * s, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = hullMain;
      ctx.strokeStyle = hullTrim;
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.moveTo(ex - 44 * s, ey + 6 * s);
      ctx.lineTo(ex - 30 * s, ey - 24 * s);
      ctx.lineTo(ex + 28 * s, ey - 26 * s);
      ctx.lineTo(ex + 46 * s, ey + 2 * s);
      ctx.lineTo(ex + 34 * s, ey + 20 * s);
      ctx.lineTo(ex - 34 * s, ey + 20 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = "#6b21a8";
      ctx.beginPath();
      ctx.moveTo(ex - 42 * s, ey + 4 * s);
      ctx.lineTo(ex - 58 * s, ey + 14 * s);
      ctx.lineTo(ex - 38 * s, ey + 17 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // 核心蓄力時強烈脈動綠環（提醒玩家快命中斷招！）
      ctx.shadowColor = "#39ff14"; ctx.shadowBlur = (e.coreCharge > 0 ? 24 : 16) * s;
      ctx.fillStyle = e.coreCharge > 0 ? "#a3e635" : "#39ff14";
      var coreR = (e.coreCharge > 0 ? (13 + Math.sin(e.bob * 5) * 3) : 12) * s;
      ctx.beginPath(); ctx.arc(ex - 8 * s, ey - 2 * s, coreR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(ex - 8 * s, ey - 2 * s, 5.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;

      if (e.coreCharge > 0) {
        ctx.save();
        ctx.strokeStyle = "#39ff14";
        ctx.lineWidth = 2.5 * s;
        var ringR = (38 - corePct * 22) * s;
        ctx.beginPath(); ctx.arc(ex - 8 * s, ey - 2 * s, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      var chip = run.cur ? (run.cur.chipDamage || 0) : 0;
      var effBossHp = Math.max(0.06, e.hp - chip);
      var bw = 96 * s, bh = 8.5 * s, bx = ex - bw / 2, by = ey - 60 * s;
      ctx.fillStyle = "#120618"; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "#ff2e55"; ctx.fillRect(bx, by, bw * Math.max(0, effBossHp / e.maxHp), bh);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.3 * s; ctx.strokeRect(bx, by, bw, bh);
      for (var bi = 1; bi < e.maxHp; bi++) {
        var sx = bx + (bw / e.maxHp) * bi;
        ctx.beginPath(); ctx.moveTo(sx, by); ctx.lineTo(sx, by + bh); ctx.stroke();
      }
    } else if (e.type === "elite") {
      var elMain = flash ? "#ffffff" : "#4c1d95";
      var elLight = flash ? "#ffffff" : "#a855f7";
      var stride = Math.sin(e.bob * 1.5) * 9 * s;
      drawArticulatedLimb(ctx, ex + 2 * s, ey + 6 * s, ex + 10 * s + stride * 0.5, ey + 20 * s, ex + stride, groundY, 5.5 * s, 4.5 * s, "#1e1b4b", elMain, elLight);
      drawArticulatedLimb(ctx, ex - 2 * s, ey + 6 * s, ex - 6 * s - stride * 0.5, ey + 20 * s, ex - stride, groundY, 5.5 * s, 4.5 * s, "#1e1b4b", "#311069", elMain);

      ctx.fillStyle = elMain;
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(ex - 10 * s, ey - 14 * s);
      ctx.lineTo(ex + 12 * s, ey - 16 * s);
      ctx.lineTo(ex + 8 * s, ey + 8 * s);
      ctx.lineTo(ex - 8 * s, ey + 8 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ex - 15 * s, ey - 18 * s);
      ctx.lineTo(ex - 2 * s, ey - 28 * s);
      ctx.lineTo(ex + 16 * s, ey - 26 * s);
      ctx.lineTo(ex + 6 * s, ey - 14 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd300";
      ctx.fillRect(ex - 12 * s, ey - 21 * s, 5 * s, 3 * s);

      drawEnergySword(ctx, ex - 10 * s, ey - 2 * s, s * 0.9, Math.PI - 0.18);

      if (e.hp >= 2) {
        ctx.save();
        ctx.strokeStyle = "#00f0ff";
        ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 12 * s;
        ctx.lineWidth = 2.6 * s;
        ctx.beginPath();
        ctx.arc(ex - 16 * s, ey - 6 * s, 22 * s, Math.PI * 0.62, Math.PI * 1.38);
        ctx.stroke();
        ctx.restore();
      }
    } else if (e.type === "drone") {
      var drMain = flash ? "#ffffff" : "#475569";
      var drLight = flash ? "#ffffff" : "#94a3b8";

      ctx.fillStyle = "rgba(0, 240, 255, 0.35)";
      ctx.beginPath(); ctx.ellipse(ex, ey + 17 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = drMain;
      ctx.strokeStyle = drLight;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(ex - 22 * s, ey - 10 * s);
      ctx.lineTo(ex + 8 * s, ey - 18 * s);
      ctx.lineTo(ex + 24 * s, ey - 6 * s);
      ctx.lineTo(ex + 16 * s, ey + 12 * s);
      ctx.lineTo(ex - 16 * s, ey + 12 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(ex - 28 * s, ey - 3 * s); ctx.lineTo(ex - 14 * s, ey - 3 * s);
      ctx.moveTo(ex + 14 * s, ey - 3 * s); ctx.lineTo(ex + 28 * s, ey - 3 * s);
      ctx.stroke();

      ctx.shadowColor = "#ff9500"; ctx.shadowBlur = 14 * s;
      ctx.fillStyle = "#ff9500";
      ctx.beginPath(); ctx.arc(ex - 7 * s, ey - 1 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(ex - 8 * s, ey - 1 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      var tuMain = flash ? "#ffffff" : "#3b1764";
      var tuLight = flash ? "#ffffff" : "#a855f7";

      [-18, -7, 8, 19].forEach(function (ox, idx) {
        var walk = Math.sin(e.bob * 2 + idx) * 4 * s;
        drawArticulatedLimb(ctx, ex + ox * 0.6 * s, ey + 6 * s, ex + ox * 1.1 * s, ey + 15 * s, ex + ox * 1.25 * s + walk, groundY, 4.5 * s, 3.5 * s, "#1e0936", tuMain, tuLight);
      });

      ctx.fillStyle = tuMain;
      ctx.strokeStyle = tuLight;
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.arc(ex, ey, 19 * s, Math.PI * 0.95, Math.PI * 2.15);
      ctx.lineTo(ex + 16 * s, ey + 10 * s);
      ctx.lineTo(ex - 16 * s, ey + 10 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = "#e879f9";
      ctx.fillRect(ex - 32 * s, ey - 5 * s, 17 * s, 3.5 * s);
      ctx.fillRect(ex - 30 * s, ey + 1 * s, 15 * s, 3.5 * s);
      ctx.shadowColor = "#f472b6"; ctx.shadowBlur = 10 * s;
      ctx.fillStyle = "#00f0ff";
      ctx.beginPath(); ctx.arc(ex - 32 * s, ey - 3.2 * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    if (run.empFreezeTimer > 0) {
      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 2 * s;
      ctx.setLineDash([4 * s, 4 * s]);
      ctx.beginPath(); ctx.arc(ex, ey, (isBoss ? 52 : 28) * s, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    var lockR = ((isBoss ? 54 : 30) - run.hero.charge * 10) * s;
    ctx.strokeStyle = run.hero.charge >= 0.95 ? "#39ff14" : "#00f0ff";
    ctx.lineWidth = 2 * s;
    ctx.globalAlpha = 0.78;
    var cs = 8 * s;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      var cx = ex + c[0] * lockR, cy = ey + c[1] * lockR;
      ctx.beginPath();
      ctx.moveTo(cx - c[0] * cs, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - c[1] * cs);
      ctx.stroke();
    });

    // 非 BOSS 敵人：持 MA5 突擊步槍（或 2 血菁英怪）時繪製「依字母數分段削血」血條！
    if (!isBoss && (run.weapon === "rifle" || e.maxHp > 1)) {
      var chipN = run.cur ? (run.cur.chipDamage || 0) : 0;
      var effHp = Math.max(0.06, e.hp - chipN);
      var nbw = 48 * s, nbh = 5.5 * s, nbx = ex - nbw / 2, nby = ey - (e.type === "elite" ? 36 : 27) * s;
      ctx.fillStyle = "#0f172a"; ctx.fillRect(nbx, nby, nbw, nbh);
      ctx.fillStyle = run.weapon === "rifle" ? "#facc15" : "#ff4d6d";
      ctx.fillRect(nbx, nby, nbw * Math.max(0, effHp / e.maxHp), nbh);
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 1 * s;
      ctx.strokeRect(nbx, nby, nbw, nbh);
      if (run.weapon === "rifle" && run.cur && run.cur.totalSlots > 1 && run.cur.totalSlots <= 14) {
        ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
        var unitW = nbw / e.maxHp;
        var baseBarX = nbx + (e.hp - 1) * unitW;
        for (var ti = 1; ti < run.cur.totalSlots; ti++) {
          var txTick = baseBarX + (unitW / run.cur.totalSlots) * ti;
          ctx.beginPath(); ctx.moveTo(txTick, nby); ctx.lineTo(txTick, nby + nbh); ctx.stroke();
        }
      }
    }

    var danger = Math.max(0, Math.min(1, (0.94 - e.x) / (0.94 - 0.18)));
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = danger > 0.72 ? "#ff4d4d" : "#00f0ff";
    ctx.fillRect(ex - 20 * s, groundY + 4 * s, 40 * s * (1 - danger), 3 * s);
    ctx.restore();
  }

  // ------------------------------------------------------------ 事件綁定
  function toggleArr(arr, v) { var i = arr.indexOf(v); if (i === -1) arr.push(v); else arr.splice(i, 1); }

  function bindArcade() {
    var C = core();

    $("arcClassGrid").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-arcclass]");
      if (!btn) return;
      var cid = btn.dataset.arcclass;
      var spec = SPARTAN_CLASSES[cid];
      if (!spec) return;
      if (effLv() < spec.unlockLv) {
        C.toast("🔒 升至 Lv." + spec.unlockLv + " 即可解鎖「" + spec.name + "」！（多背新單字可快速升級）", true);
        return;
      }
      arcPrefs.heroClass = cid;
      saveArcPrefs();
      renderArcSetup();
    });

    $("arcWeaponGrid").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-arcweapon]");
      if (!btn) return;
      var wid = btn.dataset.arcweapon;
      var spec = WEAPONS[wid];
      if (!spec) return;
      if (effLv() < spec.unlockLv) {
        C.toast("🔒 升至 Lv." + spec.unlockLv + "（下士）即可解鎖「" + spec.name + "」！", true);
        return;
      }
      arcPrefs.weapon = wid;
      saveArcPrefs();
      renderArcSetup();
    });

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
        var gIds = REG.LEVELS.filter(function (l) { return l.groupId === gid && l.status === "active"; }).map(function (l) { return l.id; });
        var allOn = gIds.every(function (id) { return C.prefs.levels.indexOf(id) !== -1; });
        if (allOn) {
          var rest = C.prefs.levels.filter(function (id) { return gIds.indexOf(id) === -1; });
          if (!rest.length) { C.toast("至少需要保留一個分級"); return; }
          C.prefs.levels = rest;
        } else {
          gIds.forEach(function (id) { if (C.prefs.levels.indexOf(id) === -1) C.prefs.levels.push(id); });
        }
        C.savePrefs(); renderArcSetup(); C.renderSetup();
        return;
      }
      var card = e.target.closest("[data-arclevel]");
      if (!card) return;
      var id = card.dataset.arclevel;
      var lvObj = REG.getLevelById(id);
      if (!lvObj || lvObj.status !== "active") return;
      var i = C.prefs.levels.indexOf(id);
      if (i === -1) C.prefs.levels.push(id);
      else if (C.prefs.levels.length > 1) C.prefs.levels.splice(i, 1);
      else { C.toast("至少需要保留一個分級"); return; }
      C.savePrefs(); renderArcSetup(); C.renderSetup();
    });

    $("arcTopicChips").addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      toggleArr(C.prefs.topics, b.dataset.val); C.savePrefs(); renderArcSetup(); C.renderSetup();
    });
    $("arcPosChips").addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      toggleArr(C.prefs.pos, b.dataset.val); C.savePrefs(); renderArcSetup(); C.renderSetup();
    });
    $("arcSourceSelect").addEventListener("change", function (e) {
      C.prefs.source = e.target.value; C.savePrefs(); renderArcSetup(); C.renderSetup();
    });
    $("btnArcApplyList").addEventListener("click", function () {
      var idx = $("arcSavedListSelect").value;
      if (idx === "") { C.toast("請先選擇一個已存清單", true); return; }
      var n = C.applySavedList(+idx);
      renderArcSetup(); C.renderSetup();
      C.toast("✅ 已套用清單（共 " + n + " 字）！");
    });
    $("btnArcResetWrong").addEventListener("click", function () {
      if (!confirm("確定清空全部錯題本？（會保留各級精熟進度條、軍階與最高分）")) return;
      var n = C.resetAllWrong();
      renderArcSetup();
      C.toast("🧹 已清空 " + n + " 筆錯題！");
    });
    $("btnArcPreview").addEventListener("click", function () {
      C.openPreviewModal(C.getPool(C.prefs.source));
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

    $("btnArcStart").addEventListener("click", function () { startArcade(); });
    $("arcForm").addEventListener("submit", function (e) { e.preventDefault(); fireShot(); });
    $("arcInput").addEventListener("input", onArcTypingInput);
    $("btnArcHint").addEventListener("click", useArcHint);
    $("btnArcDodge").addEventListener("click", useArcDodge);
    $("btnArcSpeak").addEventListener("click", function () { if (run && run.cur) AU.speak(run.cur.item.word); focusArcInput(); });
    $("btnArcEmp").addEventListener("click", triggerEmp);
    $("btnArcPause").addEventListener("click", function () { togglePause(); });
    $("btnArcResume").addEventListener("click", function () { togglePause(); });
    $("arcDropCards").addEventListener("click", function (e) {
      var c = e.target.closest("[data-dropidx]");
      if (!c) return;
      pickSupplyDrop(parseInt(c.dataset.dropidx, 10));
    });
    $("btnArcQuit").addEventListener("click", function () {
      if (!run) return;
      if (run.hits === 0 && run.misses === 0 && run.dodgesUsed === 0) {
        stopLoop(); run = null; showArcScreen("setup"); renderArcSetup();
      } else {
        finishArcade(false);
      }
    });

    $("btnArcSubmitScore").addEventListener("click", submitArcScore);
    $("arcResultName").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submitArcScore(); } });
    $("btnArcPlayAgain").addEventListener("click", function () { startArcade(); });
    $("btnArcRetryWrong").addEventListener("click", function () { if (lastArcWrongs.length) startArcade(lastArcWrongs); });
    $("btnArcBackSetup").addEventListener("click", function () { showArcScreen("setup"); renderArcSetup(); });

    // 射擊模式專用快捷鍵：單鍵 1～4、Tab、Alt 組合鍵與自動聚焦
    document.addEventListener("keydown", function (e) {
      if (C.anyModalOpen()) return;
      var inArc = !$("viewArcade").classList.contains("hidden") && !$("arcScreenGame").classList.contains("hidden");
      if (!inArc || !run || run.finished) return;

      // ODST 空投三選一介面：直接按 1 / 2 / 3 秒選！
      if (run.phase === "drop") {
        if (e.key === "1" || e.key === "2" || e.key === "3") {
          e.preventDefault();
          pickSupplyDrop(parseInt(e.key, 10) - 1);
        }
        return;
      }

      if (e.key === "Escape") { e.preventDefault(); togglePause(); return; }
      if (run.phase === "paused") return;

      // 數字單鍵 1～4 與 Tab 戰術熱鍵（攔截輸入框，絕不把數字打進英文單字！）
      if (!e.ctrlKey && !e.altKey && !e.metaKey) {
        if (e.key === "1") { e.preventDefault(); useArcHint(); return; }
        if (e.key === "2") { e.preventDefault(); useArcDodge(); return; }
        if (e.key === "3" || e.key === "Tab") { e.preventDefault(); triggerEmp(); return; }
        if (e.key === "4") { e.preventDefault(); if (run.cur) AU.speak(run.cur.item.word); return; }
      }

      if (e.altKey && !e.ctrlKey) {
        var k = e.key.toLowerCase();
        if (k === "h" || k === "d") { e.preventDefault(); useArcHint(); }
        else if (k === "n") { e.preventDefault(); useArcDodge(); }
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
          onArcTypingInput();
        } else if (e.key === "Backspace") {
          e.preventDefault();
          inp.focus();
          inp.value = inp.value.slice(0, -1);
          onArcTypingInput();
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
    startArcade: startArcade,
    refreshSetup: renderArcSetup,
    onRankChange: function () {
      if (!initialized) return;
      if (!run || run.finished) renderArcSetup();
      else updateArcHud();
    },
    onTabShow: function () {
      if (!initialized) init();
      if (!run || run.finished) renderArcSetup();
      else if (!$("arcScreenGame").classList.contains("hidden")) focusArcInput();
    },
    onTabHide: function () {
      if (run && !run.finished && run.phase === "running") togglePause(true);
    },
    _getRun: function () { return run; },
    _forceCollide: function () { if (run && run.enemy) { run.enemy.x = 0.17; handleCollision(); } },
    _openDrop: function () { if (run) openSupplyDrop(false); }
  };

  if (document.readyState !== "loading" && window.AppCore && window.AppCore.getAllWords().length > 0) init();
})();
