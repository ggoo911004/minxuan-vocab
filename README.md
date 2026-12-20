# 旻軒的英文單字練習室 `v1.0.4`

純靜態前端（HTML / CSS / JS）復古街機風英文單字拼字練習網頁遊戲，內建 **4,500 字零重複字庫**，免建置工具，雙擊 `index.html` 或推上 GitHub Pages 即可遊玩。

## v1.0.4 更新亮點

- **✏️ 答錯強制重打訂正（預設開啟，可在設定中自由開關）**：答錯或跳過後，必須照著正確拼字完整重打一次按 `Enter` 才能進下一題，上方字格同步顯示引導輪廓（打對亮綠、打錯亮紅），大幅強化拼字記憶！
- **🔍 超高對比訂正對照區**：放大字體以方塊逐字對照「你的拼法 vs 正確拼字」，一眼看出哪個字母拼錯（紅底白字）、漏打（黃色虛線 `?`）或多打（刪除線）。
- **🌐 跨裝置雲端排行榜完整修復（Firebase Realtime Database）**：修復雲端跨裝置踢除玩家、清空榜單與同步封鎖名單，管理員面板新增「🔌 測試連線」與「📋 複製 config.js」按鈕。
- **🏆 排行榜操作優化**：輸入玩家名稱按 `Enter` 直接上傳、上傳後自動顯示最新紀錄，未達上榜條件時清楚提示原因。

## 內建字庫總覽（共 4,500 字，全站零重複）

| 分組 | 分級 | 字數 | 資料檔 |
| --- | --- | --- | --- |
| 國中會考 | 國一基礎／國二進階／國三會考 | 400 × 3 = 1,200 字 | `data/jh1.js`～`jh3.js` |
| 高中學測 | 高一核心／高二學測／高三衝刺 | 600 × 3 = 1,800 字 | `data/hs1.js`～`hs3.js` |
| 多益 TOEIC | 綠證 550+／藍證 750+／金證 860+ | 400 × 3 = 1,200 字 | `data/toeic1.js`～`toeic3.js` |
| 專業領域 | 半導體製程專區 | 300 字 | `data/semi.js` |

---

## 3 分鐘啟用「跨手機／朋友共用」免費 Firebase 雲端排行榜

GitHub Pages 本身沒有後端資料庫，預設為「本機模式（只存在自己這台裝置）」。只要照下面步驟建立免費的 Firebase Realtime Database 並把網址填進 `config.js`，所有手機、電腦與朋友打開網址就會自動共用同一張即時排行榜！

1. **建立免費 Firebase 專案**
   - 用 Google 帳號登入 [Firebase Console](https://console.firebase.google.com/) → 點 **建立專案**（例如命名 `minxuan-vocab`）→ Google Analytics 可關閉 → 建立完成。
2. **開啟 Realtime Database**
   - 左側選單點 **建構 (Build) → Realtime Database** → 點 **建立資料庫**。
   - 地區選 **新加坡 (`asia-southeast1`)**（台灣連線最快），安全性規則先選 **以測試模式啟動** → 啟用。
3. **設定讀寫規則（避免 30 天後過期）**
   - 點上方 **規則 (Rules)** 分頁，貼上以下規則後點 **發布 (Publish)**：
     ```json
     {
       "rules": {
         "leaderboard": {
           ".read": true,
           ".write": true
         },
         "config": {
           ".read": true,
           ".write": true
         }
       }
     }
     ```
4. **複製資料庫網址並填入 `config.js`**
   - 切回 **資料 (Data)** 分頁，複製最上方網址（例如 `https://minxuan-vocab-default-rtdb.asia-southeast1.firebasedatabase.app`）。
   - 打開本機的 `config.js`，修改最下方的 `CLOUD_LEADERBOARD`：
     ```js
     CLOUD_LEADERBOARD: {
       provider: "firebase",
       endpointUrl: "https://你的資料庫網址.firebasedatabase.app",
       apiKey: ""
     }
     ```
   - 也可先在遊戲中開啟管理者面板（連點標題 5 下，預設金鑰 `minxuan-admin`）貼上網址點 **「🔌 測試連線」** 確認顯示綠色 ✅！
5. **用 GitHub Desktop 推上 GitHub** → 之後所有人打開你的網站就自動連上同一張雲端排行榜（管理員踢人與封鎖名單也會跨裝置即時同步！）。

---

## 用 GitHub Desktop 上傳 `v1.0.4` 更新步驟

1. **把更新後的檔案複製到你的 GitHub 專案資料夾**
   - 打開 **GitHub Desktop** → 確認左上角 `Current repository` 是你的單字練習專案 → 點中間的 **`Show in Explorer`** 打開該資料夾。
   - 把本機 `c:\Users\User\Documents\英文\英文互動練習\單字練習\` 裡**全部檔案與 `data` 資料夾**複製貼上進去，選 **「取代目的地中的檔案」**。
   - 確認最外層直接看得到 `index.html`、`app.js`、`config.js`、`leaderboard.js`、`styles.css` 與 `data` 資料夾。
2. **提交變更（Commit）**
   - 切回 **GitHub Desktop**，左側 **Changes** 會列出這次修改的檔案。
   - 左下角 **Summary** 欄輸入：`v1.0.4: 答錯強制重打訂正、高對比訂正視覺與雲端排行榜修復`。
   - 點擊藍色按鈕 **`Commit to main`**。
3. **推送上線（Push）**
   - 點擊最上方橫條的 **`Push origin`**。
   - 等待約 1～2 分鐘，打開你的 GitHub Pages 網址按 **`Ctrl + Shift + R`** 強制重新整理，看到右上角出現 **`v1.0.4`** 就更新完成！

## 快捷鍵

| 快捷鍵 | 功能 |
| --- | --- |
| 直接打字 或 `/` | 自動聚焦輸入框並開始輸入（免滑鼠點擊） |
| `Enter` | 送出答案／確認訂正／答完進下一題 |
| `Alt + H` | 求救提示（多揭開 1 個字母） |
| `Alt + S` | 朗讀目前單字 |
| `Alt + N` | 跳過本題 |
| `Ctrl + Shift + M` | 開啟管理者後門驗證視窗（或 3 秒內連點標題 5 下） |
