/* 字彙分級註冊表：新增高中 / 多益時，只需新增 data/hs.js 或 data/toeic.js，
   呼叫 VocabRegistry.registerLevelWords("hs", rows) 並把 status 改成 "active" 即可。 */
(function () {
  "use strict";

  var LEVELS = [
    { id: "jh1", name: "國一基礎", badge: "JH1", group: "國中會考 1200 字", status: "active", color: "#39ff14", description: "七年級核心生活字彙" },
    { id: "jh2", name: "國二進階", badge: "JH2", group: "國中會考 1200 字", status: "active", color: "#00f0ff", description: "八年級情境與常用字彙" },
    { id: "jh3", name: "國三會考", badge: "JH3", group: "國中會考 1200 字", status: "active", color: "#ff2e97", description: "九年級會考關鍵與抽象字彙" },
    { id: "custom", name: "我的自建單字", badge: "MY", group: "自訂字庫", status: "active", color: "#ff9f1c", description: "自己新增或 CSV 匯入的單字" },
    { id: "hs", name: "高中核心", badge: "HS", group: "進階擴充（預留）", status: "coming_soon", color: "#ffd300", description: "學測 4500 / 7000 字彙（即將推出）" },
    { id: "toeic", name: "多益 TOEIC", badge: "TOEIC", group: "進階擴充（預留）", status: "coming_soon", color: "#b967ff", description: "商務與職場高頻字彙（即將推出）" }
  ];

  var TOPICS = ["人物家庭", "校園學習", "飲食日常", "生活物品", "地點交通", "自然天氣", "動作行為", "形容描述", "時間數字", "身體健康", "休閒娛樂", "社會科技"];
  var POS_LIST = ["n.", "v.", "adj.", "adv.", "prep.", "conj.", "pron.", "aux.", "int."];

  var builtInWords = [];

  function registerLevelWords(levelId, rows) {
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      builtInWords.push({
        id: levelId + ":" + String(r[0]).toLowerCase() + ":" + r[1],
        word: r[0],
        pos: r[1],
        meaning: r[2],
        topic: r[3],
        level: levelId,
        synonyms: (r[4] || []).map(function (s) { return String(s).toLowerCase(); }),
        custom: false
      });
    }
  }

  window.VocabRegistry = {
    LEVELS: LEVELS,
    TOPICS: TOPICS,
    POS_LIST: POS_LIST,
    registerLevelWords: registerLevelWords,
    getAllBuiltInWords: function () { return builtInWords.slice(); },
    getLevels: function () { return LEVELS.slice(); },
    getLevelById: function (id) {
      for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
      return null;
    }
  };
})();
