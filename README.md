# 旻軒的英文單字練習室

純靜態前端（HTML / CSS / JS）復古街機風英文單字拼字練習網頁遊戲，免建置工具，直接雙擊 `index.html` 或推送到 GitHub Pages 即可遊玩。

## 功能特色

- **雙遊戲模式**
  - **⚔️ 闖關挑戰**：可選每回合 10 / 20 / 30 題，依難度倍率計分、Combo 連擊加分、星級評價（1～3 ★）與過關彩帶動畫，完賽後可自訂玩家名稱上傳排行榜。
  - **♾️ 無盡練習**：專注刷題背單字，自動將答錯或跳過的單字收入錯題本，支援「只練錯題本」。
- **三種底線提示難度**
  - **簡單（頭尾＋隨機中間）**：例如 `a _ p _ e`（短單字仍保留至少 1 格空白）。
  - **中等（頭尾提示）**：例如 `a _ _ _ e`。
  - **困難（純底線字數）**：例如 `_ _ _ _ _`。
- **完整拼字＋字格即時同步**：題目顯示詞性、中文釋義、字數與上方霓虹字母格；作答時順手拼出完整英文單字，上方字格即時同步回饋。
- **智慧同義字判定**
  - 輸入的同義字若與本題詞性、字數及已顯示提示字母完全吻合，直接判對並顯示原目標單字。
  - 若為字數或提示字母不符的同義字，系統不扣分、不斷 Combo，友善提示並給予免費重試機會。
- **國中 1200 字分級＋三合一多選自定義**
  - 內建台灣國中 108 課綱三大分級：**國一基礎（400 字）**、**國二進階（400 字）**、**國三會考（400 字）**，共 1,200 字，涵蓋 12 大主題。
  - 可複選分級、主題與詞性，可在字彙庫手動勾選單字並儲存具名自訂清單（如段考範圍），亦支援自建單字與 CSV 匯入／匯出。
  - 預留 **高中核心（`hs`）** 與 **多益 TOEIC（`toeic`）** 擴充槽位。
- **復古 8-bit 音效、發音朗讀與本機存檔**
  - 內建 Web Audio 合成 8-bit 音效（附靜音開關）與 Web Speech API 美式英文朗讀（`Alt+S` 或答完自動朗讀）。
  - 學習統計、錯題本、自訂清單、自建單字與排行榜皆自動儲存於瀏覽器 `localStorage`。
- **雙軌排行榜與管理者後門**
  - 預設使用本機排行榜，離線與 GitHub Pages 立即可用，並預留 Firebase Realtime Database／Google Apps Script 雲端連線設定。

## 快捷鍵

| 快捷鍵 | 功能 |
| --- | --- |
| `Enter` | 送出答案／進下一題 |
| `Alt + H` | 求救提示（多揭開 1 個字母） |
| `Alt + S` | 朗讀目前單字 |
| `Alt + N` | 跳過本題 |
| `Ctrl + Shift + M` | 開啟管理者後門驗證視窗 |

## 部署到 GitHub Pages

1. 將整個 `單字練習` 資料夾內容推送到你的 GitHub Repository。
2. 前往 Repository 的 **Settings → Pages**。
3. **Source** 選擇 **Deploy from a branch**，選取 `main` 分支與對應資料夾（根目錄或 `/docs`），按下 **Save**。
4. 等待 1～2 分鐘即可透過 `https://<你的帳號>.github.io/<repo名稱>/` 開啟遊玩。

## 擴充「高中核心」或「多益 TOEIC」字庫

字庫採模組化註冊設計，日後新增步驟如下：

1. 在 `data/` 新增 `hs.js`（或 `toeic.js`），格式比照 `data/jh1.js`：
   ```js
   (function () {
     VocabRegistry.registerLevelWords("hs", [
       ["abandon", "v.", "放棄；遺棄", "動作行為"],
       ["abstract", "adj.", "抽象的", "形容描述"]
     ]);
   })();
   ```
2. 在 `data/levels.js` 將對應分級的 `status` 由 `"coming_soon"` 改為 `"active"`。
3. 在 `index.html` 底部的 `<script>` 區塊加入 `<script defer src="data/hs.js"></script>`（放在 `data/levels.js` 之後、`app.js` 之前）。

## 管理者後門使用說明

- **觸發方式**：在 3 秒內連續點擊左上角主標題「**旻軒的英文單字練習室**」 **5 下**，或直接按鍵盤 `Ctrl + Shift + M`。
- **預設金鑰**：`minxuan-admin`（以 SHA-256 雜湊驗證）。
- **管理功能**：
  - 自訂管理者顯示名稱、更改或還原金鑰。
  - 在排行榜刪除單筆異常紀錄、強制修改不雅名稱、一鍵踢除作弊／違規玩家並加入封鎖名單。
  - 管理「封鎖名稱」與「禁用字詞」清單，阻止違規玩家再次上榜。
  - 系統會自動標記平均作答時間異常（`< 0.9 秒/題`）或分數超標的紀錄（僅管理員可見 ⚠️ 標記）。
  - 匯出／匯入排行榜 JSON 備份，或切換為雲端排行榜。

## 升級為跨裝置雲端排行榜（選用）

預設 `provider` 為 `"local"`（僅存於當前瀏覽器）。若想讓不同手機／電腦的玩家共用同一份排行榜，可在 `config.js` 的 `CLOUD_LEADERBOARD` 或直接在管理者面板中設定：

- **Firebase Realtime Database**：
  - `provider` 設為 `"firebase"`
  - `endpointUrl` 填入資料庫網址（如 `https://<your-project>-default-rtdb.firebaseio.com`）
- **Google Apps Script（搭配 Google Sheets）**：
  - `provider` 設為 `"gas"`
  - `endpointUrl` 填入部署後的 Web App URL（接收 `GET ?action=list` 與 `POST` JSON `{ action: "submit" | "delete" | "rename", ... }`）
