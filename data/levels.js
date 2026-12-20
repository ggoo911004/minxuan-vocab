/* 字彙分級註冊表（v1.0.3：國中 1200 + 高中 1800 + 多益 1200 + 半導體製程 300 = 4500 字） */
(function () {
  "use strict";

  var GROUPS = [
    { id: "jh", name: "國中會考 1,200 字", selectable: true },
    { id: "hs", name: "高中學測 1,800 字", selectable: true },
    { id: "toeic", name: "多益 TOEIC 1,200 字", selectable: true },
    { id: "pro", name: "專業領域專區", selectable: true },
    { id: "other", name: "自訂字庫", selectable: false }
  ];

  var LEVELS = [
    { id: "jh1", name: "國一基礎", badge: "JH1", groupId: "jh", group: "國中會考 1,200 字", status: "active", color: "#39ff14", description: "七年級核心生活字彙" },
    { id: "jh2", name: "國二進階", badge: "JH2", groupId: "jh", group: "國中會考 1,200 字", status: "active", color: "#00f0ff", description: "八年級情境與常用字彙" },
    { id: "jh3", name: "國三會考", badge: "JH3", groupId: "jh", group: "國中會考 1,200 字", status: "active", color: "#ff2e97", description: "九年級會考關鍵與抽象字彙" },
    { id: "hs1", name: "高一核心", badge: "HS1", groupId: "hs", group: "高中學測 1,800 字", status: "active", color: "#ffd300", description: "大考中心 Level 3 高中銜接核心" },
    { id: "hs2", name: "高二學測", badge: "HS2", groupId: "hs", group: "高中學測 1,800 字", status: "active", color: "#ff7b00", description: "大考中心 Level 4 學測高頻字彙" },
    { id: "hs3", name: "高三衝刺", badge: "HS3", groupId: "hs", group: "高中學測 1,800 字", status: "active", color: "#b967ff", description: "大考中心 Level 5–6 進階與分科字彙" },
    { id: "toeic1", name: "多益綠證 550+", badge: "T550", groupId: "toeic", group: "多益 TOEIC 1,200 字", status: "active", color: "#2ec4b6", description: "職場日常、書信、預約與商旅基礎" },
    { id: "toeic2", name: "多益藍證 750+", badge: "T750", groupId: "toeic", group: "多益 TOEIC 1,200 字", status: "active", color: "#3a86ff", description: "會議簡報、財務採購、人資與行銷核心" },
    { id: "toeic3", name: "多益金證 860+", badge: "T860", groupId: "toeic", group: "多益 TOEIC 1,200 字", status: "active", color: "#ffbe0b", description: "高階商務合約、法務經濟與供應鏈衝刺" },
    { id: "semi", name: "半導體製程", badge: "SEMI", groupId: "pro", group: "專業領域專區", status: "active", color: "#00f5d4", description: "黃光／蝕刻／薄膜／擴散／CMP、良率與封測" },
    { id: "custom", name: "我的自建單字", badge: "MY", groupId: "other", group: "自訂字庫", status: "active", color: "#ff9f1c", description: "自己新增或 CSV 匯入的單字" }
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
    GROUPS: GROUPS,
    LEVELS: LEVELS,
    TOPICS: TOPICS,
    POS_LIST: POS_LIST,
    registerLevelWords: registerLevelWords,
    getAllBuiltInWords: function () { return builtInWords.slice(); },
    getLevels: function () { return LEVELS.slice(); },
    getLevelsByGroup: function (groupId) {
      return LEVELS.filter(function (l) { return l.groupId === groupId && l.status === "active"; });
    },
    getLevelById: function (id) {
      for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
      return null;
    }
  };
})();
