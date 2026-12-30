# w-mousekey
An operator for mouse and keyboard in nodejs.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-mousekey.svg?style=flat)](https://npmjs.org/package/w-mousekey) 
[![license](https://img.shields.io/npm/l/w-mousekey.svg?style=flat)](https://npmjs.org/package/w-mousekey) 
[![npm download](https://img.shields.io/npm/dt/w-mousekey.svg)](https://npmjs.org/package/w-mousekey) 
[![npm download](https://img.shields.io/npm/dm/w-mousekey.svg)](https://npmjs.org/package/w-mousekey) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-mousekey.svg)](https://www.jsdelivr.com/package/npm/w-mousekey)

## 定位
Windows滑鼠鍵盤操控與螢幕圖像比對之自動化工具

## 何時用 / 不適用
- 適用:Windows 桌面自動化:點擊、拖曳、捲動滑鼠與送出文字、組合鍵
- 適用:截取螢幕並以圖像比對找出目標位置後點擊(`ckPic`、`waitPics`)
- 適用:錄製滑鼠左鍵點擊為腳本後重播(`recScp`、`runScp`)
- 不適用:由外部程式或 AI agent 以 HTTP 操控主機,請用 `w-screenctl`
- 不適用:網頁 DOM 層級之操作(請用 Playwright;瀏覽器啟動可用 `w-playwright`)
- 不適用:錄製鍵盤、滑鼠右鍵或拖曳(錄製只偵測左鍵點擊)
- 其他作業系統:可安裝與 `import`;操作滑鼠鍵盤與錄製之函數以 `operating system is not windows` 拒絕,不下載執行檔

## API 一覽
<!-- wpt:api:start files=mousekey.mjs,screen.mjs,compare.mjs,ckPic.mjs,ckPics.mjs,waitPics.mjs,runScp.mjs,recScp.mjs,keySyntax.mjs,ensureBins.mjs,getSettings.mjs -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| mousekey.init | [opt], [opt.moukey] | 注入外部之滑鼠鍵盤動作函數，取代內建之AutoHotkey實體輸入 |
| mousekey.mouseClick | x, y, [button], [count] | 於螢幕座標(x, y)點擊滑鼠 |
| mousekey.mouseDblClick | x, y, [button] | 於螢幕座標(x, y)雙擊滑鼠 |
| mousekey.mouseDrag | x1, y1, x2, y2, [button] | 自螢幕座標(x1, y1)拖曳至(x2, y2) |
| mousekey.mouseScroll | x, y, direction, [amount] | 於螢幕座標(x, y)捲動滾輪 |
| mousekey.sendChar | char | 送出單一字元之純文字(SendText) |
| mousekey.sendString | str | 送出純文字字串(SendText) |
| mousekey.sendCombo | combo | 送出組合鍵 |
| screen.init | [opt], [opt.screenshot] | 注入外部之截圖函數，取代內建之截圖實作 |
| screen.screenFull |  | 截取整個螢幕 |
| screen.screen | x, y, width, height | 截取螢幕之一個區域 |
| screen.screenFullSave | fp | 截取整個螢幕並存為PNG檔 |
| screen.screenSave | x, y, width, height, fp | 截取螢幕之一個區域並存為PNG檔 |
| compare.calcSimilarity | fpTar, fpScreen, scale, [opt], [opt.useToGray] | 於畫面圖內尋找與目標圖最相似之位置，回傳相似度與位置 |
| compare.calcSimilarityAndDraw | fpTar, fpScreen, scale, fp, [opt], [opt.useToGray], [opt.drawBorderWidth], [opt.drawBorderColor] | 於畫面圖內尋找與目標圖最相似之位置，並將該處框線標示於畫面圖後存為PNG檔 |
| compare.screenAndDrawCircle | x, y, width, height, px, py, fp, [opt], [opt.drawCircleRadius], [opt.drawBorderWidth], [opt.drawBorderColor] | 截取螢幕區域，於指定位置畫圓標示後存為PNG檔 |
| ckPic | name, [opt], [opt.fdTar], [opt.fdTmp], [opt.modeCompare], [opt.x], [opt.y], [opt.width], [opt.height], [opt.threshold], [opt.withClick], [opt.withDrag], [opt.dx] | 截取螢幕區域，以圖片{fdTar}/{name}.png做影像比對，相似度高於threshold時依設定點擊與拖曳 |
| ckPics | names, [opt] | 依序辨識多張圖片(withClick時一併點擊)，任一張辨識成功即結束，每張只辨識一次 |
| waitPics | names, [opt], [opt.numMax], [opt.timeDelay], [opt.onTrace] | 輪詢螢幕直到辨識到指定圖片(withClick時一併點擊)，多張圖時任一張辨識成功即結束 |
| runScp | inputFile, [opt], [opt.onTrace] | 讀取腳本檔並依序執行滑鼠點擊步驟 |
| recScp | fp | 錄製滑鼠左鍵點擊並於Ctrl+C時寫成腳本檔(供runScp執行) |
| keySyntax.xdotoolToAhk | input | 將xdotool風格之組合鍵字串轉為AutoHotkey之Send語法 |
| ensureBins | [opt] | 取得本套件之外部執行檔(AutoHotkey64.exe、z*.ahk腳本、screenCapture_*.exe): 首次使用時下載(或自鏡像取得)並以bin/manifest.json之SHA-256與大小校驗, 之後自快取取得(亦校驗) |
| getSettings |  | 讀取工作目錄之設定檔(./setting.json，JSON5格式) |

<!-- wpt:api:end -->

## Core
> `w-mousekey` is basing on `@techstark/opencv-js` (WASM), `sharp`, `screenshot-desktop` and `AutoHotkey`.

## Installation

### Using npm(ES6 module):
```bash
npm i w-mousekey
```

No native OpenCV installation required. Image matching uses `@techstark/opencv-js` (WebAssembly), which works on any Node.js version without compilation.

### Example

```js
import mk from 'w-mousekey/src/mousekey.mjs'
import sc from 'w-mousekey/src/screen.mjs'
import cp from 'w-mousekey/src/compare.mjs'
import ckPic from 'w-mousekey/src/ckPic.mjs'

// mouseClick
await mk.mouseClick(100, 100)

// sendString
await mk.sendString('Hello World!')

// screenSave
await sc.screenSave(0, 0, 600, 1000, './screenshot.png')

// calcSimilarity
let r = await cp.calcSimilarity('./target.png', './screenshot.png', 1)
console.log(r) // { similarity, x, y, width, height, scale }

// ckPic - find image on screen and click
let found = await ckPic('target', { threshold: 0.9 })
console.log(found) // true or false
```

## 用法
下例以 `mousekey.init` 注入替身,只印出將執行之動作,不移動滑鼠、不按鍵;移除該段 `init` 即為實際操作(僅 Windows,首次使用會下載 AutoHotkey,見〈外部執行檔〉)。

```alias
import WMousekey from 'w-mousekey'

let { mousekey, keySyntax } = WMousekey

//注入替身: 只印出將執行之動作; 移除此段即為實際操作
mousekey.init({
    moukey: async (action, args) => console.log(action, args),
})

await mousekey.mouseClick(100, 200)
// => click [ 100, 200, 'left', 1 ]
await mousekey.sendString('Hello World!')
// => sendString [ 'Hello World!' ]
await mousekey.sendCombo('ctrl+v')
// => sendCombo [ 'ctrl+v' ]

console.log(keySyntax.xdotoolToAhk('ctrl+shift+t'))
// => ^+t
```

## 觀察回調 `opt.onTrace`

`waitPics`(輪詢辨識圖片)與 `runScp`(依腳本執行點擊,含步間與重複延時)為計時器相關函數,提供選用之觀察回調 `opt.onTrace`,供測試與診斷以「事件發生」而非「等待毫秒」同步:

```js
import waitPics from 'w-mousekey/src/waitPics.mjs'
import runScp from 'w-mousekey/src/runScp.mjs'

let events = []
let found = await waitPics('target', { numMax: 5, timeDelay: 500, onTrace: (e) => events.push(e) })
// events: { type: 'round', i: 1, numMax: 5 }, { type: 'check', i: 1, name: 'target', ok: false }, { type: 'wait', i: 1, timeDelay: 500 }, ...

await runScp('./script.json', { onTrace: (e) => console.log(e.type) })
```

- 事件為凍結物件 `{ type, ... }`,其餘欄位皆為原始值;回調同步呼叫、不帶接收者(`this` 為 `undefined`),其拋錯與回傳值(含 rejection)一律忽略,不影響被觀察函數之執行與結果;未傳或非函數時行為與未支援前相同.
- `waitPics` 之 `type`:`round`(即將進行第 `i` 輪)、`check`(一張圖辨識完,含 `name`、`ok`)、`wait`(該輪皆失敗且尚有下一輪,即將等待 `timeDelay`)、`found`(辨識成功)、`giveUp`(全部輪數皆失敗;最後一輪失敗後即發,其前不發 `wait`)、`error`(`ckPic` 拋錯,隨後原樣向外拋出).
- `runScp` 之 `type`:`empty`、`start`、`step`(即將點擊,含 `sp`、`rp`、`step`、`x`、`y`)、`stepWait`、`repeatWait`、`repeat`、`error`(步驟之點擊拋錯;腳本內容無效時於任何事件之前直接 reject,不發事件)、`finish`.
- 各 `type` 之完整欄位見 `src/waitPics.mjs`、`src/runScp.mjs` 之 JSDoc.`runScp` 新增第二參數 `opt`(選用),原 `runScp(inputFile)` 之呼叫不變.
- 兩者皆經 wsemi 之 `getTrace`(`wsemi/src/getTrace.mjs`,需 wsemi >= 1.9.31)取得回調.

## 開發與測試之瀏覽器(經 `w-playwright`)

本套件執行期(`src/`)不啟動瀏覽器;只有開發用測試會啟動,故 Playwright 僅為開發依賴.瀏覽器一律經自有套件 [`w-playwright`](https://www.npmjs.com/package/w-playwright) 啟動(`devDependencies`,入口為 `test/tools/helper.mjs`,每個測試檔於 `before` 啟動一次、`after` 關閉),不直接依賴 `playwright`／`playwright-core`.

**預設之 `npm test` 不跳出任何瀏覽器視窗、不啟動安裝版 Chrome／Edge、不模擬實體滑鼠鍵盤、不連外部網站**(唯一例外:受管瀏覽器尚未安裝時之首次下載,見下):

| 測試 | 瀏覽器 | 預設 `npm test` |
|---|---|---|
| `unit-compare`(頁面截圖之影像比對與點擊) | Playwright 受管之 headless shell(`launchHeadlessBrowser()`,無視窗) | 跑 |
| `unit-ckPic` 之替身段(辨識、點擊座標、門檻;截圖與滑鼠以替身) | 不需 | 跑 |
| `unit-mousekey`、`unit-runScp`、`unit-waitPics`、`unit-ckPic` 之實機段 | **有頭之安裝版 Chrome**(`launchBrowser()`)＋AutoHotkey 實體滑鼠鍵盤＋桌面截圖 | **略過**(印出 `[real-chrome] 略過…` 與原因) |

- **實機測試(明示開啟)**:設環境變數 `WMOUSEKEY_REAL_CHROME=1`(恰為 `1`)後再跑,例如 cmd 為 `set WMOUSEKEY_REAL_CHROME=1&& npm test`.開啟後會**跳出可見之 Chrome 視窗並實際移動、點擊滑鼠與打字**,執行前須符合 `sgud/rule/rulebook.md` 〈需真實桌面之測試之前置〉,執行中請勿操作該桌面.未開啟時 `launchBrowser()` 一律拒絕啟動.
- **安裝**:`npm i` 即帶入 `w-playwright`,其依賴之 `playwright-core` 為精確版本(由 `w-playwright` 統一,不在此寫死版號);不需也不應另裝 `playwright`／`playwright-core`.
- **受管瀏覽器之取得與網路需求**(無頭之 headless shell;`unit-compare` 與 `unit-pwWiring` 之真路徑案 R07-6 使用):測試於 `before` 以 `await wpw.ensureChromium({ timeout })` 集中取得(`test/tools/pwInstall.mjs` 之 `PW_INSTALL_BUDGET_MS` = 900000 ms〔15 分鐘〕,`before` 時限為預算加 60 秒,不受全域案時限 180 秒約束);**不要用 `npx playwright install`**(依賴樹中他版被提升時會下載到不同版本之瀏覽器).
  - **首次需連網**:瀏覽器目錄(Windows 預設 `%LOCALAPPDATA%\ms-playwright`)內尚無該版本時,由 Playwright 自其 CDN 下載 headless shell 約 130 MB(連同 ffmpeg、winldd 約 131 MB;持續頻寬須約 1.2 Mbit/s 以上才能於 15 分鐘內完成);已備妥者不重複下載,同一 mocha 行程只取得一次(`[pw-browser]` 行紀錄安裝程序與下載次數、用時).每次都從全新環境起跑者(如未掛載瀏覽器目錄之乾淨沙箱、乾淨容器)每次全套皆會真下載一次.
  - **取得失敗即失敗**(該 `before` 紅燈,不連累不需瀏覽器之案),不靜默略過;**只有明確宣告離線**(環境變數 `W_BIN_OFFLINE=1` 或 `true`,與〈外部執行檔〉共用同一旗標)且無法取得時才略過 `unit-compare` 與 R07-6,並於輸出印出 `[pw-browser] 略過…` 與原因.
  - 下載主機可由 Playwright 之環境變數 `PLAYWRIGHT_DOWNLOAD_HOST` 指向內網鏡像(ffmpeg、winldd 只認它;headless shell 另可由 `PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST` 覆蓋,後者優先),全程改道須設 `PLAYWRIGHT_DOWNLOAD_HOST`.
- **離線**:於可連網之機器以同版 `w-playwright` 執行一次 `ensureChromium()`,把 Playwright 之瀏覽器資料夾(Windows 預設 `%LOCALAPPDATA%\ms-playwright`)複製至目標機,並以環境變數 `PLAYWRIGHT_BROWSERS_PATH` 指向該資料夾(目錄須可寫:`ensureChromium` 會暫放鎖資料夾);**須在載入 `w-playwright` 前設定**;目標機再設 `W_BIN_OFFLINE=1` 即於仍取得不到時略過而非失敗.
- **真 Chrome**:只有明示開啟之實機測試(`WMOUSEKEY_REAL_CHROME=1`)需要,此時**須先安裝 Google Chrome**(桌面條件見 `sgud/rule/rulebook.md` 〈需真實桌面之測試之前置〉);`w-playwright` 之 `findSystemChrome()` 只以檔案存在判定,不代表可啟動.
- **一律加入之守門參數與原因**:Windows 上 Chromium 153 起,每啟動一個新的瀏覽器根行程,即以無效密碼替目前使用者呼叫一次 `LogonUser`(安全性紀錄 4625、錯誤密碼次數 +1;本機原則 10 分鐘內 10 次即鎖定帳號).`w-playwright` 於每次啟動之命令列**恰給一個** `--disable-features`(Playwright 預設清單＋`AutofillAiWalletPrivatePasses`＋呼叫端自給者),停用該功能即不再發生;本套件測試不得繞過 `w-playwright`(`unit-pwOnly` 掃描全庫無直接匯入 `playwright`／`playwright-core`,`unit-pwWiring` 斷言兩個啟動入口送出之選項含守門).
- **不支援之環境變數**:`PWDEBUG`(inspector 模式)與 `SELENIUM_REMOTE_URL` 會使守門失效,`w-playwright` 一律拒絕(`E_ENV`).另有選用之執行期登入守門 `W_PLAYWRIGHT_LOGON_GUARD=1`(啟動非 headless shell 之瀏覽器前先讀錯誤密碼次數,≥1 即拒絕),見其 README.
- **行為變更(僅測試)**:啟動真 Chrome 之命令列由 Playwright 預設之一串 `--disable-features` 改為合併後之一串(多 `AutofillAiWalletPrivatePasses`);`test/tools/fakeDesktop.mjs`(替身桌面,手動工具)改以 `w-playwright` 之 `setBrowserTypeForTest` 強制無頭,不再改寫 `playwright` 之 `chromium.launch`;`unit-compare` 改以 headless shell(`launchHeadlessBrowser()`)執行,截圖等執行產物寫入 `test/_tmp/`.實機測試改為明示開啟(`WMOUSEKEY_REAL_CHROME=1`),替身桌面 `fakeDesktop.mjs` 改走 headless shell.公開 API 不變.
- **盤點工具(手動)**:`test/tools/launchGuard.mjs` 以 `NODE_OPTIONS=--import=<本檔 file:// 網址>` 與 `MK_LAUNCH_GUARD_LOG=<紀錄檔>` 包住測試,攔下並記錄安裝版瀏覽器啟動、實體輸入腳本與外部連線,headless shell 之網路請求導向本機記錄代理(不對外送出);用法見檔頭.

## 外部執行檔

本套件執行時需要下列外部執行檔與腳本,不含於 npm 包(npm 包內 `bin/` 只有清單 `manifest.json`):

| 檔名 | 用途 | 來源 |
|---|---|---|
| `AutoHotkey64.exe` | 執行 AutoHotkey v2 腳本(`mousekey`、`recScp`、`runScp`) | 本套件 GitHub repo 之 `bin/`(釘選提交) |
| `zclick.ahk`、`zdrag.ahk`、`zsend.ahk`、`zsendcombo.ahk`、`zwheel.ahk`、`zrecord.ahk` | 點擊、拖曳、輸入、組合鍵、滾輪、錄製之腳本 | 同上 |
| `screenCapture_1.3.2.exe` | Windows 截圖(`screen`) | 同上 |

AutoHotkey 以 GNU GPL v2 授權,授權全文見 repo 之 `licenses/AutoHotkey-license.txt`.

- 首次使用到相關功能時自動下載(或預先呼叫本套件匯出之 `WMousekey.ensureBins()`),以 `bin/manifest.json` 所載之 SHA-256 與大小校驗後存於 `<套件根>/bin-cache/<sha256>/<檔名>`;之後自快取取得(亦校驗).安裝時不下載(無 `postinstall`).各功能只取所需之檔(如 `mouseClick` 只取 `AutoHotkey64.exe` 與 `zclick.ahk`),腳本以絕對路徑交給 AutoHotkey.
- 下載網址釘在清單所載之 GitHub 提交(`https://raw.githubusercontent.com/yuda-lyu/w-mousekey/<提交>/bin/<檔名>`),不使用分支名;任何來源取得之檔皆以清單校驗,不符即不用.
- 環境變數:
  - `W_BIN_CACHE=<資料夾>`:快取改放 `<資料夾>/w-mousekey/`(套件所在之 `node_modules` 唯讀時使用,多套件可共用同一資料夾).
  - `W_BIN_MIRROR=<資料夾或 http(s) 網址>`:內網鏡像,先找鏡像再連 GitHub;結構為 `<鏡像>/w-mousekey/<sha256>/<檔名>`.鏡像之檔同樣以清單校驗,不符即不用.
  - `W_BIN_OFFLINE=1`:不連 GitHub,只用快取與鏡像(鏡像為網址時仍會連到該鏡像);缺檔時 reject 帶 `code === 'E_OFFLINE_MISSING'` 之錯誤,其訊息只列缺哪些檔(檔名)與準備方法,不帶路徑與 sha256;缺檔之 sha256、大小、應放之位置(`cachePath` 為快取內之完整路徑,有設鏡像時另有 `mirrorPath`)與來源網址在錯誤物件之 `err.missing[]`(見下).
- 離線部署:
  1. 在可連網之電腦設 `W_BIN_CACHE=<空資料夾>`,呼叫 `WMousekey.ensureBins()` 一次(或使用到相關功能一次).
  2. 把該資料夾整個帶到內網電腦,設 `W_BIN_MIRROR=<該資料夾>`(全離線時另設 `W_BIN_OFFLINE=1`).
- 預先取得(部署前或建置時):

```js
import ensureBins from 'w-mousekey/src/ensureBins.mjs'

let bins = await ensureBins() // { 'AutoHotkey64.exe': '<絕對路徑>', 'zclick.ahk': '<絕對路徑>', ... }
let binsPart = await ensureBins({ names: ['AutoHotkey64.exe', 'zclick.ahk'] }) // 只取部分
```

- 離線缺檔時之放置位置自 `err.missing[]` 讀取:

```js
import ensureBins from 'w-mousekey/src/ensureBins.mjs'

try {
    await ensureBins()
}
catch (err) {
    if (err.code === 'E_OFFLINE_MISSING') {
        //err.missing[]: [{ name, sha256, size, cachePath, mirrorPath, url, ... }], 把各檔放在 cachePath(或 mirrorPath)
        console.log(err.missing)
    }
}
```

- `WMousekey` 預設匯出(UMD)以屬性 `WMousekey.ensureBins` 提供同一函數.取不到時 reject 帶 `code` 之 Error(`E_ARG`〔`opt` 無效,`step` 為 `argument`〕、`E_OFFLINE_MISSING`、`E_HASH_MISMATCH`、`E_SIZE_MISMATCH`、`E_HTTP`、`E_NETWORK`、`E_TIMEOUT`、`E_MANIFEST`等,由 wsemi 之 `fsEnsureBins` 統一),訊息只含檔名與準備方法(不帶路徑、網址與 sha256);離線缺檔(`E_OFFLINE_MISSING`)另帶結構欄位 `missing`(見上).
- `bin/AutoHotkey64.exe` 為 AutoHotkey v2 官方發行檔(https://www.autohotkey.com/download/ )原樣,AutoHotkey 以 GNU GPL v2 授權(https://github.com/AutoHotkey/AutoHotkey/blob/v2.0/license.txt ).

## Breaking changes

本版不保留舊版相容(程式碼品質優先,破壞性變更由下游連帶修正):

### 晚於 1.0.128 之變更

| 對象 | 改前 | 改後 | 使用端該怎麼改 |
|---|---|---|---|
| `screenSave`、`screenFullSave`、`compare.calcSimilarityAndDraw`、`compare.screenAndDrawCircle`、`recScp` 之 `fp`:因無權限等原因讀不到該路徑或其上層之狀態 | 當成不存在:`code` 為 `ENOENT`,`recScp` 之訊息為 `invalid fp: must be under a folder`;或通過檢測而於寫檔時才失敗 | 截圖與錄製之前即 reject,`code` 為該次之錯誤碼(如 `EPERM`),`recScp` 之訊息為 `invalid fp: must be accessible` | 以 `code` 分辨原因者,另處理 `EPERM`、`EACCES`、`EBUSY` |

### 晚於 1.0.127 之變更

| 對象 | 改前 | 改後 | 使用端該怎麼改 |
|---|---|---|---|
| `compare` 各函數、`ckPic`、`ckPics`、`waitPics`:使用端先於 `@techstark/opencv-js` 掛了 `onRuntimeInitialized`,而該函數拋錯 | 比對不結束 | 比對照常進行;該錯誤仍原樣向外拋出 | 無須修改 |
| `recScp(fp)`:`fp` 為指不到目標之連結 | 錄完才於寫檔失敗 | 錄製前即 reject `invalid fp: must be a file path`(`code` 為 `EISDIR`,同 `screen`、`compare` 之存圖函數) | 更換路徑,或先建立連結之目標 |
| `recScp(fp)`:於 Windows,上層資料夾之名稱含控制字元或 `<>:"\|?*` | reject `invalid fp: must be a file path` | reject `invalid fp: must not contain a parent folder name with control characters or <>:"\|?*`(`wsemi` 1.9.132 起之訊息;檔名本身含此等字元者不變) | 比對該訊息者更新字樣 |
| `recScp`:錄製期間系統時鐘往回調整 | 該步之 `delay` 為負數 | 該步之 `delay` 為 `0` | 無須修改 |
| `recScp`:按下 Ctrl+C 而終止錄製行程時拋錯 | 不寫出腳本檔 | 照已收到之點擊寫出腳本檔,以離開碼 0 結束 | 無須修改 |

### 晚於 1.0.126 之變更

| 對象 | 改前 | 改後 | 使用端該怎麼改 |
|---|---|---|---|
| `recScp` 寫出之腳本檔:步驟之 `delay` | 前一次點擊(第一步為開始錄製)到該次點擊之間隔;`runScp` 於點擊**之後**才等待 `delay`,故重播時間隔錯位一步,最後一步之後多等一次 | 該次點擊到**下一次**點擊之間隔,最後一步為 `0`,重播時各次點擊之間隔同錄製時;開始錄製到第一次點擊之時間不寫入.`runScp` 與腳本檔之格式不變 | 以往錄製之檔重錄即正確;要保留原檔者,把每一步之 `delay` 改為**其下一步**原本之值,最後一步改為 `0`.手寫之腳本檔無須修改 |
| `recScp` 於主控台之提示 | `recorded: click at (x, y), delay: Nms` | 第一次點擊為 `recorded: click at (x, y)`,其後為 `recorded: click at (x, y), Nms after the previous click` | 解析該輸出者更新樣式 |
| `waitPics`:最後一輪仍失敗 | 再等待一次 `timeDelay` 才回傳 `false` | 立即回傳 `false`;`onTrace` 於最後一輪不發 `wait`,`check` 之後即為 `giveUp`(`wait` 之次數由 `numMax` 減為 `numMax - 1`) | 以 `wait` 之次數或總耗時判斷者更新;靠該次等待隔開兩次呼叫者自行等待 |
| `ckPic` 之 `name`、`waitPics`／`ckPics` 之 `names`:248 字元以上者 | 目標圖存在者(至多 251 字元)建立 `fdTmp` 之後才以 `screen: failed to write the image file` 失敗;更長者以 `invalid name: must be the name of an existing png file in opt.fdTar` 拒絕 | 於入口 reject `invalid name: file name too long`(`names` 為 `invalid names[<序號>]: file name too long`),不建立 `fdTmp`、不截圖(衍生之檔名 `{name}.all.png` 以 255 字元為限) | 名稱縮短為 247 字元以內 |
| `compare` 之 `fpTar`、`fpScreen` 給相對路徑者 | 等候初始化與讀圖期間工作目錄改變時,可能讀到另一個資料夾之檔 | 於呼叫當下解析為絕對路徑 | 無須修改 |
| `compare`、`screen`:圖檔內容無法解碼、`scale` 或圓心不是有效數字、截取區域無效或超出螢幕、非 Windows 之截圖失敗 | 圖檔、比對或截圖套件之原生錯誤(部分以**數字** reject,部分回顯給定值) | 以 `Error` reject,訊息為固定詞彙:`compare: failed to decode the image as 8-bit RGB`、`compare: failed to match the images`、`compare: failed to draw on the image`、`screen: failed to crop the screenshot`、`screen: failed to take the screenshot`;有系統錯誤碼者保留於 `code`.`screen.init` 注入之函數拋錯者照舊原樣拋出 | 以原訊息判斷者更新字樣 |
| `compare` 各函數 `debug: true` 時之警告 | `useToGray` 之警告以 `[w-mousekey compare]` 起首 | 以該函數之名起首(`[w-mousekey calcSimilarity]`、`[w-mousekey calcSimilarityAndDraw]`);`opt` 之每個鍵只讀一次,`debug`、`funLog` 最後讀 | 以警告文字過濾者更新字樣 |
| `mousekey.sendString`:極長之字串(約 2,147 萬字元以上) | 執行時限超出計時器之上限而成為不限時 | 時限以 2147483647 毫秒為上限 | 無須修改 |

### 晚於 1.0.125 之變更

| 對象 | 改前 | 改後 | 使用端該怎麼改 |
|---|---|---|---|
| `mousekey` 各動作、`screen` 各截圖函數:AutoHotkey 或截圖程式執行失敗 | 以**字串** reject,內含外部程式之輸出(含腳本之絕對路徑) | 以 `Error` reject,固定訊息 `mousekey: the input process exited with an error (code N)`、`mousekey: failed to start the input process (<系統錯誤碼>)`(`screen` 為 `screen: … the screenshot process …`);系統錯誤碼另在 `code` | 以字串內容判斷者改看 `err.message` 與 `err.code` |
| 同上:外部程式不結束 | 永遠等待 | 時限為 60 秒加每字元(每次點擊、每格捲動)0.1 秒,逾時結束該行程並 reject(`mousekey: the input process timed out`、`screen: the screenshot process timed out`,`code` 為 `TIMEOUT`) | 無須修改;須辨識逾時者看 `code` |
| `keySyntax.xdotoolToAhk`、`mousekey.sendCombo`:鍵名錯誤 | `Error` 不帶 `code` | `code` 為 `E_ARG`,訊息不變 | 無須修改;可改以 `code` 辨識 |
| `waitPics`、`ckPics` 之 `opt` | 每輪、每張圖各重讀一次 `opt`,執行期間改動 `opt` 會改變其後之點擊、門檻、位置與資料夾 | 於入口取一次,其後改動不影響本次呼叫;`ckPic` 之選項無效者於第 1 輪之前即 reject,`waitPics` 不發任何 `onTrace` 事件(原先發 `round`、`error`),`numMax: 0` 者亦然 | 需中途更換選項者,結束該次呼叫後以新選項重新呼叫 |
| `ckPic`:目標圖不存在 | 先建立 `fdTmp` 才 reject | 不建立 `fdTmp` | 無須修改 |
| `waitPics`、`ckPics`、`ckPic` 之 `opt.fdTar`、`opt.fdTmp` 給相對路徑者 | 每輪、每張圖各依當時之工作目錄解析 | 於呼叫當下解析為絕對路徑,其後工作目錄改變者不影響本次呼叫 | 無須修改 |
| `mousekey.sendCombo`、`keySyntax.xdotoolToAhk`:以修飾鍵或 `Scroll_Lock` 為主鍵 | `super`、`super_l`、`super_r`、`meta`、`win`、`control_l`、`control_r`、`shift_l`、`shift_r`、`alt_l`、`alt_r`、`Scroll_Lock` 原樣置於大括號內,而 AutoHotkey 無此等鍵名 | 轉為 AutoHotkey 之鍵名(`super`、`super_l`、`meta`、`win` 為 `{LWin}`,`super_r` 為 `{RWin}`,`control_l` 為 `{LCtrl}`,餘類推;`Scroll_Lock` 為 `{ScrollLock}`);作為修飾鍵者(如 `super+l`)不變 | 無須修改;自行比對 `xdotoolToAhk` 輸出者更新期望值 |
| 同上:主鍵為 `^`、`!`、`#`、`{`、`}` | 原樣輸出,被 AutoHotkey 當成修飾鍵或語法而得不到該鍵 | 置於大括號內(如 `ctrl+!` 為 `^{!}`),送出該字元之按鍵 | 無須修改 |
| `screenSave`、`screenFullSave`、`compare.calcSimilarityAndDraw`、`compare.screenAndDrawCircle` 之 `fp` | 截圖或讀圖之後,寫檔時才 reject | 先於截圖與讀圖檢測,無效即 reject(訊息同寫檔失敗之固定訊息);於 Windows,尾端為點或空白、恰為保留裝置名之名稱(含上層資料夾)一律拒絕(其他平台為有效之檔名,不拒絕) | 檔名改用一般名稱 |
| `compare.screenAndDrawCircle` | 先以原始截圖覆寫 `fp`,再讀回、繪製、寫入;繪製失敗時原檔已被取代 | 於記憶體內畫完才寫入一次,失敗時原檔不變;`fp` 無效之訊息由 `screen: failed to write the image file` 改為 `compare: failed to write the image file` | 比對該訊息者更新字樣 |
| `recScp(fp)` | 上層為檔案、中間資料夾之名稱無效、檔名過長、唯讀檔等,錄完才於寫檔失敗 | 錄製前即 reject:`invalid fp: must not contain a name that is reserved on Windows or ends with a dot or space`、`invalid fp: file name too long`、`invalid fp: must be under a folder`、`invalid fp: must be writable`;保留裝置名加副檔名(如 `nul.json`)可正常寫入,不再拒絕 | 更換路徑 |
| `recScp`:按下 Ctrl+C 之後 | 立即寫檔,最後一次點擊尚在輸出途中者遺失;錄製腳本之錯誤輸出原樣印出 | 等錄製行程之輸出收完(至多 2 秒)才寫檔;錯誤輸出只提示一次 `recScp: the recording process reported an error` | 無須修改 |
| `getSettings()` | 任何失敗皆回傳 `{}`;內容不是物件者原樣回傳 | 只有 `./setting.json` 不存在才回傳 `{}`;讀不到、不是合法之 JSON5、內容不是物件者拋固定訊息(`getSettings: failed to read the setting file`、`getSettings: failed to parse the setting file`、`getSettings: invalid setting: must be an object`) | 修正設定檔內容;要忽略者自行 `try/catch` |

- `ckPic` 以本次截圖之內容比對,不從 `{fdTmp}/{name}.all.png` 讀回:同名之並行呼叫各自點到自己區域內之位置;`{name}.all.png`、`{name}.det.png` 照舊寫出,只供查看(同名者後寫者為準).
- `compare` 之 `fpTar`、`fpScreen` 另收圖檔內容之 `Uint8Array`(含 `Buffer`);因此以 `Buffer` 給路徑者不再當成路徑讀檔,一律視為圖檔內容,路徑須給字串;灰階、調色盤、16 位元、CMYK 之圖檔明確轉為 8 位元三通道之 RGB(原已得相同結果),解出之資料長度不合者 reject `compare: failed to decode the image as 8-bit RGB`.並行之首次呼叫不再有永遠不結束者,各次比對不論成敗皆釋放影像記憶體.

### 決定實體輸入與寫入目標之參數:給了而無效即拒絕

下列參數決定是否送出滑鼠鍵盤輸入、送出幾次、落在何處、送出什麼,或寫入何處.**給了而無效即拒絕**(回傳之 Promise reject),不改用預設,且先於任何截圖與滑鼠鍵盤動作;選填者之未給、`null`、`undefined` 取預設,必須之內容參數則無預設、一併拒絕:

| 入口 | 參數 | 有效值 | 原本之行為 |
|---|---|---|---|
| `mouseClick` / `mouseScroll` | `count` / `amount` | 0 至 1000 之整數(收數字字串;上限避免單次呼叫長時間霸占滑鼠,更多次請分次呼叫) | 原值字串化交 AutoHotkey 解讀(`null` 為字串 `null`,現取預設);無上限(最大可至 9.0e15 次) |
| `mouseClick` / `mouseDblClick` / `mouseScroll` / `mouseDrag` | 座標 `x`、`y`(`mouseDrag` 為 `x1`、`y1`、`x2`、`y2`) | 有效數字:數值或數字字串(可含頭尾空白、科學記號),可為小數、負數(多螢幕之座標可為負);數字字串以**轉換後之數值**送出(`' 12 '` 送 `12`、`'1e1'` 送 `10`);必須參數,`undefined`、`null`、`''`、`NaN`、`Infinity`、布林、BigInt 亦拒絕 | 原值字串化交 AutoHotkey 解讀:空字串等可能被當成未給而於目前游標處點擊(依 AutoHotkey `Click` 之參數規則推定,未實跑) |
| `sendChar` / `sendString` / `sendCombo` | 內容(`char` / `str` / `combo`) | 字串(含空字串;`sendCombo('')` 之 AutoHotkey 路徑照舊拒絕)或有限數字;`undefined`、`null` 亦拒絕 | 任意值字串化後送出,`sendString(undefined)` 會鍵入 `undefined` 字樣 |
| `ckPic`(`ckPics`、`waitPics` 經之) | `x`、`y`;`width`、`height` | 非負整數;正整數(收數字字串) | 數字字串、`null` 與其他無效值由截圖裁切拋錯、不點擊(現收數字字串,`null` 取預設) |
| 同上 | `dx`、`dy`、`dx1`、`dy1`、`dx2`、`dy2` | 有效數字(收數字字串) | 原值直接相加後交 AutoHotkey:`dx: '5'` 成字串串接而點到錯誤位置 |
| `ckPic`(`ckPics`、`waitPics` 經之) | `withClick`、`withDrag` | `true`、`false` | 依真假值:`'false'` 會點擊、拖曳;`0`、`null` 不點擊(`null` 現取預設 `true`,要不點擊請給 `false`) |
| 同上 | `threshold` | -1 至 1 之有效數字(收數字字串;相似度之值域,灰階為 -1 至 1、彩色為 0 至 1) | `null` 當 0(相似度大於 0 即點擊);非數字字串永不通過;範圍外之值恆通過(如 `-5`)或恆不通過(如誤用百分比之 `90`) |
| 同上 | `fdTmp`(截圖寫入夾) | 非空、非純空白(含全形空白)且不含 NUL 之字串 | 非字串或空字串改用 `./_tmp`;純空白、含 NUL 者照用(於工作目錄下建出名稱為空白之資料夾,或於建夾時才失敗) |
| 同上 | `fdTar`(目標圖所在夾,決定比對之對象) | 非空、非純空白且不含 NUL 之字串(資料夾不存在照舊拒絕,訊息改為固定詞彙,見下節) | 非字串或空字串改用 `./pic`(工作目錄下另有 `./pic` 時以另一批範本比對而點擊);純空白、含 NUL 者照用 |
| 同上 | `modeCompare`(比對方式) | `'gray'`、`'color'` | 其餘值(含 `'Color'`、`'GRAY'`)改用灰階(可能點到同形異色之目標) |
| `waitPics` | `numMax` | 非負安全整數(收數字字串);**`Infinity` 不再代表無限** | `Infinity` 輪詢到找到為止;`'abc'` 為 0 輪 |
| `runScp` 之腳本 | `repeat` | 安全整數,負數代表無限重複;**`Infinity` 不再代表無限** | 非整數取 1 照樣點擊;全部腳本物件現於任何點擊前檢測完 |

- 錯誤訊息為固定詞彙、不含給定值:`invalid count: must be an integer from 0 to 1000`、`invalid x: must be a valid number`(座標,名稱依參數)、`invalid str: must be a string or a finite number`、`invalid opt.<鍵>: must be …`(如 `invalid opt.modeCompare: must be one of 'gray', 'color'`、`invalid opt.fdTar: must be a non-empty string`)、`invalid script[<序號>].repeat: must be a safe integer`.
- 座標先於點擊次數、按鈕與方向檢測;合法之數值座標(含小數、負數)送出之內容不變,標準寫法之數字字串(如 `'7'`、`'-3'`)轉值後字串化亦同原字串,僅含空白、科學記號、正號等之寫法改以數值送出.
- `waitPics`、`ckPics` 於入口檢測 `ckPic` 之全部選項:無效時於第 1 輪、任何截圖之前拒絕,`waitPics` 之 `onTrace` 不收到任何事件(1.0.125 以前為第 1 輪時才拒絕,見〈晚於 1.0.125 之變更〉).
- `dx1`～`dy2` 即使 `withDrag` 為 `false`、`dx`／`dy` 即使 `withClick` 為 `false`,給了無效值仍拒絕.
- `ckPic` 建立 `fdTmp` 失敗(如該路徑為既有檔案)時於截圖前 reject `ckPic: failed to create the folder of opt.fdTmp`(原忽略結果,截圖後寫檔才失敗);指向資料夾之目錄連結照舊可用.
- `ensureBins(opt)` 之 `opt` 非一般物件(字串、數字、陣列、類別實例等)即 reject `invalid opt: must be a readable object`(`code` 為 `E_ARG`、`step` 為 `argument`),不取任何檔(原展開成逐字鍵或採其屬性後照常取檔).檢測與取鍵由 wsemi `fsEnsureBins` 之 `callerOpt` 統一完成(本套件不再自寫):`pkgRoot`、`floatingManifestUrl`、`callerOpt` 與 Node 內建模組之注入鍵(`path`、`fs`、`crypto`、`Readable`、`pipeline`、`spawn`)不讀其值、不採用(除 `pkgRoot`、`floatingManifestUrl` 外,原給了而無效即 `E_ARG`,現一律忽略;`floatingManifestUrl` 之存取器拋錯原為 `E_ARG`,現視為未給);`opt` 之鍵依自有屬性描述讀取(原只收可列舉之鍵,不可列舉之自有 `names` 原被忽略而取全部檔,現照其值取檔).
- `mousekey.init`、`screen.init` 之函數鍵只讀一次;可採用之物件不變(含繼承屬性與類別實例).`init(null)` 視為未給(原拋 `TypeError`);`moukey`、`screenshot` 給了而非函數即拒絕(同步拋 `invalid opt.moukey: must be a function`、`invalid opt.screenshot: must be a function`;原靜默忽略,使本應由替身接手之動作落到真實之滑鼠鍵盤與截圖),未給、`null`、`undefined` 為未注入,已注入者不變.
- `mouseClick`、`mouseDblClick`、`mouseDrag` 之 `button` 未給與 `null` 皆取預設 `'left'`(原 `null` 拋 `invalid button: …`,與 `count`、`amount` 之 `null` 取預設不一致;輸入參數之檢測機制 K2:`null` 視為未給);給了其他非三值者照舊拒絕.
- `mouseClick`、`mouseDblClick`、`mouseDrag` 之 `button`、`mouseScroll` 之 `direction` 只收原始字串(不分大小寫);陣列、`String` 包裝物件、自訂 `toString` 之物件等(原經 `String()` 轉換而放行)改為拒絕,訊息為固定詞彙 `invalid button: must be one of 'left', 'right', 'middle'`、`invalid direction: must be one of 'up', 'down', 'left', 'right'`(原 `unknown button: <值>`、`unknown direction: <值>` 回顯給定值).

### 其他數值與布林之檢測與轉換

涉及 `ckPic`、`ckPics`、`waitPics`、`compare`、`runScp`、`recScp`.合法之數值型別輸入行為不變;下列為變更:

- 數值收數字字串(可含頭尾空白、科學記號)並**使用轉換後之值**:`ckPic` 之 `x`、`y`、`width`、`height`、`threshold`、`dx`、`dy`、`dx1`、`dy1`、`dx2`、`dy2`,`waitPics` 之 `numMax`、`timeDelay`,`compare` 之 `drawBorderWidth`、`drawCircleRadius`,腳本(`runScp`)之 `repeat`、`x`、`y`、`delay`.原本 `dx: '5'` 會與中心座標做字串串接而點到錯誤位置.
- 上表以外之鍵,給了而非該種類之值**視為未給、改用預設**,不再靠隱式轉換或由下層拋錯:`timeDelay` 非 0~2147483647 之有效數字取 1500(原約 10 毫秒);`drawBorderWidth`(1~32767 之整數)、`drawCircleRadius`(1~2147483647 之整數)非該範圍者取預設(原數字字串、`Infinity`、超出上限者拋錯);`useToGray` 非布林取 `false`;`drawBorderColor` 非可解析之顏色字串(非字串、空字串、`'zzz'` 等)取 `'#f00'`(原拋 `invalid color`;`calcSimilarityAndDraw`、`screenAndDrawCircle` 同一判定).(`ckPic` 之 `fdTar`、`modeCompare` 已改為給了而無效即拒絕,見上表.)
- `opt` 須為一般物件且只讀其自有屬性(繼承屬性與類別實例之屬性不採用);`ckPic`、`waitPics`(`ckPics` 經 `ckPic`)之 `opt` 非一般物件即拒絕(`invalid opt: must be a readable object`);`waitPics` 之 `numMax: 0` 亦檢測 `ckPic` 之鍵(`ckPics([])` 現於入口即拒絕,見下節).`opt.debug: true` 時,改用預設之鍵會輸出警告(`waitPics` 之 `timeDelay`、`compare` 之繪製鍵(含 `drawBorderColor`)等;`ckPic` 之鍵皆為給了而無效即拒絕,不改用預設,故無此警告).`waitPics`、`runScp` 之 `onTrace` 只收 `opt` 自有之函數(原讀整個 `opt` 而讀到繼承之鍵,`runScp` 之類別實例 `opt` 之 `onTrace` 原被採用,現視為未給);`opt` 讀取即拋錯(已撤銷之 Proxy、`onTrace` 之存取器拋錯)原拋原生錯誤,現 `waitPics` 之 `opt` 為不可讀者拒絕 `invalid opt: must be a readable object`(`onTrace` 之存取器拋錯視為未給),`runScp` 視為未給;`waitPics` 之 `timeDelay` 給 `-0` 時事件與等待取 `0`.
- 腳本步驟之 `x`、`y` 不再收 `Infinity`、`'0x10'` 等(拋錯,訊息為 `invalid script[<序號>].steps[<序號>].x: must be a safe integer`〔`y` 同〕,序號從 0 起,原 `invalid x[<值>]` 回顯給定值);`delay` 非 0~2147483647 之整數取 0.
- `recScp` 寫腳本檔失敗時以離開碼 1 結束並輸出原因(原本離開碼 0、無任何訊息).

### 名稱、檔案路徑、按鍵語法與腳本內容之檢測

- **圖檔名稱**:`ckPic` 之 `name`、`waitPics`／`ckPics` 之 `names`(單一字串,或非空陣列且每個元素)須為單一路徑段之非空字串(不含路徑分隔字元、不為 `.`／`..`、不含控制字元與 `<>:"|?*`、尾端非點或空白、非 Windows 保留裝置名;晚於 1.0.126 者另以 247 字元為限),否則於入口 reject(固定訊息 `invalid name: …`、`invalid names[<序號>]: …`、`invalid names: …`,不含給定值),先於任何輪次、截圖、寫檔與點擊.名稱組成 `{fdTar}/{name}.png` 與 `{fdTmp}/{name}.all.png`,原 `'../x'`、`'../pic/target'` 可使產物寫到 `fdTmp` 之外.`waitPics` 之 `names` 為非陣列(數字、物件、`Set` 等)者,原空轉 `numMax` 輪(預設約 90 秒)後回傳 `false`,現於入口 reject;`ckPics([])` 原回傳 `undefined`,現 reject.陣列與元素之判定同 wsemi `chkValues`(空洞、`[null]`、存取器元素、不可讀之陣列皆拒絕),檢測後使用其快照,其後改寫陣列不影響該次呼叫.
- **`recScp(fp)`**:`fp` 須為可寫入之檔案路徑(非空字串、不含 NUL、非根或磁碟機代號、非以路徑分隔字元結尾、非 `.`／`..`、不為既有之資料夾;晚於 1.0.125 者另檢測各段名稱、上層與唯讀,見〈晚於 1.0.125 之變更〉),無效即 reject(`invalid fp: …`),先於取得執行檔、啟動錄製與錄製(原錄完才於寫檔失敗而錄製內容全失).錄製行程無法啟動(執行檔不存在、無權限)或於 Ctrl+C 之前即結束時,原 `'error'` 事件無人處理使行程崩潰、提前結束則無聲掛住;現 reject 固定詞彙 `recScp: failed to start the recording process (<錯誤碼>)`、`recScp: the recording process exited before the recording was stopped (code <離開碼>|signal <訊號>)`(不含原生錯誤之文字與路徑),不寫檔.
- **`keySyntax.xdotoolToAhk`**:空段(`'ctrl+'`、`'ctrl+ +a'`、`'ctrl++v+'`)原被略過而悄悄改成別的按鍵,現拒絕(`xdotoolToAhk: invalid input: must be keys joined by '+' without empty segments`);修飾鍵與特殊鍵之查表只認自有屬性(原 `'constructor+v'` 取到 `Object.prototype` 之函數而繞過修飾鍵檢查,`'constructor'` 之輸出為函式原始碼字串);訊息為固定詞彙(`xdotoolToAhk: unknown modifier`,原回顯修飾鍵名稱).
- **腳本(`runScp`)**:頂層為陣列者,每個元素須為一般物件,否則拒絕(`invalid script[<序號>]: must be an object`,先於任何點擊;原 `[null]` 被當成空陣列而靜默略過、`[null, null]` 卻通過並空跑).頂層只收單一腳本物件、腳本物件陣列;**空陣列為明載之無內容**(`no content found or empty script.`,`onTrace` 收到 `empty`),其餘頂層內容(`null`、數字、字串、布林)原同樣印無內容而靜默返回,現拒絕(`invalid script: must be an object or an array of objects`).
- **腳本之步驟(`runScp`)**:`steps` 缺鍵或 `null` 為無步驟(照舊),給了而非陣列(物件、字串、數字、布林)原視為空而靜默略過(如把單一步驟誤寫成物件 `{ x, y }`,腳本照常「完成」卻一次也沒點擊),現拒絕(`invalid script[<序號>].steps: must be an array`).**全部腳本物件與全部步驟(`x`、`y`、`delay`)於任何點擊前檢測完**:原只預檢 `repeat`,步驟之 `x`、`y` 執行到該步才拋,已點擊之步驟不可收回;現任一步驟無效即拒絕(`invalid script[<序號>].steps[<序號>].x|y: must be a safe integer`),一次也不點擊,且不發任何 `onTrace` 事件(原先發 `start`、已執行步驟之 `step`、再發 `error`);`onTrace` 之 `error` 現只對應步驟之點擊拋錯.檢測所得之值即執行時使用之值.
- **圖檔與資料夾不存在之訊息(`ckPic`、`ckPics`、`waitPics`)**:`opt.fdTar` 不是資料夾、`{fdTar}/{name}.png` 不是檔案時之拒絕,原訊息回顯路徑(`opt.fdTar[<路徑>] is not a folder`、`fpTar[<路徑>/<名稱>.png] is not a file`),現為固定詞彙 `invalid opt.fdTar: must be an existing folder`、`invalid name: must be the name of an existing png file in opt.fdTar`(不含給定之路徑與名稱).
- **`keySyntax.xdotoolToAhk` 之未知主鍵**:主鍵不在特殊鍵表內且多於一個字元時,原照樣包進大括號交 AutoHotkey 解讀(`'Enter 1000'` 成 `{Enter 1000}`,為連按 1000 次;`'a}'`、`'{}'`、含分號、百分號、空白、非 ASCII 者皆成為語法而非鍵名),現限英數與底線(AutoHotkey 之鍵名字元),其餘拒絕(`xdotoolToAhk: invalid input: must be a key name of letters, digits and underscores`,不含給定值).單一字元主鍵(含標點,如 `'ctrl+;'`)與表內、英數底線之名稱(如 `Numpad0`、`Browser_Back`、`vk41`)之輸出不變.

### 檔案讀寫之錯誤訊息、暫存截圖與錄製解析

- **讀寫檔失敗之訊息為固定詞彙**(不含路徑與檔案內容,保留系統之 `code` 如 `ENOENT`、`EISDIR`、`EPERM`;原為 Node 原生訊息,內含完整路徑):`runScp` 讀腳本檔 `runScp: failed to read the script file`、解析 JSON5 `runScp: failed to parse the script file`(可附數字之行列號 ` (line L, column C)`,不含檔案內容;原 JSON5 訊息回顯出錯處之字元);`compare` 讀圖 `compare: failed to read the image file`、寫圖 `compare: failed to write the image file`;`screen` 讀暫存截圖 `screen: failed to read the screenshot file`、`screenFullSave`、`screenSave` 寫檔 `screen: failed to write the image file`.檔案讀得到而內容不是有效圖檔者,為圖檔解碼函式庫(`sharp`)之錯誤(不含路徑);晚於 1.0.126 者亦為固定訊息,見〈晚於 1.0.126 之變更〉.`runScp` 之 `inputFile` 為非字串、空字串或含 NUL 者,原拋原生 `TypeError`(或含路徑之系統錯誤),現為同一讀取失敗之固定訊息.
- **存圖改原子寫入**(`screenFullSave`、`screenSave`、`compare` 之 `calcSimilarityAndDraw`、`screenAndDrawCircle`):先寫同資料夾之暫存檔再改名,目標已存在則替換,中途失敗不留下寫了一半之檔;含中文之路徑可寫;**目標之上層資料夾須已存在**(不替呼叫端建立未指定之資料夾,同原行為),目標為資料夾時失敗;**目標為連結(符號連結、目錄連結)時亦失敗**(原經連結寫入其指向),目標為硬連結者只取代該檔名,其他檔名保留舊內容(原一併改變).失敗時之 `code`:系統層錯誤保留原值(如唯讀、被占用之 `EPERM`、`EBUSY`),上層不存在為 `ENOENT`、上層為檔案為 `ENOTDIR`、目標為資料夾或連結為 `EISDIR`,路徑本身無效(空字串、含 NUL、名稱不為 Windows 接受等)者不帶 `code`.
- **截圖之暫存 png**(`screen`、`screenFull`):改由 wsemi `genTmpFilePath` 取名(`<系統暫存夾>/w-mousekey-shot-<行程編號>.<亂數>.png`,同行程多次呼叫不重名),**不論成功、截圖行程失敗或讀檔失敗皆刪除**(原截圖行程失敗或讀檔失敗時殘留於系統暫存夾).
- **`recScp` 之錄製輸出解析**(抽為內部純函數 `src/recParser.mjs`,不匯出):錄製腳本每次點擊輸出 `Click <x> <y>` 並以 `\` 結尾(其後為換行);原以 chunk 為單位切段,**同一 chunk 含兩次點擊而第二段以換行起首者遺失**、**一次點擊被切在兩個 chunk 間者遺失**,且格式不符者被當成 `0` 記入;現跨 chunk 保留未完之尾段、只收符合 `Click <整數> <整數>` 之段(座標為安全整數,可為負),其餘段略過並於 stderr 輸出 `recScp: ignored <N> unrecognized output segment(s) of the recording process`(只含數量,不含內容);尾段逾 256 字元即丟棄並計入略過.步驟之 `delay` 之意義見〈晚於 1.0.126 之變更〉.

### 外部執行檔取得方式

- 移除 `getAhk()`、`ensureAhk()`、`getScreenCapture()`、`ensureScreenCapture()`(原 `src/getAhk.mjs`、`src/getScreenCapture.mjs` 及 `WMousekey` 之同名屬性).改用 `ensureBins({ names })`,回傳 `{ [檔名]: 絕對路徑 }`;原回傳之 `ahkExePath`、`ahkScriptPathClick` 等欄位不再提供.
- 移除環境變數 `WMOUSEKEY_AHK_DIR`、`WMOUSEKEY_SCREENCAPTURE_EXE`(自行指定、不校驗之檔)與 `WMOUSEKEY_CACHE_DIR`.改用 `W_BIN_MIRROR`(本地資料夾或內網 HTTP,其內之檔仍以清單校驗)、`W_BIN_OFFLINE`、`W_BIN_CACHE`.
- 快取位置由 `%LOCALAPPDATA%\w-mousekey\<提交前 12 碼>\`(非 Windows 為 `$XDG_CACHE_HOME/w-mousekey/...`)改為 `<套件根>/bin-cache/<sha256>/<檔名>`(或 `W_BIN_CACHE`);舊快取夾不再使用,可自行刪除.
- 在本 repo 內開發時不再直接使用 repo 內檔案(原 `_autoHotkey/`、`_screenCapture/` 已移除,執行檔改在 `bin/`),同樣經清單校驗後自快取取得;不想連網時以 `W_BIN_MIRROR` 指向含 `bin/` 實檔之鏡像.修改 `bin/` 內檔案後須依規格重新產生清單(`node toolg/genBinManifest.mjs --commit <含新檔之提交>`).
- 原錯誤碼 `E_NOT_READY`、`E_OVERRIDE`、`E_BAD_FILE`、`E_NO_FETCH` 不再出現,改為上述 `fsEnsureBins` 之錯誤碼.
- 公開入口 `mousekey`、`screen`、`recScp`、`runScp` 等之函數簽名不變.

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-mousekey/WMousekey.html).
