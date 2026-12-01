# 執行架構

## 儲存與一致性

worker.js 建立一個 repo.js 派送器，對每次操作依序執行讀取、驗證、修改與寫回。唯一權威是 chrome.storage.local 的 blocklist。寫入失敗會回報錯誤，後續操作仍可繼續。Popup 與影片分頁接收 storage.onChanged，以最新快照更新介面。首次讀取回應與異動通知相撞時優先採用通知。

schemaVersion 1 記錄 enabled、channels、每筆的 channelId、handle、displayName 與 blockedAt。本機另存一個隨機 token，使五秒內的復原只能移除當次新增的紀錄。識別升級會保留暫存紀錄的 token；若已有永久紀錄則合併至該紀錄。匯出省略內部 token。V1 是首個格式，未知版本會拒絕，缺少儲存鍵才使用空白預設值。匯入資料經欄位驗證後重新組成紀錄，畫面文字透過 textContent 顯示。

## 卡片與頻道

cards.js 限定頁面範圍，將首頁外層 rich item 與播放頁的 lockup 或 compact renderer 等版型映射至縮圖與整卡。透過 bridge.js 在頁面 JS 環境同步讀取該 renderer 已有的作者端點，再以縮圖的影片 ID 核對資料所屬影片。橋接僅傳回影片鍵、作者端點與名稱，沒有儲存或執行指令的介面。另可讀取作者區的同站頻道連結。影片 ID 只用於核對卡片當下的資料。

identity.js 正規化 UC 識別碼與 Unicode Handle。不同永久 ID 不互相匹配。僅有 Handle 的封鎖可匹配同 Handle 的暫存資料。永久紀錄只靠 ID 隱藏；保留的 Handle 供管理與識別升級使用。可信作者端點同時提供兩種識別、且沒有已知相衝的永久 ID 時，worker 可升級暫存紀錄。作者證據衝突、結構資料與縮圖不同步、影片已更換但只剩舊作者連結時，放棄該次比對。只有 Handle 時，無法偵測從未見過的重新分配。

## 顯示與動態載入

單一 MutationObserver 監看新增、移除、作者文字及 href 異動。受影響卡片放入 Set，以 16 毫秒合併處理；計時器由異動觸發。初始、導航及儲存變動會更新頁面範圍。按鈕放在縮圖旁並以 CSS 錨定，保留右側原生操作空間。隱藏採用整卡 class，保留 YouTube 節點；已移除卡片由追蹤表釋放。暫停時停止處理後續 DOM 異動。

## 權限與相依性

manifest 僅指定 storage 與 www.youtube.com 的注入範圍。start.js 載入隔離環境的原生 ES module，因此 manifest 限定開放 cards.js、identity.js 與 ui.js 給該站載入。worker 與儲存模組未列為網頁資源。擴充功能無建置步驟及第三方執行期依賴。

## 1.0.1 首頁預覽控制列

首頁未播放預覽時，以縮圖右上角為操作位置。YouTube 把預覽播放器放在卡片外時，讀取其影片連結，核對下方卡片的位置與影片 ID，將同一顆按鈕移至原生控制列末端。控制列重建或預覽結束時重新定位。點擊時再次核對預覽和卡片，避免快速換片後操作到前一個頻道。
