/* 排行榜、跨裝置雲端同步、玩家名稱審查、管理者後門（純 JS SHA-256，file:// 可用） */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG;
  var P = CFG.STORAGE_PREFIX;
  var KEY_ENTRIES = P + "leaderboard";
  var KEY_SETTINGS = P + "lb_settings";
  var KEY_DEVICE = P + "device_id";
  var KEY_MY_IDS = P + "my_entry_ids";
  var MAX_LOCAL_ENTRIES = 500;

  function getDeviceId() {
    try {
      var id = localStorage.getItem(KEY_DEVICE);
      if (!id) {
        id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(KEY_DEVICE, id);
      }
      return id;
    } catch (e) { return "d_local"; }
  }

  function readMyIds() {
    try {
      var arr = JSON.parse(localStorage.getItem(KEY_MY_IDS) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function addMyId(id) {
    try {
      var arr = readMyIds();
      if (arr.indexOf(id) === -1) {
        arr.push(id);
        if (arr.length > 300) arr = arr.slice(-300);
        localStorage.setItem(KEY_MY_IDS, JSON.stringify(arr));
      }
    } catch (e) {}
  }

  function isMyEntry(e) {
    if (!e || !e.id) return false;
    var dev = getDeviceId();
    if (e.ownerId && e.ownerId === dev) return true;
    return readMyIds().indexOf(e.id) !== -1;
  }

  // ---------------- SHA-256 (FIPS 180-4) ----------------
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          i++;
        }
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256Hex(str) {
    var bytes = utf8Bytes(String(str));
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
               (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) |
                (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) | 0;
      }
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ("00000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
  }

  // ---------------- 設定 ----------------
  function loadSettings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY_SETTINGS) || "{}") || {}; } catch (e) { s = {}; }
    return {
      adminName: s.adminName || CFG.DEFAULT_ADMIN_NAME,
      adminKeyHash: s.adminKeyHash || "",
      bannedNames: Array.isArray(s.bannedNames) ? s.bannedNames : [],
      bannedKeywords: Array.isArray(s.bannedKeywords) ? s.bannedKeywords : [],
      cloud: s.cloud || null
    };
  }
  function saveSettings(s) {
    try { localStorage.setItem(KEY_SETTINGS, JSON.stringify(s)); } catch (e) {}
  }

  function getCloud() {
    var s = loadSettings();
    var base = CFG.CLOUD_LEADERBOARD || { provider: "local", endpointUrl: "", apiKey: "" };
    // 若使用者在管理面板明確填了有效的雲端網址才覆寫，避免本機舊的 local 設定蓋過 config.js 的全站雲端設定
    if (s.cloud && s.cloud.provider && s.cloud.provider !== "local" && trimSlash(s.cloud.endpointUrl)) {
      return Object.assign({}, base, s.cloud);
    }
    if (s.cloud && s.cloud.provider && !trimSlash(base.endpointUrl)) {
      return Object.assign({}, base, s.cloud);
    }
    return Object.assign({}, base);
  }

  // ---------------- 本機儲存 ----------------
  function readLocal() {
    try {
      var arr = JSON.parse(localStorage.getItem(KEY_ENTRIES) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeLocal(arr) {
    try { localStorage.setItem(KEY_ENTRIES, JSON.stringify(arr.slice(0, MAX_LOCAL_ENTRIES))); } catch (e) {}
  }

  function uid() {
    return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function sortEntries(arr) {
    return arr.slice().sort(function (a, b) {
      return (b.score - a.score) || (b.accuracy - a.accuracy) || (a.createdAt - b.createdAt);
    });
  }

  // ---------------- 雲端（Firebase RTDB / Google Apps Script） ----------------
  function trimSlash(u) { return String(u || "").trim().replace(/\/+$/, ""); }
  function fbUrl(path, override) {
    var c = override || getCloud();
    var url = trimSlash(c.endpointUrl) + "/" + path + ".json";
    if (c.apiKey) url += "?auth=" + encodeURIComponent(c.apiKey);
    return url;
  }

  function ensureOk(r) {
    if (!r.ok) {
      var msg = "HTTP " + r.status;
      if (r.status === 401 || r.status === 403) msg += "（權限被拒絕，請檢查 Firebase Rules 是否開啟讀寫）";
      if (r.status === 404) msg += "（找不到資料庫網址，請確認 endpointUrl）";
      throw new Error(msg);
    }
    return r;
  }

  function cloudFetch() {
    var c = getCloud();
    if (c.provider === "firebase") {
      return fetch(fbUrl("leaderboard"), { cache: "no-store" }).then(ensureOk).then(function (r) { return r.json(); }).then(function (obj) {
        var arr = [];
        if (obj && typeof obj === "object") {
          Object.keys(obj).forEach(function (k) {
            if (obj[k] && typeof obj[k] === "object") arr.push(Object.assign({ id: k }, obj[k]));
          });
        }
        return arr;
      });
    }
    if (c.provider === "gas") {
      return fetch(trimSlash(c.endpointUrl) + "?action=list", { cache: "no-store" }).then(ensureOk).then(function (r) { return r.json(); }).then(function (d) {
        return Array.isArray(d) ? d : (d && d.entries) || [];
      });
    }
    return Promise.resolve(readLocal());
  }

  function cloudWrite(op, payload) {
    var c = getCloud();
    if (c.provider === "firebase") {
      if (op === "submit") {
        return fetch(fbUrl("leaderboard/" + payload.entry.id), {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload.entry)
        }).then(ensureOk);
      }
      if (op === "delete") return fetch(fbUrl("leaderboard/" + payload.id), { method: "DELETE" }).then(ensureOk);
      if (op === "clear") return fetch(fbUrl("leaderboard"), { method: "DELETE" }).then(ensureOk);
      if (op === "rename") {
        var patchObj = { playerName: payload.name };
        if (payload.rankTag) patchObj.rankTag = payload.rankTag;
        if (payload.rankLevel) patchObj.rankLevel = payload.rankLevel;
        return fetch(fbUrl("leaderboard/" + payload.id), {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patchObj)
        }).then(ensureOk);
      }
      if (op === "saveBan") {
        return fetch(fbUrl("config/ban"), {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload.ban)
        }).then(ensureOk);
      }
    }
    if (c.provider === "gas") {
      var body = Object.assign({ action: op, adminKeyHash: payload.adminKeyHash || "" }, payload);
      return fetch(trimSlash(c.endpointUrl), {
        method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body)
      }).then(ensureOk);
    }
    return Promise.resolve();
  }

  function isCloud() { var p = getCloud().provider; return (p === "firebase" || p === "gas") && !!trimSlash(getCloud().endpointUrl); }

  function syncBanFromCloud() {
    var c = getCloud();
    if (c.provider !== "firebase" || !trimSlash(c.endpointUrl)) return Promise.resolve();
    return fetch(fbUrl("config/ban"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (ban) {
      if (ban && typeof ban === "object") {
        var s = loadSettings();
        s.bannedNames = Array.isArray(ban.bannedNames) ? ban.bannedNames : [];
        s.bannedKeywords = Array.isArray(ban.bannedKeywords) ? ban.bannedKeywords : [];
        saveSettings(s);
      }
    }).catch(function () {});
  }

  function pushBanToCloud() {
    if (!isCloud()) return Promise.resolve();
    var s = loadSettings();
    return cloudWrite("saveBan", {
      ban: { bannedNames: s.bannedNames, bannedKeywords: s.bannedKeywords },
      adminKeyHash: s.adminKeyHash || CFG.DEFAULT_ADMIN_KEY_HASH
    }).catch(function () {});
  }

  // ---------------- 名稱審查 ----------------
  function checkName(name) {
    var n = String(name || "").trim();
    if (!n) return { ok: false, reason: "請輸入玩家名稱" };
    if (n.length > 16) return { ok: false, reason: "名稱最多 16 個字" };
    var s = loadSettings();
    var low = n.toLowerCase();
    if (s.bannedNames.some(function (b) { return String(b).toLowerCase() === low; })) {
      return { ok: false, reason: "這個名稱已被管理員封鎖，請換一個" };
    }
    if (s.bannedKeywords.some(function (k) { return k && low.indexOf(String(k).toLowerCase()) !== -1; })) {
      return { ok: false, reason: "名稱含有不適當的字詞，請換一個" };
    }
    return { ok: true, name: n };
  }

  function maxTheoreticalScore(total, difficulty) {
    var sc = CFG.SCORING;
    var mult = sc.diffMultiplier[difficulty] || 1;
    var per = (sc.base + sc.maxComboBonus) * mult;
    return Math.ceil(per * total);
  }

  function flagReason(entry) {
    if (entry.avgMsPerQuestion != null && entry.avgMsPerQuestion < 900) return "平均每題不到 0.9 秒（疑似自動作答）";
    if (entry.score > maxTheoreticalScore(entry.totalCount, entry.difficulty)) return "分數超過理論最高分";
    return "";
  }

  // ---------------- API ----------------
  var LeaderboardManager = {
    sha256Hex: sha256Hex,
    checkName: checkName,
    isCloudEnabled: isCloud,
    getCloudSettings: getCloud,
    setCloudSettings: function (c) {
      var s = loadSettings();
      s.cloud = { provider: c.provider || "local", endpointUrl: trimSlash(c.endpointUrl), apiKey: String(c.apiKey || "").trim() };
      saveSettings(s);
    },

    testCloudConnection: function (override) {
      var c = override || getCloud();
      var url = trimSlash(c.endpointUrl);
      if (c.provider === "local") return Promise.resolve({ ok: true, message: "目前為本機排行榜模式（不需網路連線）" });
      if (!url) return Promise.resolve({ ok: false, message: "請先填入端點網址（endpointUrl）" });
      if (c.provider === "firebase") {
        return fetch(fbUrl("leaderboard", c), { cache: "no-store" }).then(ensureOk).then(function (r) { return r.json(); }).then(function (obj) {
          var n = obj && typeof obj === "object" ? Object.keys(obj).length : 0;
          return { ok: true, message: "連線成功！雲端目前有 " + n + " 筆紀錄。" };
        }).catch(function (err) {
          return { ok: false, message: "連線失敗：" + (err && err.message ? err.message : "網路或 CORS 錯誤") };
        });
      }
      if (c.provider === "gas") {
        return fetch(url + "?action=list", { cache: "no-store" }).then(ensureOk).then(function (r) { return r.json(); }).then(function (d) {
          var arr = Array.isArray(d) ? d : (d && d.entries) || [];
          return { ok: true, message: "連線成功！雲端目前有 " + arr.length + " 筆紀錄。" };
        }).catch(function (err) {
          return { ok: false, message: "連線失敗：" + (err && err.message ? err.message : "網路或 CORS 錯誤") };
        });
      }
      return Promise.resolve({ ok: false, message: "不支援的雲端類型" });
    },

    generateConfigSnippet: function (override) {
      var c = override || getCloud();
      return "  CLOUD_LEADERBOARD: {\n" +
        '    provider: "' + (c.provider || "local") + '",\n' +
        '    endpointUrl: "' + trimSlash(c.endpointUrl) + '",\n' +
        '    apiKey: "' + String(c.apiKey || "").trim() + '"\n' +
        "  }";
    },

    lastCloudError: null,

    fetchEntries: function () {
      var self = this;
      self.lastCloudError = null;
      if (!isCloud()) return Promise.resolve(sortEntries(readLocal()));
      return syncBanFromCloud().then(function () {
        return cloudFetch().then(function (arr) {
          var sorted = sortEntries(arr);
          writeLocal(sorted);
          return sorted;
        });
      }).catch(function (err) {
        self.lastCloudError = (err && err.message) ? err.message : "無法連線";
        return sortEntries(readLocal());
      });
    },

    submitEntry: function (entry) {
      var self = this;
      var prep = isCloud() ? syncBanFromCloud() : Promise.resolve();
      return prep.then(function () {
        var chk = checkName(entry.playerName);
        if (!chk.ok) return Promise.reject(new Error(chk.reason));
        var e = Object.assign({}, entry, { id: uid(), ownerId: getDeviceId(), playerName: chk.name, createdAt: Date.now() });
        e.flaggedReason = flagReason(e);
        addMyId(e.id);
        var all = readLocal();
        all.push(e);
        writeLocal(sortEntries(all));
        if (isCloud()) {
          return cloudWrite("submit", { entry: e }).then(function () {
            e._cloudSynced = true;
            return e;
          }).catch(function (err) {
            e._cloudSynced = false;
            e._cloudError = err && err.message ? err.message : "雲端寫入失敗";
            return e;
          });
        }
        return e;
      });
    },

    deleteEntry: function (id) {
      writeLocal(readLocal().filter(function (e) { return e.id !== id; }));
      if (isCloud()) return cloudWrite("delete", { id: id, adminKeyHash: this._adminHash() }).catch(function () {});
      return Promise.resolve();
    },

    kickPlayer: function (playerName, alsoBan) {
      var low = String(playerName).toLowerCase();
      var self = this;
      return this.fetchEntries().then(function (all) {
        var removed = all.filter(function (e) { return String(e.playerName).toLowerCase() === low; });
        var remaining = all.filter(function (e) { return String(e.playerName).toLowerCase() !== low; });
        writeLocal(remaining);
        if (alsoBan) self.addBannedName(playerName);
        var ps = isCloud() ? removed.map(function (e) {
          return cloudWrite("delete", { id: e.id, adminKeyHash: self._adminHash() }).catch(function () {});
        }) : [];
        return Promise.all(ps).then(function () { return removed.length; });
      });
    },

    getDeviceId: getDeviceId,
    isMyEntry: isMyEntry,

    renameEntry: function (id, newName, extra) {
      var clean = String(newName).trim().slice(0, 16);
      var all = readLocal();
      all.forEach(function (e) {
        if (e.id === id) {
          e.playerName = clean;
          if (extra && extra.rankTag) e.rankTag = extra.rankTag;
          if (extra && extra.rankLevel) e.rankLevel = extra.rankLevel;
        }
      });
      writeLocal(all);
      if (isCloud()) {
        return cloudWrite("rename", {
          id: id, name: clean,
          rankTag: extra && extra.rankTag,
          rankLevel: extra && extra.rankLevel,
          adminKeyHash: this._adminHash()
        }).catch(function () {});
      }
      return Promise.resolve();
    },

    renameMyEntry: function (id, newName, extra) {
      var self = this;
      var prep = isCloud() ? syncBanFromCloud() : Promise.resolve();
      return prep.then(function () {
        var chk = checkName(newName);
        if (!chk.ok) return Promise.reject(new Error(chk.reason));
        return self.renameEntry(id, chk.name, extra).then(function () {
          return { ok: true, name: chk.name };
        });
      });
    },

    renameAllMyEntries: function (newName, extra) {
      var self = this;
      var prep = isCloud() ? syncBanFromCloud() : Promise.resolve();
      return prep.then(function () {
        var chk = checkName(newName);
        if (!chk.ok) return Promise.reject(new Error(chk.reason));
        return self.fetchEntries().then(function (all) {
          var mine = all.filter(isMyEntry);
          if (!mine.length) return { ok: true, count: 0, name: chk.name };
          var ps = mine.map(function (e) { return self.renameEntry(e.id, chk.name, extra); });
          return Promise.all(ps).then(function () {
            return { ok: true, count: mine.length, name: chk.name };
          });
        });
      });
    },

    clearAllEntries: function () {
      writeLocal([]);
      if (isCloud()) return cloudWrite("clear", { adminKeyHash: this._adminHash() }).catch(function () {});
      return Promise.resolve();
    },

    // ---- 管理者 ----
    _adminHash: function () {
      return loadSettings().adminKeyHash || CFG.DEFAULT_ADMIN_KEY_HASH;
    },
    verifyAdminKey: function (plain) {
      return sha256Hex(String(plain || "").trim()) === this._adminHash();
    },
    getAdminName: function () { return loadSettings().adminName; },
    setAdminName: function (name) {
      var n = String(name || "").trim().slice(0, 16);
      if (!n) return false;
      var s = loadSettings(); s.adminName = n; saveSettings(s); return true;
    },
    changeAdminKey: function (newPlain) {
      var k = String(newPlain || "").trim();
      if (k.length < 4) return false;
      var s = loadSettings(); s.adminKeyHash = sha256Hex(k); saveSettings(s); return true;
    },
    resetAdminKeyToDefault: function () {
      var s = loadSettings(); s.adminKeyHash = ""; saveSettings(s);
    },
    getBanConfig: function () {
      var s = loadSettings();
      return { bannedNames: s.bannedNames.slice(), bannedKeywords: s.bannedKeywords.slice() };
    },
    addBannedName: function (n) {
      n = String(n || "").trim(); if (!n) return;
      var s = loadSettings();
      if (!s.bannedNames.some(function (b) { return b.toLowerCase() === n.toLowerCase(); })) s.bannedNames.push(n);
      saveSettings(s);
      pushBanToCloud();
    },
    removeBannedName: function (n) {
      var s = loadSettings();
      s.bannedNames = s.bannedNames.filter(function (b) { return b.toLowerCase() !== String(n).toLowerCase(); });
      saveSettings(s);
      pushBanToCloud();
    },
    addBannedKeyword: function (k) {
      k = String(k || "").trim(); if (!k) return;
      var s = loadSettings();
      if (!s.bannedKeywords.some(function (b) { return b.toLowerCase() === k.toLowerCase(); })) s.bannedKeywords.push(k);
      saveSettings(s);
      pushBanToCloud();
    },
    removeBannedKeyword: function (k) {
      var s = loadSettings();
      s.bannedKeywords = s.bannedKeywords.filter(function (b) { return b.toLowerCase() !== String(k).toLowerCase(); });
      saveSettings(s);
      pushBanToCloud();
    },
    exportJson: function () {
      return JSON.stringify({ entries: readLocal(), ban: this.getBanConfig() }, null, 2);
    },
    importJson: function (str) {
      var d = JSON.parse(str);
      if (!d || !Array.isArray(d.entries)) throw new Error("格式錯誤：找不到 entries");
      writeLocal(sortEntries(d.entries));
      if (d.ban) {
        var s = loadSettings();
        s.bannedNames = Array.isArray(d.ban.bannedNames) ? d.ban.bannedNames : s.bannedNames;
        s.bannedKeywords = Array.isArray(d.ban.bannedKeywords) ? d.ban.bannedKeywords : s.bannedKeywords;
        saveSettings(s);
        pushBanToCloud();
      }
      return d.entries.length;
    }
  };

  window.LeaderboardManager = LeaderboardManager;
})();
