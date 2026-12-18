/* 旻軒的英文單字練習室 - 全域設定 */
window.APP_CONFIG = {
  APP_TITLE: "旻軒的英文單字練習室",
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
    hintPenaltyRate: 0.3,
  },
  // provider: "local" | "firebase" | "gas"
  CLOUD_LEADERBOARD: {
    provider: "local",
    endpointUrl: "",
    apiKey: "",
  },
};
