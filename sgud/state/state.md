# 狀態

本檔記載當前已開發功能之最新狀態(只記現況,過程寫入`sgud/exp/experience.md`),與`sgud/rule/rulebook.md`(藍圖)比對即知尚未做到者.接續工作時先讀本檔.過長時依功能類型拆為`state_<類型>.md`,本檔只留索引.

最近更新:2026-12-15(mk1221:改用 wsemi 既有函數〔`fsEnsureBins` 之 `callerOpt`、`fsIsFolder` 之 `followLink`、`genTmpFilePath`、`fsWriteBufferAtomic`、`rd.num`、`trim`、`isPlainObj`〕與低缺陷修正〔讀寫檔錯誤固定詞彙、暫存圖清理、`drawBorderColor`、`button` 之 `null`、`recScp` 解析〕,見下〈改用 wsemi 既有函數與低缺陷修正〉與規則 R14;`version` 未動,未提交);2026-12-14(mk1179:收嚴 mk1168 之殘項——`ckPic` 之 `fdTar`／圖檔不存在訊息改固定詞彙、`keySyntax` 未知多字元主鍵限 `^[A-Za-z0-9_]+$`、`runScp` 全部腳本與步驟於任何點擊前檢測完並取快照、`runScp` 頂層與 `steps` 型別收嚴〔規則 R13-4、R13-5、R13-9〕,見下〈使用者給之名稱、路徑、語法與腳本內容之檢測〉;`version` 未動,未提交);2026-12-14(mk1168:`name`／`names` 須為單一路徑段、`recScp(fp)` 入口檢測與錄製行程 `error`／`exit` 處理、`keySyntax` 自有屬性與空段、`runScp` 腳本元素檢測、`threshold`／`count`／`amount` 範圍、`init` 非函數拒絕、錯誤訊息固定詞彙〔規則 R13〕,見下〈使用者給之名稱、路徑、語法與腳本內容之檢測〉;`version` 未動);2026-12-11(mk906:`mouse*` 座標無效即拒絕、`ckPic` 之 `fdTar`／`modeCompare` 給了而無效即拒絕、測試清理之刪除一律帶重試〔規則 R12〕,見下〈opt 與腳本數值之檢測〉;`version` 未動);2026-12-04(mk896c:`ckPic` 位置類鍵與 `send*` 內容無效即拒絕);2026-12-04(mk896b:決定是否送出實體輸入之參數無效即拒絕、`ensureBins` 拒非一般物件、`init` 只讀一次、`fdTmp` 建夾失敗於截圖前拒絕,見下〈opt 與腳本數值之檢測〉);2026-12-04(mk896,排程第 896 項:數值與布林 opt 之檢測與轉換、自寫寫法改用 wsemi,見下〈opt 與腳本數值之檢測〉與規則 R10;`version` 1.0.100 未動,新版由使用者發布);2026-12-04(mk859:預設全套不跳出有頭瀏覽器、不啟動安裝版、不外連,見下〈預設全套…〉與規則 R09;`version` 未動);2026-11-25(tmk632:需受管瀏覽器之測試改於 `before` 集中取得、失敗不靜默略過,見下〈需受管瀏覽器之取得〉與規則 R08;只改測試與文件,`version` 未動);2026-11-13(pm-mk:測試之瀏覽器改經自有套件 `w-playwright`,見下〈瀏覽器經 w-playwright〉;`version` 未動);2026-11-02(pk-mousekey:npm包檢查測試依dspec〈自有套件之npm發布範圍〉原則2〈套件測試之npm包檢查〉①②改寫,`.npmignore`首段改為`.gitignore`完整抄錄,全套`npm test` 101 passing;`version`未動);2026-10-30(a-mousekey:負載執行器改用wsemi 1.9.33統一版,`wsemi`升至^1.9.33;前一輪tm-mousekey2:真實桌面負載試驗/變異/全套已跑).`package.json`之`version`為1.0.111(mk906 未動,新版由使用者發布).

## 改用 wsemi 既有函數與低缺陷修正(規則R14,mk1221,2026-12-15;`version` 未動,未提交;wsemi 已由主控升至 1.9.115)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| `ensureBins` | 一行 `fsEnsureBins('bin/manifest.json', { pkgRoot, callerOpt: opt })`,不採用鍵與 `E_ARG` 見規則 R10-6;與舊版 30 案對拍 24 同 6 異(注入鍵忽略、`floatingManifestUrl` 存取器拋錯忽略、不可列舉之自有 `names` 讀取) | R02、R10-6 | `unit-inputGuard`(`ensureBins之opt` 6 案),`api-ensureBins` |
| 跟進連結之資料夾判斷 | `ckPic`(`fdTmp`)與 `recScp`(`fp`)皆 `fsIsFolder(…, { followLink: true })`,自寫 `isUsableFolder`／`isFolder` 與過時註解已刪;`ckPic` 之 `fsIsFolder(fdTar)` 不跟進連結(既有,未改) | R10-8 | `unit-inputGuard`(`ckPic` 建 `fdTmp`),`unit-recScpGuard` |
| `waitPics`／`runScp` 之 opt | `timeDelay` 改 `rd.num`(`-0` 現為 `0`);`getTrace` 只收自有之 `onTrace`(`getTrace({ onTrace: rd.read('onTrace') })`,於業務鍵之後讀);先 names 後 opt 之拋錯順序不變 | R14-4 | `unit-optRead`(10 案),`unit-waitPicsTrace`,`unit-runScpTrace` |
| 暫存截圖與存圖 | `screen` 暫存 png 以 `genTmpFilePath` 取名並於 `finally` 刪除;`screenFullSave`、`screenSave`、`compare.writeImage` 以 `fsWriteBufferAtomic`(`createParent: false`);失敗為固定詞彙、保留系統 `code`;中文路徑可寫 | R14-2、R14-3 | `unit-fileIo`(21 案;`stubShot.mjs` 替身,不截圖) |
| 讀檔與解析之錯誤 | `runScp` 讀檔／JSON5 解析、`compare`／`screen` 讀圖為固定詞彙加 `code`(解析失敗附數字行列號,不含內容);**未改**:`getSettings` 之原生讀檔錯誤(含路徑,非本輪範圍) | R14-1 | `unit-fileIo` |
| `drawBorderColor` | 無效(非字串、空字串、無法解析)取 `'#f00'`,debug 時警告,`calcSimilarityAndDraw` 與 `screenAndDrawCircle` 共用 `getDrawColor` | R14-5 | `unit-optValues`(+3 案) |
| `button` 之 `null` | `mouseClick`／`mouseDblClick`／`mouseDrag` 取 `'left'`(其餘帶預設之位置參數已逐一查,無須改) | R14-6 | `unit-inputGuard` |
| `recScp` 之輸出解析 | 抽為內部純函數 `src/recParser.mjs`(跨 chunk 保留尾段、只收 `Click <整數> <整數>`、畸形略過並於 stderr 報數量);修正一 chunk 含兩次點擊而第二段以換行起首、一次點擊被切成兩個 chunk 之遺失與「格式不符得 0 而照記」;`delay` 基準不變 | R14-7 | `unit-recParser`(9 案),`unit-recScpChunks`(7 案) |
| `trim`、`isobj` | `keySyntax` 改 wsemi `trim`、`runScp` 改 `isPlainObj`;對拍 0 差異 | R13-4、R13-5 | `unit-keySyntax`,`unit-fileIo` |
| 文件 | README〈Breaking changes〉增〈檔案讀寫之錯誤訊息、暫存截圖與錄製解析〉並補 `ensureBins`、`button`、`drawBorderColor`、`onTrace` 之變更;`runScp`、`waitPics` 之 JSDoc 補固定詞彙與只收自有之 `onTrace`(README API 表之說明欄取 JSDoc 首句,未變) | — | — |

## 使用者給之名稱、路徑、語法與腳本內容之檢測(規則R13,mk1168＋mk1179,排程第 1168 項＋第 1146 項⑫＋第 1179 項,2026-12-14;`version` 未動,mk1179 未提交)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| `ckPic` 之 `name` | 入口 `chkPath(name,'name',{segment:true})`,先於 opt 之讀取、截圖與寫檔;`'../x'`、`'a/b'`、`'C:x'`、保留裝置名、尾端點或空白、控制字元、`''`、非字串皆拒 | R13-1 | `unit-nameGuard` |
| `waitPics`／`ckPics` 之 `names` | 內部 `src/getNames.mjs`(不對外匯出):字串或非空陣列,逐元素單一路徑段,取快照;非陣列於入口拒絕(原於輪詢中空轉約 90 秒);`[null]`、`[]`、稀疏陣列、存取器、已撤銷之 Proxy 皆拒 | R13-1 | `unit-nameGuard` |
| `recScp(fp)` | 入口 `chkPath(fp,'fp',{file:true})` 且非既有資料夾(mk1221 起經 `fsIsFolder(fp, { followLink: true })`,指向資料夾之連結亦拒),先於 `ensureBins`;`spawn` 同步拋錯、`'error'`、`'exit'`(Ctrl+C 前)以固定詞彙 reject、移除 `SIGINT` 監聽、不寫檔;Ctrl+C 後之流程不變 | R13-2、R13-3 | `unit-recScpGuard`(替身執行檔／子行程),`unit-optValues`(寫檔失敗離開碼),`api-ensureBins`(接線案之 `startRec` 接住替身行程被終止後之 reject) |
| `keySyntax` | 自有屬性查表(`constructor`、`__proto__`、`toString` 等不再當合法鍵)、空段拒收、訊息固定詞彙;**未知多字元主鍵包 `{name}` 前限 `^[A-Za-z0-9_]+$`(mk1179)**,單一字元主鍵不受影響 | R13-4 | `unit-keySyntax` |
| `runScp` 腳本 | 頂層須單一物件或陣列(`null`、數字、字串、布林拒絕,空陣列為明載之無內容);元素須一般物件;`steps` 給了而非陣列拒絕(缺鍵、`null` 為無步驟);**全部腳本物件與步驟(`repeat`、`x`、`y`、`delay`)於任何點擊前檢測並取快照**(`getScript`／`getStep` 為預檢與執行之單一判定),預檢失敗不發 `onTrace` 事件(mk1179);訊息不含給定值 | R13-5 | `unit-runScpTrace`,`unit-optValues` |
| `ckPic` 之不存在訊息 | `opt.fdTar` 非資料夾、`{fdTar}/{name}.png` 非檔案之拒絕為固定詞彙,不回顯路徑與名稱(mk1179) | R13-9 | `unit-optValues`,`unit-waitPicsTrace` |
| `ckPic` 之 opt | `threshold` 限 [-1,1];`dx`~`dy2` 為 `rd.strictNum`;`fdTmp`、`fdTar` 為 `rd.strictPath`(`nonBlank`);`modeCompare` 為 `rd.strictEnum` | R13-6(R10) | `unit-optValues` |
| `mousekey` | `count`、`amount` 限 0~1000 之整數;`button`、`direction` 只收原始型別之字串;`init(opt)` 之 `null` 視為未給、非函數之 `moukey` 拒絕;訊息固定詞彙 | R13-6、R13-7、R13-8 | `unit-inputGuard` |
| `screen.init` | 同 `mousekey.init`(`opt.screenshot` 非函數拒絕) | R13-7 | `unit-inputGuard` |
| 文件 | README〈Breaking changes〉增名稱、檔案路徑、按鍵語法、腳本內容之檢測,更新 `count`／`amount`／`threshold`／`fdTmp`／`fdTar` 列與訊息詞彙;API 表依 JSDoc 重產(`mousekey.init`、`screen.init` 兩列參數改為可選並補說明,新增 `recScp` 一列;公開名稱、參數名、回傳形狀無增減),與 `w-package-tools` 之 `modifyReadme` 產出逐位相同(對副本重產,`changed` 為否) | — | — |

**本輪不動**:`action.mjs`(只剩輸出「待開發」之佔位函數〔經 `WMousekey` 匯出為 `action`〕,其餘為註解掉之舊碼;規則帳本與本檔皆無其條目,只報告)、`package.json` 之 `version`、`script.txt`、`dist/`、`docs/`、AHK 腳本語意、各匯出之名稱與回傳形狀(只更嚴格拒絕,已記入 README).
**待使用者裁示**:`init` 之非函數拒絕(原靜默忽略,與 R10 規則 7「讀取範圍不變」並存,本輪採最小改動);`count`／`amount` 上限 1000 與 `threshold` 範圍 [-1,1] 之取值(理由見規則 R13-6).
**mk1179 行為收嚴(已於 README〈Breaking changes〉載明,待使用者確認)**:`runScp` 之腳本檔頂層為 JSON `null`(及數字、字串、布林)原只印「無內容」而靜默返回,現拒絕(`invalid script: must be an object or an array of objects`),空陣列仍為無內容;`steps` 給了而非陣列原視為空,現拒絕;座標等無效原於執行到該步才拋(已點擊之步驟不可收回),現於任何點擊前拒絕且不發 `onTrace` 事件(原為 `start`→`error`).**待裁示(皆未改)**:單一字元主鍵 `{`、`^`、`!`、`#` 照原樣輸出之處置(保留／包成 `{^}` 等／拒絕);原生 fs／JSON5 錯誤訊息含路徑之固定詞彙化(V20 ⑥);`SPECIALS` 表補 `scroll_lock`.

## opt 與腳本數值之檢測(規則R10,mk896,排程第 896 項,2026-12-04;`version` 未動)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| `ckPic` | opt 經 `getOptReader`,數值使用轉換後之值;`withClick`、`withDrag`、`threshold`、`x`、`y`、`width`、`height`、`dx` 系、`fdTmp`、`fdTar`(非空字串)、`modeCompare`(只收 `'gray'`、`'color'`)給了而無效即拒絕(opt 非一般物件亦拒;未給／`null` 取預設;2026-12-11 起全部鍵皆拒絕類,`opt.debug` 對 `ckPic` 不再有警告);`fdTar` 資料夾不存在之檢查照舊;`fdTmp` 建立失敗於截圖前拒絕(指向資料夾之目錄連結照舊可用);`waitPics`／`ckPics` 轉傳之無效鍵於第 1 輪首次 `ckPic`、任何截圖之前拒絕 | R10 | `unit-optValues`,`unit-inputGuard` |
| `waitPics` | `numMax`(非負安全整數,無效即拒絕)、`timeDelay`(0~2147483647,可小數,無效取預設) | R10 | `unit-optValues`,`unit-waitPicsTrace` |
| `mousekey` | `count`、`amount` 無效即拒絕(未給／`null` 取預設);`mouseClick`／`mouseDblClick`／`mouseDrag`／`mouseScroll` 之座標須為有效數字(wsemi `isenum`;數字字串、小數、負數可,以 `Number()` 後之值送出;其餘含 `''`、`undefined`、`null`、`NaN`、`±Infinity`、布林、BigInt 拒絕,先於 `count`、`button` 檢測,訊息 `invalid <名>: must be a valid number` 不含給定值);`sendChar`／`sendString`／`sendCombo` 只送字串與有限數字,其餘拒絕;`init` 函數鍵只讀一次、讀取範圍不變;7 個函數補 JSDoc | R10 | `unit-inputGuard`,`api-ensureBins` |
| `screen.init`、`ensureBins` | `init` 只讀一次;`ensureBins` 之 opt 非一般物件拒收(`E_ARG`) | R10 | `unit-inputGuard`,`api-ensureBins` |
| `compare` | `useToGray`、`drawBorderWidth`(1~32767)、`drawCircleRadius`(正 int32)、`drawBorderColor` | R10 | `unit-optValues` |
| `runScp` | 腳本 `repeat`／`x`／`y`／`delay` 經 `iseint` 後轉值;`repeat` 給了而無效即拒絕(全部腳本物件檢測完才點擊);`Infinity` 不代表無限(負整數仍是) | R10 | `unit-optValues`,`unit-runScpTrace` |
| `recScp` | 寫腳本檔失敗離開碼 1 | R10 | `unit-optValues`(子行程) |
| `mousekey`,`screen`,`keySyntax` | `isfun`、`fsDeleteFile`、`isestr`、`sep` | R10 | `unit-keySyntax`,`api-ensureBins`(screen) |
| 文件 | README〈Breaking changes〉增〈決定實體輸入與寫入目標之參數:給了而無效即拒絕〉與〈其他數值與布林之檢測與轉換〉;2026-12-11 補座標、`fdTar`、`modeCompare` 列與 API 表(由 JSDoc 產生) | — | — |
| 測試清理 | 測試與 `test/tools/` 之刪除一律經 `test/tools/rmTree.mjs`(遞迴、`maxRetries` 10、`retryDelay` 300),40 處;R06 之 wsemi 統一版與只刪空夾者刻意不套 | R12 | 盤點指令(rulebook R12);全套 |

**目錄連結夾具(規則R11,mk896d,2026-12-04;只改測試與其工具,`src/`、`version` 未動)**:`unit-inputGuard` 之 `ckPic` 建 `fdTmp` 兩案經 `test/tools/dirLink.mjs` 建連結.主機走 `test/_tmp/inputGuard/`;Windows 沙箱掛載夾內不能建(`EPERM`),改走沙箱之系統暫存夾,兩案通過.驗證(依賴 `wsemi` 1.9.101):主機全套 170 passing／12 pending／0 failing(連跑 5 次同數;含 AHK `ExitApp` 實跑案);沙箱只跑 `unit-inputGuard` 14 passing／0 pending／0 failing.沙箱全套未於本輪重跑(前一次 22:02 為 168／12／2,2 失敗即此兩案).

## 預設全套不跳出有頭瀏覽器、不外連(規則R09,mk859,排程第 859 項,2026-12-04;只改測試與文件,`version` 未動)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| 預設 `npm test` | 有頭啟動 0、安裝版瀏覽器啟動 0、實體滑鼠鍵盤輸入 0、外連 0(受管瀏覽器已安裝時);瀏覽器只啟動 headless shell 2 次(`unit-compare`、R07-6) | R09 | 手動(`launchGuard.mjs`) |
| 實機測試開關 | `WMOUSEKEY_REAL_CHROME=1` 才跑 `unit-mousekey`(8 案)、`unit-runScp`(1)、`unit-waitPics`(1)、`unit-ckPic` 實機段(2),共 12 案,否則 pending 並印原因;`launchBrowser()` 未啟用即拒絕 | R09 | `unit-pwWiring`(R07-7,9),`unit-pwOnly`(R07-4) |
| 改走 headless shell | `unit-compare`(4 案)經 `launchHeadlessBrowser()`,取得依 R08;執行產物寫 `test/_tmp/compare/` | R07,R08,R09 | `unit-compare`,`unit-pwWiring`(R07-8),`unit-pwInstall`(PI-7c) |
| 替身 | `unit-ckPic` 替身段(3 案,截圖與滑鼠以替身);`fakeDesktop.mjs` 走 headless shell 並自設開關 | R09 | `unit-ckPic` |
| 外連 | 測試中之 `npm pack` 帶 `--no-update-notifier` | R09 | `unit-npmPack`,`unit-binManifest` |
| 已知 | `test/imgs/` 內舊的三個產物檔(`screenshot.png`、`cropped_b.png`、`cropped_c.png`)已不再被測試寫入或讀取,2026-12-04 依主控裁示刪除;`unit-screen`、`api-ensureBins` 仍會實際截桌面圖與執行 AutoHotkey 之無輸入腳本(無視窗) | — | — |
| 實機路徑本輪驗證 | 以替身桌面 12 案過;開關開啟之真實啟動以攔截器擋下確認指向安裝版有頭 Chrome;**真實桌面未重跑**(本機有人使用) | R05,R09 | 手動 |

## 瀏覽器經 w-playwright(規則R07,pm-mk,排程第 442 項,2026-11-13)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| 依賴 | `package.json`:移除 `playwright`(dev),加 `w-playwright ^1.0.1`(dev);`node_modules/w-playwright`=1.0.1,其依賴 `playwright-core` 精確 1.64.1;`src/`,`toolg/` 無任何 Playwright 引用,`toolg/gDistRollup.mjs` 之 external／globals 不需改 | R07 | `unit-pwOnly`(R07-2) |
| 啟動點 | `test/tools/helper.mjs` 兩個入口:`launchBrowser()`(`headless: false, channel: 'chrome'`;4 個實機檔,須開關)、`launchHeadlessBrowser()`(`headless: true`;`unit-compare`);每檔各啟動一次 | R07,R09 | `unit-pwOnly`(R07-3,3b,4),`unit-pwWiring`(R07-5~9) |
| 替身桌面 | `fakeDesktop.mjs` 改以 `wpw.setBrowserTypeForTest` 強制無頭;4 個桌面測試檔 12 passing(2026-11-13,`badpw` 0→0) | R05,R07 | 手動 |
| 全庫盤點 | R-PW-ONLY 兩條指令 0 命中(防空集合以 w-playwright `src/_pw.mjs` 為正例);啟動點全集 2 處 | R07 | `unit-pwOnly` |
| README | 新增〈開發與測試之瀏覽器(經 `w-playwright`)〉:安裝、`ensureChromium()`、離線 `PLAYWRIGHT_BROWSERS_PATH`、真 Chrome 須安裝、守門參數與原因、不支援之環境變數、行為變更 | — | — |

## 需受管瀏覽器之取得(規則R08,tmk632,排程第 632 項,2026-11-25)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| 取得點 | `unit-pwWiring` 之子 `describe('R07-6 真路徑(需受管瀏覽器)')` 之 `before`:`this.timeout(PW_INSTALL_BUDGET_MS + 60000)`(=960000 ms)後 `await ensurePwBrowserOrSkip()`;R07-6 之 `it` 不再取得(仍受全域 180000,只啟動已備妥之 headless shell) | R08 | `unit-pwInstall`(PI-7) |
| 共用工具 | `test/tools/pwInstall.mjs`:`PW_INSTALL_BUDGET_MS`=900000、`createPwBrowserTool`、`ensurePwBrowser`(同行程一次,失敗亦記憶,訊息附輸出末段與 `cause`)、`ensurePwBrowserOrSkip`;子行程夾具 `pwInstallChild.mjs` | R08 | `unit-pwInstall`(PI-1~PI-9) |
| 略過語意 | 預設取得失敗即 `before` 紅(不連累 R07-5);僅 `W_BIN_OFFLINE` 為 `1`/`true`(載入時讀取)才略過並輸出 `[pw-browser] 略過…`;全庫無 `autoInstall` | R08 | `unit-pwInstall`(PI-4,PI-5,PI-7b,PI-8,PI-8b,PI-9) |
| README | 〈開發與測試之瀏覽器〉補〈受管瀏覽器之取得與網路需求〉:首次需連網約 131 MB、預算、失敗即失敗、`W_BIN_OFFLINE`、下載主機變數、離線目錄須可寫 | — | — |
| 沙箱 | `sbx-run` 之沙箱未掛瀏覽器目錄 ⇒ 每次沙箱全套 R07-6 之 `before` 真下載一次(實測見〈驗證紀錄〉);須有對外網路 | R08 | 手動(`sbx-run`) |

## 計時器相關之測試(規則R05,tm-mousekey)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| `waitPics` | 加選用`opt.onTrace`(事件`round/check/wait/found/giveUp/error`,JSDoc與README已列);未傳回調時行為不變 | R05 | `unit-waitPicsTrace`(輪次、等待間隔以假時鐘驗證、五種回調、事件契約)9案 |
| `runScp` | 加第2參數`opt`(選用)與`opt.onTrace`(事件`empty/start/step/stepWait/repeatWait/repeat/error/finish`);`runScp(inputFile)`呼叫不變 | R05 | `unit-runScpTrace`(步間/重複延時以假時鐘驗證、錯誤路徑、無限重複、五種回調、事件契約)10案 |
| `ckPics` | 不加`onTrace`(固定1500ms停頓非輪詢,無測試) | R05 | — |
| 4個需真實桌面之測試檔 | 12項盤點項目(9案+2輔助站點+1 B類案,約30處固定延時)全改條件同步(`helper.mjs`之`waitPageReady/waitTargetOnScreen/waitTyped/waitSelectAll/waitText/waitEvents/focusInputByPhysicalClick`,`launchBrowser`注入事件紀錄器);`unit-waitPics`補點擊送達斷言.**真實桌面已實跑**(2026-10-30,`--lock-exclusive`,使用者未操作):新測試12 passing(約12 s),全套`npm test` 91 passing(19 s);2026-10-29舊版快照9案落空之原因為使用者當時正在操作VS Code、Windows前景鎖使Chrome無法到前景(見規則帳本〈需真實桌面之測試之前置〉) | R05 | `unit-mousekey`,`unit-runScp`,`unit-ckPic`,`unit-waitPics`(`--lock-exclusive`) |
| 替身桌面 | `test/tools/fakeDesktop.mjs`:無頭Chrome+Playwright模擬OS層輸入與桌面截圖,舊/新4個桌面測試檔不改即可實跑;2026-10-29於其上:舊/新測試皆12/12綠,變異(輸入不送達、送錯字元、右鍵當左鍵、雙擊單擊、滾輪反向、sendCombo不送出、ckPic不點擊、runScp不點擊)新測試全數抓到,非缺陷之時序變異(輸入延後1500ms)舊測試9/12轉紅、新測試0/12.**不取代真實桌面實跑**(真實桌面已於2026-10-30另跑,見下列) | R05 | 手動(`NODE_OPTIONS=--import=<fakeDesktop.mjs網址>`) |
| 負載試驗器 | `test/tools/loadTrial.mjs`,`loadPreload.mjs`為**wsemi 1.9.33統一版**(2026-10-30,兩檔同時整份複製自`node_modules/wsemi/test/tools/`,位元組全等,不各自修改);環境變數`WSEMI_LT_PROBE/LAG/DIAG`(原`MKEY_LT_*`已廢);不退出之失敗鍵`(mocha did not exit)`;`--hang-sec`(別名`--exit-grace`,預設30)、`--run-max`(預設900秒,0為不限)、`--guard <腳本>`(每輪前先跑,離開碼非0即停止其後各輪、離開碼3)、`--diag` | R05,R06 | `unit-loadTrial`(8案,不需桌面,`--lock`);不需桌面之子集以`loadTrial`實跑一次(`--runs 3 --lag 400:1000`,38 passing×3,0失敗,每次自行退出) |
| 真實桌面負載試驗(2026-10-30,每組5次,舊=`git archive HEAD`快照+舊測試,每輪前前景確認) | **8壓力行程**:舊2/5次有失敗(3個`after all` hook於30 s逾時+1個連鎖:hook逾時後遲到之`restoreBin`改回環境變數,後檔找不到截圖exe),新0/5(再補5次共0/10);舊+僅加hook逾時修補1/10次(整個`unit-mousekey`7案+`runScp`1案落空,該檔桌面截圖相似度0.53見不到目標圖),新0/10.**阻塞400:1000**、**重度阻塞1500:3000**:舊0/5、新0/5(依規格P7失敗率無從比較).平均單次耗時舊→新:cpu 78.7→29.0 s、lag 27.2→15.1 s、heavy 34.0→15.6 s;案耗時加總縮短約58~65%.新測試在負載下共20次(桌面檔;另無負載煙霧1次)+45次(onTrace測試,含較密阻塞300:500、700:1000)0失敗,每次mocha皆自行退出,壓力行程PID皆回驗已結束 | R05 | 手動(`run-all.sh`之作法見下) |
| 真實桌面變異(2026-10-30) | 9項(輸入不送達、送錯字元、右鍵當左鍵、雙擊單擊、滾輪反向、sendCombo不送出、ckPic不點擊、runScp不點擊、時序變異「送達延後1500ms」)**新測試全數抓到**:舊/新失敗數 9/10、3/3、1/1、1/1、1/1、1/1、1/2、1/1;**非缺陷之時序變異**舊9/12轉紅、新0/12.舊測試對這些變異之涵蓋不退步,新測試對「輸入不送達」「ckPic不點擊」更強(補點擊送達斷言) | R05 | 手動 |

重跑真實桌面(桌面可用時:工作階段未鎖定、未中斷,開始前 200 秒起至結束無人操作遠端桌面〔Windows 前景鎖〕;**須先設 `WMOUSEKEY_REAL_CHROME=1`,否則全部略過(R09)**):主控之安靜執行器 `quiet-run --lock-exclusive --name mousekey-desk -- node node_modules/mocha/bin/mocha.js --no-parallel test/unit-mousekey.test.mjs test/unit-runScp.test.mjs test/unit-ckPic.test.mjs test/unit-waitPics.test.mjs --timeout 180000`;負載試驗以`test/tools/loadTrial.mjs --out tmp/<名> --runs 5 --burners 8|--lag 400:1000|--lag 1500:3000 -- <同上mocha參數>`(單次mocha預設逾900秒即判不退出,逾15分之單次須加`--run-max 0`).舊版對照可用`git archive <提交> -o tmp/x.tar`解到`tmp/`副本(`--cwd`),`node_modules`沿父目錄解析;**舊版會盲目鍵入,須加`--guard <前景確認腳本>`**(前景確認腳本之作法:開有頭Chrome載入`test_mousekey.html`,用改造後helper的`waitPageReady`、`waitTargetOnScreen`見到目標圖後才實體點擊並確認mousedown與`#result`,見到目標前不送任何輸入;失敗即停,不得盲跑).長作業以`nohup`detached、單次`--lock-exclusive`內合併跑(`bash`腳本依序執行,最後一段`npm test`以不帶鎖旗標之`quiet-run`取摘要).

## 外部執行檔取得與npm包內容(規則R01~R04)

| 項目 | 現況 | 規則 | 測試 |
| --- | --- | --- | --- |
| 外部執行檔 | 依制式規格(主控跨套件規格 dspec〈外部執行檔之存放下載校驗與離線〉),A類,釘選模式;8檔在repo`bin/`(`AutoHotkey64.exe`,6個`z*.ahk`,`screenCapture_1.3.2.exe`),不入npm包 | R02 | `api-ensureBins`,`unit-binManifest` |
| 清單 | `bin/manifest.json`由`toolg/genBinManifest.mjs`產生,釘選提交`949e2af6fbc8ccfe53ff8addb88b61e379eb130b`,8檔sha256與大小(與舊`1bb3f051…`清單逐一相同) | R03 | `unit-binManifest` |
| 取得入口 | `src/ensureBins.mjs`(轉呼叫wsemi 1.9.27`fsEnsureBins`,`pkgRoot`=本檔上一層,不轉傳`floatingManifestUrl`);`WMousekey.ensureBins`屬性;`mousekey`,`screen`,`recScp`已改經它取得路徑,各取所需之檔 | R02,R04 | `api-ensureBins`(T3~T7,接線) |
| npm包內容 | 2026-11-02 `npm pack --dry-run` 118檔:`bin/`只有`manifest.json`;無`.exe/.ahk/.bat/.cmd/.chm/.dll/.zip`等外部執行檔類,無`bin-cache/`,無`CLAUDE*.md`,`tmp/`,`.env`;`dist/`,`src/`,`README.md`,`LICENSE`,`SECURITY.md`,`package.json`入包;`sgud/`(3檔),`test/`(31檔,含`test/tools/`9),`docs/`,`toolg/`,`pic/`,`g*.mjs`,`script*`,開發設定檔依dspec原則1隨包;執行期`src/+dist/+bin/`16檔462,076位元組(單檔最大241,465) | R01 | `unit-npmPack`(8案),`unit-binManifest`(T1) |
| 忽略規則 | `.npmignore`(原則2第1條,有外部執行檔):首段=`.gitignore`完整抄錄(含`/bin-cache/`),其後`/bin/*`,`!/bin/manifest.json`,`/test/_tmp/`及副檔名兜底`*.exe *.ahk *.bat *.cmd *.chm`(皆加註);`.gitignore`:`/bin-cache/`;`.gitattributes`:`bin/** binary` | R01 | `unit-npmPack`(首段抄錄,夾具),`unit-binManifest` |
| 已移除(原則14,無相容層) | `_autoHotkey/`,`_screenCapture/`,`src/binEnsure.mjs`,`src/binManifest.mjs`,`src/getAhk.mjs`,`src/getScreenCapture.mjs`;環境變數`WMOUSEKEY_AHK_DIR/SCREENCAPTURE_EXE/CACHE_DIR`;`WMousekey`之`getAhk/ensureAhk/getScreenCapture/ensureScreenCapture` | R02 | `unit-binManifest`,`api-ensureBins` |
| 2026-11-13 檔數 | `npm pack --dry-run` 121檔(`sgud/` 4,`test/` 33含`test/tools/` 9;較上列118檔多`unit-pwOnly`,`unit-pwWiring`,`sgud/feedback/feedback.md`);`bin/`仍只有`manifest.json` | R01 | `unit-npmPack` |
| README | 〈外部執行檔〉(含`W_BIN_CACHE/MIRROR/OFFLINE`與離線部署)、〈開發與測試之瀏覽器(經 `w-playwright`)〉與〈Breaking changes〉 | — | — |
| rollup | `toolg/gDistRollup.mjs`之external/globals補`url`,`stream`,`stream/promises`(原已有`os`,`crypto`,`child_process`);已以`tmp/`重建UMD驗證:`require()`所得物件含`ensureBins`,`ensureBins`之套件根為`dist/`上一層 | R02 | 手動(見經驗) |

## 驗證紀錄

- 2026-12-15(mk1221;規則 R14;`version` 未動;主機,非沙箱;未提交):
  - 全套(`npm test`,測試鎖):改前 234 passing／12 pending／0 failing;改後兩次皆 288 passing／12 pending／0 failing(52～58 秒);12 pending 名單與改前相同(實機段,R09);passing 與改前對照:233 項同名同過、1 項因語意改變而改名(`button` 之「未給取 'left'」改「未給與 null 取 'left'」)、新增 55 項(合計 288);兩次之 passing 與 pending 名單逐項相同.
  - 修前紅(HEAD 之 `src/` 鏡像根配最終測試,逐檔):`unit-fileIo`(21 案)5 passing／16 failing、`unit-recScpChunks`(7 案)1／6、`unit-optRead`(10 案)2／8、`unit-optValues` 新增 3 案 1／2、`unit-inputGuard` 新增之 `button` 之 `null` 案與 `ensureBins` 3 案皆紅;`unit-recParser` 為新模組(修前無法載入).綠者皆為行為保持案(成功路徑存圖、頂層單一物件、舊格式之錄製、`fp` 為指向資料夾之連結之拒絕〔舊自寫 `isFolder` 亦跟進連結〕、`timeDelay` 與 `drawBorderColor` 之有效值).
  - 對拍(離線,腳本與輸出另存):`ensureBins` 30 案 24 同 6 異(差異即不採用之注入鍵、存取器拋錯、不可列舉之自有 `names`,皆為規格內之改變);`waitPics` 之 `timeDelay` 35 值僅 `-0`／`'-0'` 之事件值由 `-0` 變 `0`,names × opt 64 格 8 異(已撤銷之 Proxy 與存取器拋錯由原生 `TypeError` 改固定詞彙);`trim`(lodash 對 wsemi)337,460 字串 0 差異;`isobj` 對 `isPlainObj` 於 JSON5 可產生之值域 0 差異(差異只在類別實例與自訂原型物件,JSON5 無法產生).
  - 變異(主控 mutcheck,改動行 190 項,`--test-files` 為 15 檔〔排除實際截桌面之 `unit-screen`、`api-ensureBins`〕,`--bail --test-timeout 20000`):首輪 175 殺／14 存活／1 逾時;存活 12 項補案後以 `--rerun` 轉被殺、逾時 1 項(`waitPics` 之 `getOptReader` 第 2 引數改 `undefined`,忽略 opt 後 `unit-optRead` 之 `before` 空轉逾時)以 `--timeout-min 150` 重跑轉被殺、2 項等價(`isColorStr` 之 `catch` 不回傳:`getOptReader` 之 check 須恰為 `true`,`undefined` 同 `false`;`runScp` 之 `getOptReader` 之 tag 引數:只用於 `rd`／`rd.warn` 之警告,`runScp` 只呼叫 `rd.read`),等價證據為 93 案 0 差異加 2 項負對照之對拍腳本;重跑摘要 `killed 13/13 survived 0 timeout 0 gone 0`;兩次跑完 `src/` 與原檔逐位相同.
  - eslint:`src/` 新增 0 問題(餘 `action.mjs` 4、`runScp.mjs` 之 `inf` 迴圈條件 1 為既有);本輪新增之測試檔 0 問題;private-guard CLEAN.
  - 不涉及之項目:AutoHotkey 實跑、真實桌面案(照既有 skip 條件,12 pending);`unit-screen`、`api-ensureBins` 於全套中照既有條件執行(其實際截圖為既有行為,本輪未另驅動桌面);未提交、未發布、`version`／`script.txt`／`dist/` 未動.

- 2026-12-14(mk1179;規則 R13-4、R13-5、R13-9;`version` 未動;主機,非沙箱;未提交):
  - 全套(`npm test`,測試鎖):改前(HEAD)223 passing／12 pending／0 failing;改後兩次皆 234 passing／12 pending／0 failing,12 pending 之名單與改前相同(實機段,R09);passing 與改前對照:220 項同名同過、3 項因語意改變而改名(座標無效之事件序列、`steps` 之序號訊息、頂層 `null` 不再為無內容)、新增 11 項(合計 234).
  - 修前紅(HEAD 之 `src/` 鏡像配最終測試,四檔):88 passing／9 failing,紅者皆為本輪之變更案;修後同四檔 97 passing／0 failing.
  - 對拍(`keySyntax` 新舊,語料 70347 筆含經下游 `normalizeKey` 之 45414 筆):新版與舊版逐位相同 36094 筆(單一字元 2624、白名單內之 `{name}` 包裝 2425),不合白名單而依預言機應拒者 34253 筆皆拒且訊息固定,不一致 0;三個變異體(去掉白名單、白名單多放 `-`、單一字元亦套白名單)各得 34253／325／1616 筆不一致,證明工具有鑑別力.
  - 變異(主控 mutcheck,改動行,`--test-files` 為 `unit-keySyntax`、`unit-runScpTrace`、`unit-optValues`、`unit-waitPicsTrace`,`--bail --test-timeout 20000`):94 項殺 91、存活 3 項(`getDelay` 無效時回傳值 `0` 改 `(-1)`／`undefined` 2 項等價;`size(scripts)` 之引數改 `undefined` 1 項補進度輸出案後被殺)、逾時 0、`crash-only` 0;指名之十項變異(`--custom`:去掉白名單、預檢只及第 1 步或第 1 個腳本之 `x`／`y`／`repeat`、`steps` 與頂層非陣列照收、兩處固定詞彙改回路徑回顯等)皆被殺.
  - README API 表與 `w-package-tools` 之 `modifyReadme` 於副本重產之結果逐位相同(`changed` 為否).
  - eslint:新增 0 問題;`runScp.mjs` 之 `inf` 迴圈條件 1 項為既有(HEAD 即有).
  - 不涉及之項目:AutoHotkey 實跑、真實桌面案(照既有 skip 條件,12 pending);未提交、未發布、`version`／`script.txt`／`dist/` 未動.

- 2026-12-14(mk1168;規則 R13;`version` 未動;主機,非沙箱):
  - 全套(`npm test`,測試鎖):改前 184 passing／12 pending／0 failing;改後兩次皆 223 passing／12 pending／0 failing,12 pending 之名單與改前相同(實機段,R09);passing 與改前對照:179 項同名同過、5 項因斷言改變而改名(`count`／`amount` 上限、`threshold` 範圍、`keySyntax` 分割、`recScp` 寫檔失敗之夾具)、新增 39 項(合計 223).
  - 全套首跑於載入 `api-ensureBins` 後中止(離開碼 7,無測試失敗計數):該檔之 `startRec` 不等待也不接住 `recScp` 之 Promise,替身行程於 `afterEach` 被終止後,`recScp` 依 R13-3 以固定詞彙 reject,成為未處理之 rejection,`opencv.js` 之處理器將其改拋而使整個 mocha 行程中止.已於 `startRec` 接住(`.catch(() => {})`)修正測試夾具;`src/` 無改.(舊行為為無聲掛住,故此夾具從未需要接住.)
  - 修前紅(HEAD 鏡像根配最終測試,逐檔):`unit-nameGuard` 4 passing／10 failing、`unit-recScpGuard` 1／8、`unit-inputGuard` 20／8、`unit-keySyntax` 18／4、`unit-optValues` 36／6、`unit-runScpTrace` 11／2,共 38 紅;綠者皆為正向對照與未改行為.
  - 變異(主控 mutcheck,改動行,`--test-files` 為上列六檔,`--bail --test-timeout 20000`):最終樹 275 項殺 271、存活 4 項皆等價(`modeCompare` 預設值、`recScp` 內 `isFolder` 之 catch 回傳值、`toToken` 之無效回傳值、成功路徑 `process.exit(0)` 之引數)、`crash-only` 0、逾時 0(`recScp` 5 項原僅以行程崩潰擊殺,補強 `unit-recScpGuard` 之 `waitSpawn(n, p)` 後改由具名案擊殺);前一輪(同 `src/`)265／275,存活 10 項中 6 項補案後轉被殺、4 項等價;指名之 4 項變異(去掉 `name` 單段檢測、去掉 `fp` 入口檢測、去掉 `'error'` 監聽、自有屬性查表改 `obj[k]`)與 `'exit'` 監聽之同類變異皆被殺.
  - eslint:新增 0 問題;餘 5 項皆既有(`action.mjs` 4、`runScp.mjs` 之 `inf` 迴圈條件 1).
  - 不涉及之項目:AutoHotkey 實跑、真實桌面案(照既有 skip 條件,12 pending);未提交、未發布、`version`／`script.txt`／`dist/` 未動.

- 2026-12-11(mk906;規則 R10、R12;`version` 未動;主機,非沙箱):
  - 全套(`npx mocha --no-parallel "test/*.test.mjs"`):改前 170 passing／12 pending／0 failing;改後兩次皆 184 passing／12 pending／0 failing,12 pending 之名單與改前相同(實機段,R09).
  - 修前紅:HEAD 鏡像根配本輪測試,`unit-inputGuard`＋`api-ensureBins`＋`unit-optValues` 75 passing／12 failing(紅者皆為本輪之變更案,正向對照皆綠);修後 87 passing.
  - 變異(主控 mutcheck,改動行,`--test-files` 為上列三檔):61 項殺 59,存活 2 項為 `modeCompare` 預設值改 `undefined`／`''`,等價(`rd.strict` 只在未給時回傳預設且不驗預設;`modeCompare` 只用於 `=== 'color'`).
  - eslint 0 問題;README API 表與 `w-package-tools` 之 `modifyReadme` 產出逐位相同.
  - 外審(唯讀,審查副本):7 項核對皆無發現;另 2 條皆屬本檔之文字(`version` 舊值、dist 一致之舊敘述),已更正;程式與測試未因外審而改.

- 2026-12-04(mk859,排程第 859 項,規則 R09;只改測試與文件,`version` 未動;主機,非沙箱):
  - `npm test`:117 passing／12 pending／0 failing(12 pending = `unit-mousekey` 8、`unit-ckPic` 實機段 2、`unit-runScp` 1、`unit-waitPics` 1,各印 `[real-chrome] 略過…`).
  - `launchGuard` 包住全套(npm 快取指空夾):瀏覽器啟動只有 headless shell 2 次,`block-*`/`browser-net` 皆 0.改前同法:安裝版有頭 Chrome 啟動嘗試 5 次、測試起之 `npm pack` 連 registry 1 次.
  - 開關開啟(攔截器下)4 檔:各嘗試啟動有頭安裝版 `chrome.exe` 一次而被擋,實體輸入未達.替身桌面:4 檔 12 案+`ckPic` 替身段 3 案全過.
  - 受管瀏覽器缺失(空夾+本機不通下載主機):`unit-compare` 非離線 `before` 紅,`W_BIN_OFFLINE=1` 時 4 pending 並印原因.
  - 變異 13 項皆被抓到;`npm pack`(125 檔,`bin/` 只有清單)於乾淨目錄離線安裝,main 與 `src` 入口匯出 12 鍵相同.

- 2026-11-25(tmk632,排程第 632 項,規則 R08;只改測試與文件,`version` 未動):
  - 空瀏覽器夾(`PLAYWRIGHT_BROWSERS_PATH` 指 `./tmp/` 空夾,不動 `%LOCALAPPDATA%\ms-playwright`)跑 `unit-pwWiring`:2 passing,取得 13.2 秒、`[pw-browser]` 行「安裝程序 1 次, 下載動作 3 次」,夾內三項(`chromium_headless_shell-1255`、`ffmpeg-1013`、`winldd-1007`)皆有 `INSTALLATION_COMPLETE`.
  - 取得失敗(下載主機指向本機未監聽埠+空夾):新 `unit-pwWiring` 1 passing／1 failing(R07-6 之 `before` 紅,R07-5 仍綠,用 1.5 秒);舊版(HEAD)同條件 1 passing／1 pending、離開碼 0(靜默略過).
  - 慢網路(500 KB/s 限速鏡像,空夾):舊版 R07-6 `Timeout of 180000ms exceeded`(zip 僅下載 80.7 MB);新版 2 passing,取得 297.3 秒,鏡像紀錄 zip 129,830,431 B(288.9 秒)、ffmpeg、winldd 各恰 1 筆完成.
  - 沙箱全套(`sbx-run`,一般配置,最終程式碼):121 passing／0 failing／0 pending(3 分 46 秒);沙箱未掛瀏覽器目錄,R07-6 之 `before` 真下載 3 項、22.8 秒(沙箱有對外網路).
  - 發布包配置(`npm pack` 解開、複製 `node_modules` 與 `bin/` 夾具〔`bin/` 執行檔依 R01 不入包〕,沙箱):不排除任何檔之全跑(網址遮罩加入前之版本)112 passing／8 failing／1 pending,失敗與 pending 全在 `unit-binManifest`(3 failing＋1 pending)與 `unit-npmPack`(5 failing)——發布包無 `.gitignore`、無 `.git`,且夾具 `bin/` 實檔使包內容檢查必敗;排除此二檔(mocha `--ignore`)之最終程式碼再跑:104 passing／0 failing／0 pending(R07-6 之 `before` 真下載 3 項、21.5 秒);此二檔於一般配置全綠.
  - 失敗訊息之安裝輸出末段已遮罩網址整串(診斷輸出與遮罩規格 D3;PI-3 驗,另以「不遮罩」變異擊殺).
  - `unit-pwInstall` 13 案;36 項變異(工具 21＋`unit-pwWiring` 結構 12＋他處新增 3)全數擊殺,`sha256` 回驗還原.eslint 0 問題;private-guard CLEAN.

- 2026-10-30(a-mousekey,第184項):`unit-loadTrial`(R06,8案)主機`--lock`綠(約4 s);7項變異皆使對應案轉紅;`loadTrial`以本套件用法實跑不需桌面之子集(`unit-waitPicsTrace`,`unit-runScpTrace`,`unit-keySyntax`,`unit-compare`,`--runs 3 --lag 400:1000`)3輪皆38 passing、0失敗、每次自行退出;全套`npm test`經`sbx-run`(Windows沙箱,快照執行)99 passing(原91+8),0 failing,0 pending,耗時約2分.

- 2026-10-29(bin-mousekey):新測試`api-ensureBins`(T3~T7與接線),`unit-binManifest`(T1,T2含提交位元組),`unit-npmPack`(更新)全綠;修前紅(HEAD之`src/`配新測試)、變異皆見任務報告`agent-out/bin-mousekey-修正報告.md`.舊`unit-binEnsure`(48),`unit-binConcurrent`(3),`api-ghDownload`(7),`unit-binManifest`(舊4)隨自寫程式刪除.
- 真實執行(L5):本機鏡像供檔,快取路徑含中文,`mousekey.sendString('')`經真AutoHotkey成功,`screen.screenFullSave`得真PNG,快取內`AutoHotkey64.exe`可執行.

- 2026-11-18(eb1,wsemi 1.9.64 V20連動):離線缺檔(`E_OFFLINE_MISSING`)之訊息只列檔名與準備方法,sha256,大小,`cachePath`,`mirrorPath`,來源網址改由`err.missing[]`讀取;`api-ensureBins`之兩個T6案改驗結構欄位(訊息只斷言含檔名且不含sha256與路徑),`src/`無包裝故未改,README〈外部執行檔〉已補`err.missing[]`範例.

## 已知缺口與待辦

- (低,既有)錯誤訊息回顯給定值(dspec K9):以樣板字串回顯者已於 mk1168、mk1179 全數改為固定詞彙(盤點指令見規則 R13 站點全集);原生 fs／JSON5 錯誤(`runScp` 之讀檔與解析、`compare`、`screen` 之讀寫檔)已於 mk1221 改固定詞彙加 `code`(規則 R14-1、R14-2);**`getSettings` 之 `readFileSync` 錯誤(含路徑)尚未改**,待裁示;進度輸出 `console.log` 仍回顯名稱(非錯誤訊息).
- `keySyntax` 單一字元主鍵若為 AutoHotkey Send 之特殊字元(`{`、`^`、`!`、`#`)仍照原樣輸出(不能形成指令,但為不完整之按鍵序列;mk1179 觀察,未改,待裁示);`SPECIALS` 表無 `scroll_lock`,`Scroll_Lock` 輸出 `{Scroll_Lock}`(AutoHotkey 鍵名為 `ScrollLock`;既有,未改).
- M9(`recScp` 之 `spawn` 改 `execCliSession`)未做:須實跑 AutoHotkey 驗證(R10);mk1168 已於 `recScp` 本身補 `spawn` 之 `'error'`／`'exit'` 處理(規則 R13-3),不依賴 `execCliSession`.
- `src/action.mjs`:自首次上傳起即為「待開發」佔位(函式本體只 `console.log('待開發')`,原設計之本體整段註解掉;`src/WMousekey.mjs` 匯入並匯出為 `action`).規則帳本與本檔皆未列為未完成功能,故不依帳本判為預期功能,亦未刪(死碼處置:只提出,mk1168、mk1179 盤點皆只報告).

- `dist/w-mousekey.umd.js`(含`.map`)由發布流程以`node toolg/gDistRollup.mjs`產製:現存者為 1.0.111 發布時之建置,**不含 mk906 之改動**(座標檢測、`fdTar`／`modeCompare` 無效即拒絕;dist 內無 `must be a valid number`),以 `main` 引用者於下次發布前仍為舊行為;發布時重建即一致,不另列待辦.
- `docs/`(JSDoc靜態站)未重新產製,仍是舊內容,屬`npm run deploy`之發布流程.
- 需可見Chrome與真實滑鼠之測試(`unit-mousekey`,`unit-ckPic`,`unit-runScp`,`unit-waitPics`)已於2026-10-30在真實桌面實跑(全套91 passing);跑時須自開始前200秒起至結束無人操作遠端桌面(Windows前景鎖;見規則帳本).
- 4個桌面測試檔之`after`以`restoreBin()`還原`process.env.W_BIN_*`並刪`test/_tmp/<tag>`:該hook若逾時(滿載時`browser.close()`過慢),`restoreBin`會在其後遲到執行,把環境變數改回前一檔之舊值,下一檔的`ensureBins`即找不到截圖exe(舊版快照8壓力行程第2次執行實見該錯誤,訊息所指快取路徑為`_tmp/mousekey/`;「遲到之`restoreBin`改回環境變數」為由此推得之機制,未另行重現);新測試以`this.timeout(120000)`緩解,未改`binEnv.mjs`之還原方式.
- `test/tools/helper.mjs:checkScreen`仍把截圖本身之任何失敗當成無桌面而略過(既有);截圖exe取得失敗(鏡像或清單有誤)則直接拋錯,不略過.
- AutoHotkey之`license.txt`(GPLv2)隨`_autoHotkey/`刪除;README註明授權與官方連結,是否需把授權文字放回repo待使用者裁示.
- 發布由使用者進行;發布後可再以真實網址跑一次`ensureBins()`(本輪全部為本機替身,規格§9亦建議).
- 修改`bin/`內被列檔時須重新產生清單(規則R03).
