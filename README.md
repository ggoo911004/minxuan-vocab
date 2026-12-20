# 旻軒的英文單字練習室 `v1.1.0`

純靜態前端（HTML / CSS / JS）復古街機風英文單字遊戲，內建 **4,500 字零重複字庫** 與 **60 FPS 賽博霓虹橫向射擊模式**，免建置工具，雙擊 `index.html` 或推上 GitHub Pages 即可遊玩。

## v1.1.0 更新亮點

- **🔫 全新主模式「街機射擊（CYBER RUNNER）」**：設為預設首頁獨立分頁（原模式保留為「📝 經典練習」），共用全站 4,500 字庫、錯題本與 Firebase 雲端排行榜。
- **⚡ 賽博霓虹橫向戰場**：支援「🎯 關卡闖關（打倒關底魔王）」與「♾️ 無盡生存（多區波次換色衝高分）」及三段敵速（悠閒／標準／極速），敵人逼近時間依單字長度自動放寬。
- **🔥 連擊武器進化＋EMP 大招＋隨機戰利品**：
  - 3 連擊升級 **LV.2 雙管雷射**、6 連擊進入 **LV.3 OVERDRIVE 過載巨砲**（對 BOSS 雙倍傷害）
  - 每命中 5 題發動 **⚡ EMP 脈衝（`Alt+Q`）**：凍結敵人 6 秒並自動揭開 2 個字母
  - 打爆敵人隨機掉落 **❤️補血／🛡️能量護盾／⏱️時間緩速／⚡雙倍火力**，衝刺自動磁吸撿取
- **🛡️ 撞擊反擊訂正**：拼錯只算卡彈（敵人微加速，可趁機修正），真的撞到扣血時時間暫停並顯示雙排紅標對照，重打正確拼字發射「反擊砲」繼續衝刺！
- **🏆 雲端排行榜優化**：已內建 Firebase 雲端同步、新增「🔫 街機射擊」獨立排行篩選，並修正手機瀏覽器快取問題。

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

## 用 GitHub Desktop 上傳 `v1.1.0` 更新步驟

1. **把更新後的檔案複製到你的 GitHub 專案資料夾**
   - 打開 **GitHub Desktop** → 確認左上角 `Current repository` 是你的單字練習專案 → 點中間的 **`Show in Explorer`** 打開該資料夾。
   - 把本機 `c:\Users\User\Documents\英文\英文互動練習\單字練習\` 裡**全部檔案（含新增的 `arcade.js` 與 `data` 資料夾）**複製貼上進去，選 **「取代目的地中的檔案」**。
   - 確認最外層直接看得到 `index.html`、`app.js`、`arcade.js`、`config.js`、`leaderboard.js`、`styles.css` 與 `data` 資料夾。
2. **提交變更（Commit）**
   - 切回 **GitHub Desktop**，左側 **Changes** 會列出這次修改與新增的檔案。
   - 左下角 **Summary** 欄輸入：`v1.1.0: 新增賽博霓虹街機射擊主模式與 Firebase 雲端排行榜`。
   - 點擊藍色按鈕 **`Commit to main`**。
3. **推送上線（Push）**
   - 點擊最上方橫條的 **`Push origin`**。
   - 等待約 1～2 分鐘，打開你的 GitHub Pages 網址，看到右上角出現 **`v1.1.0`** 且預設進入 **「🔫 街機射擊」** 就更新完成！

## 快捷鍵

| 快捷鍵 | 功能 |
| --- | --- |
| 直接打字 或 `/` | 自動聚焦輸入框並開始輸入（免滑鼠點擊） |
| `Enter` | 開火／送出答案／確認訂正／下一題 |
| `Alt + Q` | （街機射擊）集滿能量發動 ⚡ EMP 脈衝（凍結 6 秒＋送 2 提示） |
| `Alt + H` | 雷達／求救提示（多揭開 1 個字母） |
| `Alt + S` | 朗讀目前單字 |
| `Alt + N` | （經典練習）跳過本題 |
| `Esc` | （街機射擊）暫停／繼續戰鬥 |
| `Ctrl + Shift + M` | 開啟管理者後門驗證視窗（或 3 秒內連點標題 5 下） |
