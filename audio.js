/* 8-bit 音效 (Web Audio)、高穩定語音朗讀 (Web Speech)、粒子特效 (Canvas) */
(function () {
  "use strict";

  var ctx = null;
  var muted = false;
  var speechRate = 0.9;
  var cachedVoices = [];
  var activeUtterance = null;
  var speakTimer = null;
  var speakSeq = 0;

  try {
    muted = localStorage.getItem("minxuan_vocab_arcade_v1_muted") === "1";
    var savedRate = parseFloat(localStorage.getItem("minxuan_vocab_arcade_v1_rate"));
    if (savedRate === 0.7 || savedRate === 0.9 || savedRate === 1.0) speechRate = savedRate;
  } catch (e) {}

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    return ctx;
  }

  function scheduleTone(c, freq, start, dur, type, vol, slideTo) {
    try {
      var t0 = c.currentTime + start;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, t0 + dur);
      var v = vol == null ? 0.08 : vol;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function tone(freq, start, dur, type, vol, slideTo) {
    var c = ensureCtx();
    if (!c) return;
    if (c.state === "suspended") {
      try {
        var p = c.resume();
        if (p && typeof p.then === "function") {
          p.then(function () { scheduleTone(c, freq, start, dur, type, vol, slideTo); }).catch(function () {});
        } else {
          scheduleTone(c, freq, start, dur, type, vol, slideTo);
        }
      } catch (e) {}
      return;
    }
    scheduleTone(c, freq, start, dur, type, vol, slideTo);
  }

  // ---------- Web Speech API 高穩定度朗讀 ----------
  function refreshVoices() {
    if (!window.speechSynthesis) return;
    try {
      var list = window.speechSynthesis.getVoices();
      if (list && list.length) cachedVoices = list.slice();
    } catch (e) {}
  }

  function pickVoice() {
    refreshVoices();
    var voices = cachedVoices;
    if (!voices.length) return null;
    var i;
    // 1. 優先選本機離線也穩定的 en-US 語音（避免雲端語音偶發逾時無聲）
    for (i = 0; i < voices.length; i++) {
      if (voices[i].localService && /^en[-_]US/i.test(voices[i].lang)) return voices[i];
    }
    // 2. 本機其他英文語音
    for (i = 0; i < voices.length; i++) {
      if (voices[i].localService && /^en/i.test(voices[i].lang)) return voices[i];
    }
    // 3. 任一 en-US 語音
    for (i = 0; i < voices.length; i++) {
      if (/^en[-_]US/i.test(voices[i].lang)) return voices[i];
    }
    // 4. 任一英文語音
    for (i = 0; i < voices.length; i++) {
      if (/^en/i.test(voices[i].lang)) return voices[i];
    }
    return null;
  }

  if (window.speechSynthesis) {
    refreshVoices();
    try {
      if (typeof window.speechSynthesis.addEventListener === "function") {
        window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = refreshVoices;
      }
    } catch (e) {}
  }

  function doSpeak(text, rate, useVoice, seq) {
    if (muted || seq !== speakSeq || !window.speechSynthesis) return;
    try {
      var synth = window.speechSynthesis;
      if (synth.paused) synth.resume();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = "en-US";
      u.rate = rate || speechRate;
      u.volume = 1;
      var chosen = useVoice ? pickVoice() : null;
      if (chosen) u.voice = chosen;
      // 保留參考避免 Chromium GC 過早回收導致中斷無聲
      activeUtterance = u;
      u.onend = function () { if (activeUtterance === u) activeUtterance = null; };
      u.onerror = function () {
        if (activeUtterance === u) activeUtterance = null;
        // 若指定語音失敗（例如線上語音斷線），改用系統預設 en-US 自動重試一次
        if (chosen && seq === speakSeq) {
          setTimeout(function () { doSpeak(text, rate, false, seq); }, 50);
        }
      };
      synth.speak(u);
    } catch (e) {}
  }

  var ArcadeAudio = {
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem("minxuan_vocab_arcade_v1_muted", muted ? "1" : "0"); } catch (e) {}
      if (muted && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
    },
    isMuted: function () { return muted; },
    setSpeechRate: function (r) {
      var n = parseFloat(r);
      if (n >= 0.5 && n <= 1.2) {
        speechRate = n;
        try { localStorage.setItem("minxuan_vocab_arcade_v1_rate", String(n)); } catch (e) {}
      }
    },
    getSpeechRate: function () { return speechRate; },
    unlock: function () {
      var c = ensureCtx();
      if (c && c.state === "suspended") {
        try { c.resume().catch(function () {}); } catch (e) {}
      }
      refreshVoices();
    },
    playKey: function () { tone(520 + Math.random() * 60, 0, 0.03, "square", 0.03); },
    playCorrect: function (combo) {
      var up = Math.min(Math.max(combo || 0, 0), 10) * 40;
      tone(988 + up, 0, 0.08, "square", 0.08);
      tone(1319 + up, 0.08, 0.18, "square", 0.08);
    },
    playSynonymRetry: function () {
      tone(660, 0, 0.1, "triangle", 0.1);
      tone(550, 0.12, 0.16, "triangle", 0.1);
    },
    playHint: function () {
      tone(880, 0, 0.07, "sine", 0.1);
      tone(1175, 0.07, 0.07, "sine", 0.1);
      tone(1568, 0.14, 0.12, "sine", 0.1);
    },
    playWrong: function () { tone(200, 0, 0.35, "sawtooth", 0.09, 80); },
    playCombo: function (n) {
      var base = 523 + Math.min(n, 12) * 30;
      [0, 4, 7, 12].forEach(function (semi, i) {
        tone(base * Math.pow(2, semi / 12), i * 0.06, 0.1, "square", 0.07);
      });
    },
    playLaser: function (tier) {
      var t = tier || 1;
      if (t >= 3) {
        tone(1200, 0, 0.22, "sawtooth", 0.11, 220);
        tone(1600, 0.02, 0.18, "square", 0.08, 380);
      } else if (t === 2) {
        tone(1040, 0, 0.14, "square", 0.09, 280);
        tone(1320, 0.04, 0.12, "square", 0.07, 360);
      } else {
        tone(960, 0, 0.12, "square", 0.08, 260);
      }
    },
    playRifleHit: function (tier) {
      // MA5 突擊步槍實彈擊發＋命中金屬聲
      var t = tier || 1;
      tone(240 + t * 30, 0, 0.055, "sawtooth", 0.085, 95);
      tone(780 + t * 140, 0.012, 0.04, "square", 0.05, 420);
    },
    playRifleMiss: function () {
      // 突擊步槍擊發＋子彈打偏擦地／掠空跳彈音 (Ricochet ping!)
      tone(220, 0, 0.05, "sawtooth", 0.07, 90);
      tone(1450 + Math.random() * 250, 0.025, 0.09, "sine", 0.055, 620);
    },
    playRifleBurst: function (tier) {
      // 按 Enter 收頭三連發點射（LV.3 附加榴彈低頻爆震）
      var t = tier || 1;
      [0, 0.05, 0.10].forEach(function (off) {
        tone(260 + t * 35, off, 0.05, "sawtooth", 0.085, 95);
        tone(920 + t * 120, off + 0.01, 0.035, "square", 0.05);
      });
      if (t >= 3) tone(150, 0.11, 0.24, "sawtooth", 0.11, 38);
    },
    playExplosion: function (big) {
      tone(big ? 140 : 190, 0, big ? 0.42 : 0.22, "sawtooth", big ? 0.13 : 0.09, 32);
      tone(big ? 95 : 130, 0.03, big ? 0.38 : 0.18, "triangle", big ? 0.12 : 0.08, 24);
      if (big) tone(420, 0.08, 0.28, "square", 0.06, 60);
    },
    playMisfire: function () {
      tone(280, 0, 0.08, "sawtooth", 0.08, 170);
      tone(190, 0.07, 0.1, "square", 0.07, 120);
    },
    playDamage: function () {
      tone(170, 0, 0.26, "sawtooth", 0.12, 55);
      tone(120, 0.06, 0.24, "square", 0.09, 42);
    },
    playPickup: function () {
      [659, 880, 1175, 1568].forEach(function (f, i) {
        tone(f, i * 0.045, 0.09, "square", 0.07);
      });
    },
    playBossWarn: function () {
      [0, 0.22, 0.44].forEach(function (off) {
        tone(440, off, 0.14, "sawtooth", 0.09, 310);
      });
    },
    playEmp: function () {
      tone(1500, 0, 0.35, "sine", 0.11, 180);
      tone(900, 0.05, 0.3, "triangle", 0.09, 120);
      tone(1760, 0.25, 0.15, "square", 0.06);
    },
    playShieldBreak: function () {
      // Halo 風破盾警示音：碎裂低頻＋三連高頻急促警示嗶聲
      tone(620, 0, 0.18, "sawtooth", 0.1, 140);
      [0.12, 0.22, 0.32].forEach(function (off) {
        tone(1320, off, 0.065, "square", 0.075);
      });
    },
    playShieldRecharge: function () {
      // Halo 風護盾回充音：平滑上升諧波＋滿盾清脆音
      tone(320, 0, 0.38, "sine", 0.1, 1280);
      tone(480, 0.04, 0.34, "triangle", 0.08, 1600);
      tone(1568, 0.36, 0.14, "sine", 0.08);
    },
    playDodge: function (hasSword) {
      // 推進噴射滑鏟（暗影型附加電漿光劍揮斬高頻）
      tone(340, 0, 0.18, "triangle", 0.1, 880);
      tone(180, 0.02, 0.2, "sawtooth", 0.07, 90);
      if (hasSword) tone(1480, 0.04, 0.16, "sine", 0.09, 520);
    },
    playDecipher: function () {
      // VISR 戰術面罩全息破譯掃描音
      tone(1047, 0, 0.07, "sine", 0.09);
      tone(1397, 0.07, 0.09, "sine", 0.09);
      tone(1760, 0.15, 0.14, "triangle", 0.08, 1320);
    },
    playLevelUp: function () {
      // 軍階晉升號角
      [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) {
        tone(f, i * 0.08, 0.18, i >= 4 ? "triangle" : "square", 0.09);
      });
    },
    playMedal: function () {
      tone(1175, 0, 0.07, "triangle", 0.08);
      tone(1568, 0.06, 0.13, "triangle", 0.09);
    },
    playSupplyDrop: function () {
      tone(440, 0, 0.12, "sine", 0.09, 880);
      tone(880, 0.11, 0.16, "square", 0.08, 1320);
    },
    playCoreWarn: function () {
      tone(580, 0, 0.12, "sawtooth", 0.08, 920);
      tone(740, 0.13, 0.14, "sawtooth", 0.08, 1120);
    },
    playRoundClear: function (stars) {
      var melody = [523, 659, 784, 1047, 784, 1047, 1319];
      var n = 4 + (stars || 1) * 1;
      for (var i = 0; i < Math.min(n, melody.length); i++) {
        tone(melody[i], i * 0.14, 0.18, "square", 0.08);
      }
      tone(1568, Math.min(n, melody.length) * 0.14, 0.4, "triangle", 0.09);
    },
    playGameOver: function () {
      [392, 330, 262].forEach(function (f, i) { tone(f, i * 0.18, 0.22, "triangle", 0.09); });
    },
    playAdminUnlock: function () {
      [392, 523, 659, 784, 988, 1175].forEach(function (f, i) { tone(f, i * 0.07, 0.12, "sawtooth", 0.06); });
    },
    speak: function (text, rateOverride) {
      if (muted || !window.speechSynthesis || !text) return;
      speakSeq++;
      var seq = speakSeq;
      if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
      try {
        var synth = window.speechSynthesis;
        var needsCancel = synth.speaking || synth.pending;
        if (needsCancel) {
          synth.cancel();
          // Chromium 同 tick cancel()+speak() 常無聲，延遲 60ms 徹底避開此 bug
          speakTimer = setTimeout(function () {
            speakTimer = null;
            doSpeak(text, rateOverride || speechRate, true, seq);
          }, 60);
        } else {
          doSpeak(text, rateOverride || speechRate, true, seq);
        }
      } catch (e) {}
    }
  };

  // ---------- 粒子特效 ----------
  var canvas = null, g = null, particles = [], running = false;
  var COLORS = ["#00f0ff", "#ff2e97", "#ffd300", "#39ff14", "#b967ff"];

  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function init() {
    canvas = document.getElementById("fxCanvas");
    if (!canvas) return;
    g = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
  }

  function loop() {
    if (!g) { running = false; return; }
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.gravity; p.life -= 1;
      if (p.life <= 0 || p.y > canvas.height + 20) { particles.splice(i, 1); continue; }
      g.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    g.globalAlpha = 1;
    if (particles.length) requestAnimationFrame(loop); else running = false;
  }

  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

  var ArcadeFX = {
    init: init,
    burst: function (x, y, count, power) {
      if (!g) return;
      count = count || 24; power = power || 5;
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var s = (0.4 + Math.random()) * power;
        particles.push({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, gravity: 0.18,
          size: 4 + Math.floor(Math.random() * 4), life: 40 + Math.random() * 30, maxLife: 70,
          color: COLORS[Math.floor(Math.random() * COLORS.length)]
        });
      }
      kick();
    },
    confetti: function (count) {
      if (!g) return;
      count = count || 140;
      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvas.width, y: -10 - Math.random() * 200,
          vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, gravity: 0.03,
          size: 5 + Math.floor(Math.random() * 5), life: 160 + Math.random() * 80, maxLife: 240,
          color: COLORS[Math.floor(Math.random() * COLORS.length)]
        });
      }
      kick();
    }
  };

  window.ArcadeAudio = ArcadeAudio;
  window.ArcadeFX = ArcadeFX;
})();
