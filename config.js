/* 旻軒的英文單字練習室 - 全域設定 */
window.APP_CONFIG = {
  APP_TITLE: "旻軒的英文單字練習室",
  VERSION: "1.0.2",
  CHANGELOG: [
    {
      version: "1.0.2",
      date: "2026-12-18",
      items: [
        "新增台灣高中單字 1,800 字（高一 600／高二 600／高三 600，總字庫升級至 3,000 字）",
        "分級區改為學制群組（國中會考／高中學測／自訂擴充），支援一鍵全選與精熟進度條",
        "新增「📅 每日挑戰」固定 15 題同題競技模式，排行榜支援依學制／每日挑戰篩選",
        "大幅擴充高中同義字群組，答題回饋區同步顯示相關同義字幫助串連記憶",
        "新增「出題自動朗讀」與語速切換（正常 0.9x／慢速 0.7x），並徹底修復偶發無聲音問題",
        "優化鍵盤手感：遊戲中直接打字或按 / 鍵即自動聚焦輸入框，答完按 Enter 直接下一題"
      ]
    },
    {
      version: "1.0.0",
      date: "2026-12-18",
      items: [
        "初版上線：復古街機風單字練習室，內建國中 1,200 字（國一／國二／國三）",
        "支援三種難度（簡單／中等／困難）、智慧同義字判定、闖關與無盡模式",
        "內建字彙庫多選清單、自建單字與 CSV 匯入匯出、8-bit 音效、本機／雲端排行榜與管理者後門"
      ]
    }
  ],
  STORAGE_PREFIX: "minxuan_vocab_arcade_v1_",
  DEFAULT_ADMIN_NAME: "旻軒管理員",
  // 預設金鑰 minxuan-admin 的 SHA-256（登入後可在管理面板更改）
  DEFAULT_ADMIN_KEY_HASH:
    "4f277e9178cf808873ee72fc0734494f4f317a1d2f89b9d097751b591f6aa8a2",
  SCORING: {
    base: 100,
    comboStep: 20,
    maxComboBonus: 200,
    diffMultiplier: { easy: 1.0, medium: 1.3, hard: 1.7 },
    hintPenaltyRate: 0.3
  },
  DAILY_COUNT: 15,
  // provider: "local" | "firebase" | "gas"
  CLOUD_LEADERBOARD: {
    provider: "local",
    endpointUrl: "",
    apiKey: ""
  }
};
