# Ban This Channel for YouTube

**Hate AI slop channels? Just block them.**

Block unwanted YouTube channels and hide their videos. No automatic AI detection, no tracking. You decide what you want to see.

[繁體中文](#繁體中文) · [Privacy Policy](PRIVACY.md) · [Buy me a coffee](https://buymeacoffee.com/tananis)

## Features

- Block channels directly from video cards, the watch page and Shorts.
- Hide videos from blocked channels, including newly loaded recommendations.
- Undo a block within five seconds.
- Search, unblock, pause filtering, and import or export your blocklist as JSON.
- English and Traditional Chinese interface.
- Local storage. No account, analytics or developer-operated data collection server.

## Screenshots

| Watch page | Shorts |
| --- | --- |
| ![Block button on the YouTube watch page](Chrome-Web-Store/01-watch.png) | ![Block button in YouTube Shorts](Chrome-Web-Store/02-shorts.png) |

## Installation

For manual installation in a recent version of Chrome or Edge:

1. [Download the repository ZIP](https://github.com/TANANIS/YouTube-Channel-Filter/archive/refs/heads/main.zip) and extract it.
2. Open `chrome://extensions/` (Chrome) or `edge://extensions/` (Edge).
3. Enable Developer mode and choose **Load unpacked**.
4. Select the `YouTube-Channel-Filter` folder containing `manifest.json`.
5. Open or refresh YouTube.

The Chrome Web Store listing link will be added when it is publicly available.

## How it works

Click the block icon beside a video or in its player controls. When blocking the currently playing video, confirm the channel name first; playback continues. The extension hides identifiable video cards from that channel and does not ban accounts on YouTube itself or prevent direct navigation.

Supports desktop YouTube home, search, watch pages, Shorts, channel videos, subscriptions, history and playlists where the channel can be reliably identified. Some layouts, including signed-in private history, have not been fully verified; see [test coverage](ACCEPTANCE.md).

The blocklist and settings are stored in your browser profile. If necessary, a user-initiated blocking action may query YouTube's public oEmbed endpoint to identify a video owner. See the [Privacy Policy](PRIVACY.md) for details.

---

## 繁體中文

**受夠 AI 垃圾頻道了？直接封鎖它們。**

一鍵封鎖不喜歡的 YouTube 頻道，隱藏其影片。不自動辨識 AI 內容、不追蹤使用者，想看什麼由你自己決定。

### 功能

- 在影片卡片、播放頁及 Shorts 直接封鎖頻道。
- 隱藏已封鎖頻道的影片，包含後續載入的推薦。
- 封鎖後五秒內可復原。
- 搜尋、解除封鎖、暫停篩選，以及匯入／匯出 JSON 封鎖清單。
- 支援繁體中文及英文介面。
- 本機儲存，無帳號系統、分析工具或開發者資料收集伺服器。

### 安裝

1. [下載專案 ZIP](https://github.com/TANANIS/YouTube-Channel-Filter/archive/refs/heads/main.zip) 並解壓縮。
2. 開啟 Chrome 的 `chrome://extensions/` 或 Edge 的 `edge://extensions/`。
3. 啟用開發人員模式，選擇「載入未封裝項目」。
4. 選取含有 `manifest.json` 的 `YouTube-Channel-Filter` 資料夾。
5. 開啟或重新整理 YouTube。

Chrome 線上應用程式商店連結將於確認公開後補上。

### 使用方式

點擊影片旁或播放器控制列中的封鎖圖示。封鎖目前正在播放的影片時，須先確認頻道名稱，影片會繼續播放。此功能只會在本機隱藏可辨識的影片卡片，不會影響 YouTube 帳號，也不會阻止直接開啟影片。

適用於桌面版 YouTube 首頁、搜尋、播放頁、Shorts、頻道影片、訂閱、觀看紀錄及播放清單等可可靠辨識頻道的項目。部分登入後的私人頁面版型尚未完整驗證，詳見[驗收紀錄](ACCEPTANCE.md)。

封鎖清單及設定儲存在瀏覽器設定檔中。必要時，使用者主動封鎖的操作可能透過 YouTube 公開 oEmbed 端點辨識影片所屬頻道，詳見[隱私權政策](PRIVACY.md)。

---

[Architecture / 架構](ARCHITECTURE.md) · [Testing / 驗收紀錄](ACCEPTANCE.md) · [Original specification / 原始規格](TASK.md) · [Issues / 問題回報](https://github.com/TANANIS/YouTube-Channel-Filter/issues) · [Buy me a coffee / 請我喝杯咖啡](https://buymeacoffee.com/tananis)
