# PDF 小幫手

離線的 PDF 整理工具：合併、拆頁、刪頁、換順序、轉方向。PDF 只在使用者自己的裝置上處理，不會上傳。

- 直接使用（手機、電腦都可以）：https://tarshar4242.github.io/learn-ai-with-tarshar/pdf-helper/
- 怎麼做出來的（AI 協作日誌）：https://tarshar4242.github.io/learn-ai-with-tarshar/ai-collaboration-journal/pdf-helper/

## 這裡有什麼

| 檔案 | 用途 |
| :-- | :-- |
| `app.js` | 功能程式：讀檔、縮圖、排序、轉向、刪頁、整群移動、合併、拆分、壓縮打包 |
| `template.html` | 畫面版型；開頭的內容安全政策禁止所有對外連線 |
| `build.py` | 打包：把畫面、功能程式、兩個開源元件塞進同一個 HTML |
| `package.json`、`package-lock.json` | 開源元件版本：pdf-lib 1.17.1、pdfjs-dist 6.5.438 |
| `desktop/main.js` | 電腦程式的外殼（Electron）：載入同一個網頁檔，取消所有非本機連線 |
| `desktop/build.sh` | 打包 Mac（Apple 晶片、Intel）與 Windows 64 位元三套 |

## 三種版本，同一份程式

| 版本 | 怎麼產生 |
| :-- | :-- |
| A 單一網頁檔 | `npm ci --ignore-scripts && python3 build.py`，產生 `PDF小幫手.html`，用瀏覽器打開即可 |
| B 網站版 | 把同一個 HTML 放到任何靜態網站 |
| C 電腦程式 | `zsh desktop/build.sh`，輸出在 `desktop/out/`（需要 macOS、Node.js） |

## 功能

- 一次放入多份 PDF，每頁顯示縮圖、紙張大小、直式或橫式、目前轉了幾度
- 轉方向：單頁或勾選多頁，90°、180°、270°、恢復原方向；保留原本的旋轉標記
- 換順序：單頁前後移、拖曳；勾選整群移到最前、最後、前後一格、指定頁碼前
- 刪頁與復原
- 存檔：合併成一份、只存勾選的頁、拆成每頁一檔／每 N 頁一份／照原檔分開（壓縮檔）
- 不同尺寸、橫直混合的頁面各自保留原本的紙張大小

## 限制

- 新檔不保留原檔的書籤目錄、表單欄位、電子簽章
- 有密碼保護的 PDF 不能處理
- 電腦程式沒有付費簽章，第一次開啟時作業系統會多問一次

## 只在本機處理，怎麼確認

1. `template.html` 開頭的內容安全政策：`default-src 'none'`，`connect-src` 只允許 `blob:` 與 `data:`。
2. `app.js` 裡唯一的 `fetch` 是讀取內嵌在檔案裡的字型與解碼資料。
3. 斷網後所有功能照常。
4. 從頁面故意往外送資料會被瀏覽器擋下。

## 使用的開源元件

- [PDF.js](https://github.com/mozilla/pdf.js)（Apache 2.0）：顯示縮圖
- [pdf-lib](https://github.com/Hopding/pdf-lib)（MIT）：合併與拆頁
- [Electron](https://github.com/electron/electron)（MIT）：電腦程式外殼

授權全文內嵌在工具頁底部。
