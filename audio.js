/* 8-bit 音效 (Web Audio)、語音朗讀 (Web Speech)、粒子特效 (Canvas) */
(function () {
  "use strict";

  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem("minxuan_vocab_arcade_v1_muted") === "1"; } catch (e) {}

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function tone(freq, start, dur, type, vol, slideTo) {
    var c = ensureCtx();
    if (!c) return;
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
  }

  var ArcadeAudio = {
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem("minxuan_vocab_arcade_v1_muted", muted ? "1" : "0"); } catch (e) {}
      if (muted && window.speechSynthesis) window.speechSynthesis.cancel();
    },
    isMuted: function () { return muted; },
    unlock: function () { ensureCtx(); },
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
    speak: function (text) {
      if (muted || !window.speechSynthesis || !text) return;
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(String(text));
        u.lang = "en-US";
        u.rate = 0.9;
        var voices = window.speechSynthesis.getVoices() || [];
        var v = null;
        for (var i = 0; i < voices.length; i++) {
          if (/^en[-_]US/i.test(voices[i].lang)) { v = voices[i]; break; }
        }
        if (!v) {
          for (var j = 0; j < voices.length; j++) {
            if (/^en/i.test(voices[j].lang)) { v = voices[j]; break; }
          }
        }
        if (v) u.voice = v;
        window.speechSynthesis.speak(u);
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
  if (window.speechSynthesis) { try { window.speechSynthesis.getVoices(); } catch (e) {} }
})();
