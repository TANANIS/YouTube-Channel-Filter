# V1 驗收紀錄

執行環境為 Windows、Edge Chromium 158.0.4370.45、Node 24.19.0 與 Playwright Core 1.65.1。瀏覽器測試載入實際發行目錄，使用隔離的設定檔。測試工具位於發行目錄外。

## YouTube 正式站

- 未登入首頁顯示「輸入搜尋字詞，開始使用 YouTube」，當次沒有推薦列。個人化首頁待人工驗收。
- 播放頁以影片 jNQXAC9IVRw 進入，右欄出現 yt-lockup-view-model。縮圖為 a.ytLockupViewModelContentImage，作者來自對應影片的 decoratedAvatarViewModel 作者端點。已實際點擊封鎖並復原，核對永久 ID 及 Handle、卡片隱藏、網址維持、播放器元素仍存在。實測按鈕落在縮圖內，右緣距縮圖右緣 43 px。
- 搜尋 nasa 出現 ytd-video-renderer 與 ytd-thumbnail，從 renderer 的 ownerText 作者連結取得 ID 及 Handle。已實際封鎖及復原，確認縮圖內位置與頁面維持。多次測試中亦取得 NASA 的頻道 ID UCLA_DiR1FfKNvjuUpBHmylQ。
- 真站登入訂閱頁、個人化首頁、各種 Shorts 卡片、Chrome 瀏覽器與其他 A/B 版型仍待驗收。不同尺寸下的原生浮動控制項及鍵盤焦點外觀仍需實機目視。播放器測試確認節點未被隱藏或更換，未量測音訊與播放連續性。

## 案例與證據

| 案例 | 已執行的驗證 |
|---|---|
| T01 首頁同頻道整卡隱藏 | Edge 首頁 DOM 樣本以鍵盤封鎖，一次隱藏兩張卡片；其他頻道補上第一個 Grid 位置。正式首頁待驗。 |
| T02 右欄封鎖 | 正式站右欄實際點擊並還原。 |
| T03、T04 重新整理及重啟 | 樣本頁重載，再完整關閉 Edge 並以原測試設定檔重開，封鎖仍有效。 |
| T05、T06 動態載入及導航 | 樣本中追加推薦，SPA 切換訂閱路徑並返回，確認隱藏狀態。真站長時間捲動待驗。 |
| T07、T08 身分及改名 | 樣本的同名不同 ID 可區分；純邏輯驗證永久 ID 可在 Handle 更新及缺少 Handle 時比對，名稱不參與身分比對。 |
| T09、T10 重複與解除 | 重複新增只有一筆。從 Popup 解除可恢復另一分頁的卡片。 |
| T11、T12 復原及同步 | 實站復原；雙分頁樣本實際觀察雙向狀態變更。純邏輯驗證舊復原 token 無法移除後來重建的封鎖。 |
| T13 併發寫入 | 純邏輯以同一派送器並行送入不同頻道操作，核對兩筆紀錄均存在。 |
| T14、T15 暫停與啟用 | Popup 操作總開關，另一分頁恢復顯示並重新套用封鎖。 |
| T16、T17 匯入匯出 | 瀏覽器實際下載 JSON、解除後匯回，以無效檔再次匯入，原有紀錄保留。純邏輯另測不支援版本、無效識別、重複與往返。 |
| T18、T19 解析失敗及重複異動 | 移除作者連結後點擊出現提示；連續加入 20 個節點後僅有一個按鈕。 |
| T20 直接開啟影片 | 實站播放網址、播放器與右欄封鎖動作可共存。 |
| T21 卡片重用 | 樣本先更換影片連結，暫時保留舊作者，確認卡片恢復並拒絕封鎖；再更新作者、核對狀態。 |
| T22 識別升級 | Shorts 樣本先以 Handle 封鎖，再提供同影片作者的永久 ID；另一張同 ID 卡片同步隱藏，清單筆數維持，原復原操作仍可用。 |
| T23 寫入失敗 | 在隔離測試設定檔填滿 storage.local 配額，單擊封鎖顯示失敗，卡片仍可見且沒有成功復原按鈕。 |
| T24 Worker 重啟 | 透過 Edge CDP 停止 worker，再開啟管理介面並讀回先前資料。 |
| T25 Handle 衝突 | 純邏輯以不同永久 ID 搭配相同 Handle，確認不套用永久封鎖；同卡衝突端點解析為未知。 |

## 重跑測試

從含有 tests 的專案根目錄執行。第一個測試只需要 Node；瀏覽器測試另需已安裝的 Microsoft Edge 與可由 Node 載入的 playwright-core。正式站測試需要網路，結果受當時版型影響。

```powershell
node tests/model.mjs
npm install --prefix tests/.tools playwright-core@1.65.1 --no-audit --no-fund
$env:NODE_PATH = (Resolve-Path tests/.tools/node_modules).Path
node tests/browser.cjs
node tests/live.cjs
```

## 待人工驗收

以慣用的 Chrome 或 Edge 設定檔載入後，開啟已有推薦的首頁與訂閱頁。對已知頻道執行封鎖，觀察同頻道卡片、捲動追加的推薦、右上角「稍後觀看」操作與 Grid 換行；再從另一分頁解除。Shorts 建議各選一張有可靠作者連結與一張缺少作者資料的卡片，分別確認封鎖與無法辨識提示。

## 1.0.1 首頁按鈕更新

Edge 正式站搜尋結果能觸發與截圖對應的原生靜音及字幕預覽列。測試保留真實 YouTube DOM，透過 History API 模擬首頁路徑以啟用首頁專用配置。量測三顆按鈕的左緣及寬度一致（40 px），相鄰按鈕間距 8 px；滑鼠點擊與 Enter 分別驗證封鎖，並以復原還原卡片。個人化首頁實際呈現仍待使用者驗收。純邏輯、Edge 首頁樣本、播放頁右欄及搜尋實站回歸均已通過。重跑原生預覽測試可使用 node tests/home-preview.cjs。

## 1.1.0 語言與工具列圖示

Edge 管理介面測試由繁中切換成 English，驗證既有分頁按鈕的英文無障礙標籤、Undo、重開介面後的語言與切回繁中。「Buy me a coffee」經實際點擊開啟新分頁，測試攔截目的網址並確認為 https://buymeacoffee.com/tananis。Manifest 提供 16、32、48、128 px PNG 圖示。

## 1.2.0 播放頁、觀看紀錄與擴充入口

Edge 桌面實站測試包含：播放頁右側操作列、Shorts 右側直列、全螢幕播放器、NASA 播放清單與頻道影片。播放頁與 Shorts 實際測過取消後零寫入、確認後寫入指定頻道，以及五秒復原。全螢幕測過鍵盤開啟確認與 Escape 取消。另有播放頁右欄、搜尋結果的單擊封鎖與復原，以及首頁原生預覽列的替代路徑測試。

隔離的觀看紀錄樣本使用真的 Edge 擴充功能、storage 與兩種影片列，驗證原生選單旁單擊、同頻道其他列隱藏、復原，以及獨立影片連結僅在主動點擊時解析作者、重新整理後保留。登入後的私人觀看紀錄、稍後觀看、迷你播放器、嵌入播放頁、片尾推薦的各種版型與 Chrome 本體仍待實機確認。無法取得可靠作者的項目不會寫入封鎖清單。

額外重測命令：node tests/surfaces.cjs 與 node tests/playback-live.cjs。後者可附上已存在的截圖目錄，輸出 1280 × 800 PNG。商店截圖使用隔離設定檔的真實 YouTube 頁面，未登入私人帳號。

## 1.2.2 video-surface scope

Regression: node tests/video-scope.cjs verifies that comments (including timestamps, video links and nested mock video renderers), descriptions, live chat, community prose and unrelated standalone links receive no blocking controls or hidden markers, including dynamically inserted and relocated links. Valid video cards, list links and end-screen recommendations remain supported. Browser fixtures are not a substitute for signed-in YouTube live-layout verification.

Theme regression: node tests/theme.cjs verifies light/dark YouTube action controls, fixed white player overlays, confirmation dialog and confirm-button contrast, live theme switching, and independent extension popup color schemes (including search, select, and import/export controls). Tested in isolated Edge browser fixtures.
