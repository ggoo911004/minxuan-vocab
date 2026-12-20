/* 旻軒的英文單字練習室 - 全域設定 */
window.APP_CONFIG = {
  APP_TITLE: "旻軒的英文單字練習室",
  VERSION: "1.0.4",
  CHANGELOG: [
    {
      version: "1.0.4",
      date: "2026-12-20",
      items: [
        "全面升級答錯訂正視覺：上下雙排對齊字格——上排保留你原本的作答並以紅底標出錯字／漏字／多字與錯格數，下排即時顯示正確拼字與訂正輸入",
        "新增「答錯強制重打訂正」功能（預設開啟，可在設定切換）：答錯或跳過後須照著下排正確拼字完整重打一次才可進入下一題",
        "徹底修復跨裝置雲端排行榜（Firebase）同步：支援跨裝置踢除玩家、清空榜單與同步封鎖名單，管理面板新增「測試雲端連線」與「一鍵複製 config.js」",
        "優化排行榜上榜流程：輸入名稱按 Enter 即可上傳、上傳後自動顯示最新紀錄，未達上榜條件時顯示明確說明"
      ]
    },
    {
      version: "1.0.3",
      date: "2026-12-20",
      items: [
        "新增「多益 TOEIC」1,200 字三大分級：綠證 550+（400 字）、藍證 750+（400 字）、金證 860+（400 字），全站零重複",
        "新增「半導體製程專區」300 字（涵蓋黃光／蝕刻／薄膜／擴散／CMP、無塵室機台、良率量測與後段封測），總字庫突破 4,500 字",
        "新增完整「錯題重置」功能：支援一鍵清空全部錯題、只重置目前篩選內錯題、單筆移出錯題本（保留各級精熟進度與最高分）",
        "頂部「錯題本」統計卡改為可點擊直達錯題清單，管理複習更順手",
        "每日挑戰與排行榜同步新增「多益 TOEIC」與「半導體製程」篩選，並擴充商務與半導體專業同義詞庫"
      ]
    },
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
  // 跨裝置雲端排行榜設定：
  // 預設 provider 為 "local"（僅存於本機瀏覽器）。
  // 想讓所有手機與電腦共用排行榜，請建立免費 Firebase Realtime Database 後：
  // 把 provider 改成 "firebase"，並將資料庫網址填入 endpointUrl（例如 "https://your-app-default-rtdb.asia-southeast1.firebasedatabase.app"）
  CLOUD_LEADERBOARD: {
    provider: "firebase",
    endpointUrl: "https://minxuan-vocab-default-rtdb.asia-southeast1.firebasedatabase.app",
    apiKey: ""
  }
};
