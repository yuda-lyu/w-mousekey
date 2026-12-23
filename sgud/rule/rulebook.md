# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

## 索引

| 規則 | 一句話 | 對應測試 |
| --- | --- | --- |
| R01 | npm包不得含外部執行檔與其附屬,`bin/`下只有`manifest.json`入包;其餘git版控內容(`sgud/`,`docs/`,`test/`,`toolg/`等)依dspec〈自有套件之npm發布範圍〉隨包 | `test/unit-npmPack.test.mjs`,`test/unit-binManifest.test.mjs`(T1) |
| R02 | 外部執行檔之存放/下載/校驗/離線一律依制式規格,經`src/ensureBins.mjs`(wsemi `fsEnsureBins`)取得 | `test/api-ensureBins.test.mjs`(T3~T7),`test/unit-binManifest.test.mjs` |
| R03 | `bin/manifest.json`由`toolg/genBinManifest.mjs`產生,與repo`bin/`實檔及釘選提交內位元組一致 | `test/unit-binManifest.test.mjs`(T2,M4) |
| R04 | 各公開入口只經`ensureBins`回傳之路徑啟動執行檔,不直連、不用舊路徑,交換檔不寫執行檔所在夾 | `test/api-ensureBins.test.mjs`(接線) |
| R05 | 計時器相關之測試以事件同步(`opt.onTrace`+條件式等待+假時鐘),固定延時只作看門狗上限;桌面測試`--lock-exclusive`;規格見dspec | `test/unit-waitPicsTrace.test.mjs`,`test/unit-runScpTrace.test.mjs`,4個桌面測試檔 |
| R06 | 負載執行器`test/tools/loadTrial.mjs`,`loadPreload.mjs`為wsemi統一版,兩檔同時整份複製自`node_modules/wsemi/test/tools/`、位元組全等、不各自修改;環境變數`WSEMI_LT_*` | `test/unit-loadTrial.test.mjs` |
| R07 | 測試啟動之 Chromium 系瀏覽器一律經自有套件 `w-playwright`(dev 依賴),不直接依賴或匯入 `playwright`／`playwright-core`(全庫規則 R-PW-ONLY、R-PW-WIRING 之本套件落實);啟動點收斂為 `test/tools/helper.mjs` 之 `launchBrowser()`(有頭)與 `launchHeadlessBrowser()`(headless shell) | `test/unit-pwOnly.test.mjs`,`test/unit-pwWiring.test.mjs` |
| R08 | 需 Playwright 受管瀏覽器(headless shell,約 130 MB)之測試,於 `before` 集中取得(`test/tools/pwInstall.mjs`,時限對齊安裝預算 `PW_INSTALL_BUDGET_MS`=900000),不在 `it` 內取得;取得失敗即失敗,只有明確離線(`W_BIN_OFFLINE`)才略過並輸出原因 | `test/unit-pwInstall.test.mjs`,`test/unit-pwWiring.test.mjs`(R07-6) |
| R09 | 預設 `npm test` 0 次有頭啟動、0 次安裝版瀏覽器啟動、0 次實體滑鼠鍵盤輸入、0 次外連;需有頭真 Chrome 與實體輸入之測試只在 `WMOUSEKEY_REAL_CHROME=1` 時執行 | `test/unit-pwOnly.test.mjs`(R07-3,3b,4),`test/unit-pwWiring.test.mjs`(R07-7~9) |
| R10 | 數值與布林之 opt 與腳本數值:經 wsemi `getOptReader`／`iseint`／`isenum` 檢測,**使用轉換後之值**;**決定實體輸入之是否、次數、位置、內容之參數與寫入目標:給了而無效即拒絕**,其餘給了而非該種類取預設,布林不轉換 | `test/unit-optValues.test.mjs`,`test/unit-inputGuard.test.mjs`,`test/unit-keySyntax.test.mjs` |
| R11 | 測試要建目錄連結(junction／符號連結)者,經 `test/tools/dirLink.mjs`:Windows 沙箱之掛載資料夾內不能建,改於可建之位置;皆不能建即略過並寫明原因,不得靜默通過 | `test/unit-inputGuard.test.mjs`(`ckPic` 建 `fdTmp`) |
| R12 | 測試清理之刪除一律經 `test/tools/rmTree.mjs`(遞迴、帶 `maxRetries`／`retryDelay`);R06 之 wsemi 統一版與刻意「非空即略過」者除外 | 盤點指令(`git grep -n --untracked "rmSync(" -- test`);全套 |
| R13 | 使用者給之名稱／路徑／語法／腳本內容之檢測(mk1168):`name`／`names` 須為單一路徑段(`chkPath(…,{segment:true})`)、`names` 為非空字串陣列(`isarr1`＋逐元素檢測,不用 `isearr`)且於入口檢測並取快照(容器與元素經 wsemi `chkValues`);`recScp(fp)` 入口檢測且錄製行程 `error`／`exit` 由本身處理;`keySyntax` 自有屬性查表、空段拒收、未知多字元主鍵限 `^[A-Za-z0-9_]+$`(mk1179);`runScp` 頂層須陣列或物件、`steps` 給了須為陣列、全部腳本與步驟於任何點擊前檢測完(mk1179,預檢與執行為同一判定);`threshold`／`count`／`amount` 有明定範圍;錯誤訊息用固定詞彙不回顯給定值(含 `ckPic` 之 `fdTar`／圖檔不存在,mk1179) | `test/unit-nameGuard.test.mjs`,`test/unit-recScpGuard.test.mjs`,`test/unit-keySyntax.test.mjs`,`test/unit-runScpTrace.test.mjs`,`test/unit-optValues.test.mjs`,`test/unit-waitPicsTrace.test.mjs`,`test/unit-inputGuard.test.mjs` |
| R14 | 檔案讀寫、暫存截圖、錄製解析與 opt 讀取之收斂(mk1221):讀寫檔錯誤固定詞彙加 `code`(`fsReadText`／`chkFsResult`)、存圖原子寫入(`fsWriteBufferAtomic`,`createParent:false`)、暫存 png 以 `genTmpFilePath`＋`finally` 刪除、`getTrace` 只收自有 `onTrace`、`drawBorderColor` 無效取預設、`button` 之 `null` 取預設、`recScp` 解析抽為 `recParser`(跨 chunk、不收畸形) | `test/unit-fileIo.test.mjs`,`test/unit-recParser.test.mjs`,`test/unit-recScpChunks.test.mjs`,`test/unit-optRead.test.mjs`,`test/unit-optValues.test.mjs`,`test/unit-inputGuard.test.mjs` |
| 廢止 | 舊R02~R05(自寫下載/快取/校驗,並行保護,環境變數自行指定路徑)已隨自寫程式刪除 | — |

## R01 npm包不得含外部執行檔與其附屬(2026-10-26,2026-10-29依制式規格S1修訂,2026-11-02依dspec〈自有套件之npm發布範圍〉修訂)

**規格(唯一真理源)**:主控跨套件規格 dspec〈自有套件之npm發布範圍〉(原則1~4,原則2〈套件測試之npm包檢查〉①②;2026-11-02使用者裁示A)與`外部執行檔之存放下載校驗與離線.md`(S1).本節只摘要.
**規則**:
1. 「不得入包」只列:外部執行檔與壓縮檔(`.exe`,`.dll`,`.node`,`.msi`,`.zip`,`.7z`,`.gz`,`.tgz`)及其附屬腳本(`.ahk`,`.bat`,`.cmd`,`.chm`),`bin/`除`manifest.json`外之檔(含`bin-cache/`、舊路徑資料夾`_autoHotkey/`,`_screenCapture/`),`CLAUDE*.md`,`tmp/`,`test/_tmp/`,`_tmp/`,`.env`.
2. `sgud/`,`docs/`(含`docs/dist/`),`test/`(含`test/tools/`),`toolg/`,`pic/`,根目錄`g*.mjs`,`script*.json`,`script.txt`,開發設定檔等git版控內容依原則1**隨包,測試不得斷言其不在**(2026-11-02前之舊規定「開發用檔不入包」已作廢).`dist/`(`main`入口)與`src/`(README以`w-mousekey/src/*.mjs`匯入)須入包;`sgud/`(至少`sgud/state/state.md`)與`test/tools/`須入包(原則4).
3. 大小上限**只計執行期之`src/`,`dist/`,`bin/`**:單檔≤500KB、總和<1MB(2026-11-02實測16檔462,076位元組,`dist/w-mousekey.umd.js`最大241,465);整包(含`docs/`等)約2.7MB不在此限.
4. `.npmignore`(本套件有外部執行檔,依原則2第1條提供):首段完整抄錄`.gitignore`(順序與內容一致,`.gitignore`改動時同步),其後只有第1條之排除項並加註;不得排除`sgud`,`src/`(執行檔除外),`dist/`,`README.md`,`LICENSE`,`package.json`,`test/tools/`(原則3,4).
**why**:2026-10-26凌晨npm帳號被鎖並移除1.0.41,1.0.42,研判整個repo入包(含AutoHotkey32/64.exe,安裝類ahk,bat,cmd,chm,截圖exe)被判為可疑.2026-10-28使用者裁示含外部執行檔之套件統一制式規格(S1:執行檔不入npm包,清單入包為校驗依據).2026-11-01使用者裁示程式碼與文件皆為資產,`sgud/`等隨包;2026-11-02裁示A:套件測試之包檢查只擋外部執行檔類、大小只計執行期檔.
**實作**:`.npmignore`——首段=`.gitignore`(`node_modules`,`/bin-cache/`,`test/_tmp`,`.agents`,`CLAUDE*.md`,`AGENTS*.md`,`.env`,`tmp`,`.opencode`,`.claude`,`_tmp`);其後(第1條)`/bin/*`+`!/bin/manifest.json`(gitignore語意下排除整個資料夾後無法再納入其中之檔),`/test/_tmp/`;副檔名`*.exe *.ahk *.bat *.cmd *.chm`不錨定兜底(日後任何位置新增此類檔也不入包).`.gitignore`列`/bin-cache/`,`.gitattributes`列`bin/** binary`.
**測試**:`unit-npmPack`(8案:禁入副檔名;`bin/`只有`manifest.json`;`CLAUDE*.md`,`tmp/`,`_tmp/`,`.env`不在;`sgud/`與`test/tools/`全部檔在;`package.json`,`README.md`,`LICENSE`,`dist/`,`src/`,`bin/manifest.json`在;執行期大小;`.npmignore`首段抄錄`.gitignore`;夾具:只排外部執行檔類與`.gitignore`所列,`sgud`,`docs`,`docs/dist`,`test`,`test/tools`,`toolg`,`g*.mjs`,`pic`,`script*`,開發設定檔保留);`unit-binManifest`之T1先放誘餌檔(`bin/*.dll`,`bin/*.zip(.001)`,`bin/*.bin`,`bin-cache/*/*.bin`,`src/AutoHotkey64.exe`)再`npm pack --dry-run`,缺規則時確定性變紅.
**盤點指令**(可重跑,輸出須為空):

```bash
# npm 12 輸出為物件{"w-mousekey":{files:[...]}},非陣列; 以下輸出須只有bin/manifest.json一行
npm pack --dry-run --json --ignore-scripts | node -e "let j=JSON.parse(require('fs').readFileSync(0,'utf8'));j=Array.isArray(j)?j[0]:Object.values(j)[0];console.log(j.files.map(f=>f.path).filter(p=>/\.(exe|ahk|bat|cmd|chm|dll|zip|bin)$/i.test(p)||/^(bin|bin-cache|_autoHotkey|_screenCapture)\//.test(p)).join('\n'))"
```

**站點全集**(2026-11-02盤點,`npm pack --dry-run`共118檔):頂層根檔22(`LICENSE README.md SECURITY.md package.json`、`g*.mjs`6、`script*.json`+`script.txt`6、開發設定檔`.editorconfig .eslintignore .eslintrc.js .gitattributes .jsdoc babel.config.js`)、`bin/manifest.json`、`dist/*`(2)、`src/*.mjs`(13)、`sgud/`(3)、`test/`(31,含`test/tools/`9)、`toolg/`(6)、`docs/`(38,含`docs/dist/`2)、`pic/`(1)、`licenses/`(1);不入包者只有外部執行檔類(`bin/`8檔)、`CLAUDE*.md`、`tmp/`、`_tmp/`、`test/_tmp/`、`.env`.
**判準**:已套=清單內無禁入項且`bin/`只有`manifest.json`;`sgud/`,`test/tools/`在包內;執行期`src/+dist/+bin/`大小在門檻內;`docs/`等開發資產隨包屬依規定,不是缺陷(`docs/dist/`為`dist/`之gh-pages複本,包內有兩份dist,2026-11-02使用者裁示接受).
**變異證明**(2026-11-02,13項,結果見任務報告):`src/`放假`.dll`,拿掉`*.exe`+放假`.exe`,`test/`放假`.zip`,拿掉`/bin/*`,拿掉`CLAUDE*.md`,`.npmignore`加`sgud`,加`/test/tools/`,`src/`放600KB檔,`src/`放3個400KB檔,首段少`/bin-cache/`皆使對應案轉紅;`docs/`放2MB檔(口徑對照)維持綠.

## R02 外部執行檔依制式規格取得(2026-10-29,bin-mousekey)

**規格(唯一真理源)**:主控跨套件規格 dspec〈外部執行檔之存放下載校驗與離線〉(S存放,M清單,D下載快取,O離線鏡像,E共用實作,T測試);主控帳本G10登記本套件為A類,**釘選模式**.本節只摘要,細節以規格為準.
**要點**:
1. 自有檔放自家repo`bin/`(8檔:`AutoHotkey64.exe`,`zclick.ahk`,`zdrag.ahk`,`zrecord.ahk`,`zsend.ahk`,`zsendcombo.ahk`,`zwheel.ahk`,`screenCapture_1.3.2.exe`),納入git,不入npm包(R01);清單`bin/manifest.json`(`mode:'pinned'`,`commit`=含`bin/`實檔之提交)隨包發布.
2. 套件端只做三件事:提供清單;呼叫`fsEnsureBins`取得路徑後啟動;匯出`ensureBins()`.**不得自寫下載,快取,鏡像,校驗**.入口`src/ensureBins.mjs`轉呼叫wsemi`fsEnsureBins`,`pkgRoot`以本檔位置推得(不依賴cwd;rollup UMD後`dist/`與`src/`同為套件根下一層),**不轉傳`floatingManifestUrl`**.(2026-12-15 mk1221,wsemi>=1.9.114)本體為一行`fsEnsureBins('bin/manifest.json', { pkgRoot, callerOpt: opt })`:使用端`opt`原樣交`callerOpt`,由wsemi單點完成檢測與取鍵(非一般物件或不可讀即`E_ARG`、`invalid opt: must be a readable object`、`step`為`argument`),`pkgRoot`、`floatingManifestUrl`、`callerOpt`與Node內建模組之注入鍵(`path`,`fs`,`crypto`,`Readable`,`pipeline`,`spawn`)不採用;本層不再自寫`isPlainObj`檢測與剔除鍵(R10規則6).主檔`WMousekey`為物件,以屬性`WMousekey.ensureBins`匯出.
3. 首次使用時才取得(無`postinstall`);快取`<套件根>/bin-cache/<sha256>/<name>`(`W_BIN_CACHE`時為`<W_BIN_CACHE>/w-mousekey/<sha256>/<name>`),命中亦校驗;鏡像`W_BIN_MIRROR`,離線`W_BIN_OFFLINE=1`.
4. 各功能只取所需之檔(`names`):mousekey各動作=`AutoHotkey64.exe`+該動作之腳本;screen=截圖exe;recScp=`AutoHotkey64.exe`+`zrecord.ahk`.各檔位於不同之內容定址夾,腳本以絕對路徑傳給AutoHotkey(腳本間無`#Include`,已確認).
5. 執行期交換檔不寫執行檔所在夾:截圖輸出寫`os.tmpdir()`.
**站點全集與判準**(盤點指令:Grep `ensureBins\(` path=`src`):`src/mousekey.mjs:moukeyAhk`=已套;`src/screen.mjs:getScreenWin32`=已套;`src/recScp.mjs:recScp`=已套;`src/runScp.mjs`,`src/ckPic.mjs`,`src/ckPics.mjs`,`src/waitPics.mjs`,`src/action.mjs`=刻意不套(經mousekey/screen間接取得,自身不啟動執行檔);`src/WMousekey.mjs`=匯出`ensureBins`.名稱常數(`AHK_EXE`,`SCREEN_EXE`,`AHK_RECORD`,腳本名)須與`bin/manifest.json`之`name`一致,由接線測試(以名稱取檔)把關.
**破壞性變更**(原則14,不留相容層,README〈Breaking changes〉):移除`getAhk/ensureAhk/getScreenCapture/ensureScreenCapture`(`src/getAhk.mjs`,`src/getScreenCapture.mjs`及`WMousekey`同名屬性),移除環境變數`WMOUSEKEY_AHK_DIR`,`WMOUSEKEY_SCREENCAPTURE_EXE`,`WMOUSEKEY_CACHE_DIR`,快取由使用者目錄改為套件根`bin-cache/`,開發repo內不再直接用repo檔案,錯誤碼`E_NOT_READY/E_OVERRIDE/E_BAD_FILE/E_NO_FETCH`消失.

## R03 清單與repo實檔同步(2026-10-29)

**規則**:`bin/manifest.json`不手寫,由`node toolg/genBinManifest.mjs --commit <含bin/實檔之提交40碼>`產生(工具先驗`bin/`與該提交相同).更新流程(規格U1,兩步提交):替換`bin/`內檔→提交並推GitHub得提交雜湊→產生清單→跑`unit-binManifest`→發布新版;改`src/`內名稱常數時同步.
**測試**:`unit-binManifest`——清單通過`fsEnsureBins`之schema檢查;清單涵蓋git追蹤之`bin/`每個檔;`bin/`實檔sha256與大小=清單(M4,T2);**清單釘選提交內之git blob位元組=工作樹`bin/`實檔**(`git cat-file blob <commit>:<path>`;取不到提交,如淺層clone,則略過);無`postinstall`等安裝腳本;舊檔/舊資料夾已刪。
**why位元組比對**:GitHub回傳git blob;本機`core.autocrlf=true`時工作樹文字檔會是CRLF而雜湊不同,故`.gitattributes`設`bin/** binary`並以提交內位元組為準(2026-10-26經驗).
**起始值**:提交`949e2af6fbc8ccfe53ff8addb88b61e379eb130b`(主控2026-10-29先提交推送`bin/`實檔與`.gitattributes`;8檔sha256與舊釘選提交`1bb3f051…`之清單逐一相同).

## R04 入口接線(2026-10-29)

**規則**:公開入口(`mousekey`各動作,`screen`各函數,`recScp`)必須經`ensureBins`取得路徑後啟動;所啟動者=清單校驗後之快取路徑(絕對路徑),**不是**repo`bin/`內檔(舊路徑檔與快取檔位元相同時,只驗功能輸出之測試對「先取得卻仍用舊路徑」盲);不直連全域`fetch`;只取所需之`names`;截圖交換檔在`os.tmpdir()`.
**測試**:`api-ensureBins`之「real executables」群(取代原需網路之`api-ghDownload`):自本機鏡像取得後,快取內`AutoHotkey64.exe`實跑(ExitApp腳本結束碼0,語法錯誤腳本結束碼2且`/ErrorStdOut`輸出錯誤),截圖exe實截一張PNG(無桌面時`WMOUSEKEY_TEST_NO_DESKTOP=1`略過),六個腳本無`#Include`/`A_ScriptDir`依賴。`api-ensureBins`之「接線」群:攔截全域`fetch`斷言零呼叫,攔截`child_process.execFile`/`spawn`(替身改以node執行`test/tools/stubExe.mjs`,不動桌面)斷言`prog`與`args[1]`=`<W_BIN_CACHE>/w-mousekey/<sha256>/<name>`且sha256=清單;全新快取夾斷言取得之檔名集合;子行程於他處cwd載入`src/ensureBins.mjs`斷言預設快取在套件根`bin-cache/`;傳無效`floatingManifestUrl`仍成功(不轉傳);`WMousekey.ensureBins`存在而舊鍵不存在.

## R05 計時器相關之測試以事件同步,不以延時偵測(2026-10-29,tm-mousekey)

**規格(唯一真理源)**:主控跨套件規格 dspec〈計時器相關函數之觀察回調與測試〉(P1~P7);全域技能 role-coder-for-test §8 及 `references/timer-tests.md`.本節只摘要,細節以規格為準.
**規則**:
1. 計時器相關函數(輪詢、重試、步間/重複延時)提供選用之 `opt.onTrace`(經 wsemi `getTrace`,不自寫等價實作):`src/waitPics.mjs`(事件 `round/check/wait/found/giveUp/error`)、`src/runScp.mjs`(`empty/start/step/stepWait/repeatWait/repeat/error/finish`),事件列舉寫於 JSDoc 與 README〈觀察回調〉.未傳回調時行為與時序不變(`if (trace)` 才組事件物件).`ckPics` 之固定 1500ms 為每圖辨識後之停頓、非輪詢/重試,無測試等它,不加(日後有測試再加).`ckPic`、`mousekey`、`screen`、`compare` 無計時器.
2. 需真實桌面之測試(OS 層 AutoHotkey 輸入送達瀏覽器 DOM 後才斷言)**等可觀察之結果,固定延時只可作看門狗上限**:`test/tools/helper.mjs` 之 `waitPageReady`(已載入、可見、圖片已解碼、兩個畫面框)、`waitTargetOnScreen`(桌面截圖須辨識到目標圖才進行)、`waitTyped`(輸入框值)、`waitSelectAll`(ctrl+a 之選取)、`waitText`(元素文字)、`waitEvents/countEvents`(頁面內 `window.__mkEv` 事件紀錄器,`launchBrowser` 以 `addInitScript` 注入,每次載入新文件重置)、`focusInputByPhysicalClick`(實體點擊已送達、頁面取得焦點、輸入框為作用元素).`WATCHDOG_MS`(15s)只防懸置,條件成立即返回;`POLL_MS`/`SHOT_POLL_MS` 為取樣週期,不是等待時間.
3. 被測物之間隔本身是規格者(`timeDelay`、腳本之 `delay`)用 `node:test` 之 `mock.timers`(只取代 `setTimeout`),斷言事件之虛擬時刻(推進 `ms-1` 不得進入下一步、再推進 1 才進入);防懸置之看門狗用模組載入時保存之真實計時器(`test/tools/traceRecorder.mjs`).
4. 新測試對 `mk`、`sc` 以**property 替換並於 `after` 還原**(`mk.mouseClick`、`sc.screenSave`),不用 `mk.init`/`sc.init`(無法還原,會污染同一 mocha 行程內後續之真實 AHK 測試).
5. 每個加 `onTrace` 之函數補五種回調案(未傳、紀錄器、拋錯、回傳 rejection、非函數;結果相同、無未處理之 rejection)與事件契約案(凍結、`this` 為 undefined、`type` 在列舉內、其餘欄位為原始值).
6. 4 個需真實桌面之測試檔與全套 `npm test` 一律 `--lock-exclusive`(獨占螢幕與滑鼠),其餘單檔 `--lock`;負載試驗用 `test/tools/loadTrial.mjs` 與 `loadPreload.mjs`(wsemi 統一版,見 R06;含「json 報告寫出後逾 `--hang-sec` 秒〔預設 30,別名 `--exit-grace`〕未退出即判『測完不退出』」與 `--guard <腳本>`:每輪前先跑該腳本,離開碼非 0 即停止其後各輪、離開碼 3,供會盲目鍵入之舊版快照於每輪前做前景確認,見〈需真實桌面之測試之前置〉).
7. 真實桌面不可用時,以 `test/tools/fakeDesktop.mjs`(替身桌面預載模組,無頭 Chrome 經 `w-playwright` 之 `setBrowserTypeForTest` 強制無頭,模擬 OS 層輸入與桌面截圖;用法與 `FD_MUT`/`FD_LATE_MS` 見檔頭;2026-11-13 起不再改寫 `playwright` 之 `chromium.launch`,見 R07)實跑 4 個桌面測試檔以驗證測試邏輯、變異與「非缺陷之時序變異」;**不得取代真實桌面實跑**(Playwright 輸入同步,與 AutoHotkey 經 OS 非同步送達不同).
**盤點指令**(可重跑,輸出只應剩下列一行):

```text
Grep pattern="waitForTimeout|setTimeout\(resolve|sleep\(|delay\(" path=test glob=*.test.mjs   # 測試檔內無固定延時
# 現況僅 api-ensureBins.test.mjs:420(startRec 以 calls.length 變化為條件之輪詢,每 20ms 取樣、20s 看門狗,非固定延時同步)
```

**站點全集與判準**(2026-10-29,12 項盤點項目[9 案+2 輔助站點+1 B 類案]全數已套):`unit-mousekey` 7 案(sendString,sendChar,mouseClick,mouseDblClick,mouseClick(right),mouseScroll,sendCombo)、`unit-runScp` 1 案、`unit-ckPic` 辨識並點擊案與 `before`、`unit-waitPics` 案與 `before`;不在範圍:`helper.mjs:calibrateViewport/toScreen/extractTargetFromScreen`(無呼叫者之既有死碼,含 `waitForTimeout`,不動,只提出).
**對應測試**:`test/unit-waitPicsTrace.test.mjs`、`test/unit-runScpTrace.test.mjs`(事件與假時鐘,不需桌面);4 個桌面測試檔(條件同步).變異與負載試驗結果見任務報告 `agent-out/tm-mousekey-修正報告.md`.

## R06 負載執行器為wsemi統一版(2026-10-30,第184項;wsemi>=1.9.33)

**規則**:
1. `test/tools/loadTrial.mjs` 與 `test/tools/loadPreload.mjs` **同時整份複製**自 `node_modules/wsemi/test/tools/`(或 wsemi repo `test/tools/`),位元組全等,**不各自修改**;兩檔之間以環境變數 `WSEMI_LT_PROBE`、`WSEMI_LT_LAG`、`WSEMI_LT_DIAG` 約定,只複製一檔會互不相容.需擴充者依全域設定 §5.2 回報 wsemi(單一版本),不在本套件改.升版 wsemi 後兩檔若有變,須同時重新複製(`unit-loadTrial` R06-1 會紅).
2. 環境變數前綴為 `WSEMI_LT_*`(原 `MKEY_LT_*` 已廢,不留相容層).本套件測試中凡清除此前綴之處須保留並用新名(現僅 `unit-loadTrial` 之子行程環境清除 `NODE_OPTIONS` 與 `WSEMI_LT_*`).
3. 選項:`--out`、`--runs`、`--burners`、`--lag L:P`(須 P>L)、`--burn-max`、`--cwd`、`--hang-sec`(別名 `--exit-grace`,預設 30)、`--run-max`(預設 **900 秒**,0 為不限;單次 mocha 逾 15 分者須明給 `--run-max 0` 或更大值)、`--diag`、`--guard`.離開碼:各輪皆無失敗且皆自行結束 0,guard 失敗 3,否則 1.
4. 不退出之失敗鍵為 `(mocha did not exit)`(原 `(mocha did not exit by itself)` 已廢);摘要 `summary.json` 每輪另有 `hung`(原因字串)與 `noExit`.本套件現無程式解析此鍵(盤點:`test/`,`src/`,`toolg/` 皆無);日後依鍵解析者以此名為準.
**盤點指令**(可重跑,輸出應為空):`git grep -n --untracked "MKEY_LT_\|did not exit by itself" -- . ":!sgud" ":!test/unit-loadTrial.test.mjs" ":!tmp"`(排除之 `unit-loadTrial` 以舊名斷言其不存在);位元組全等:`cmp node_modules/wsemi/test/tools/loadTrial.mjs test/tools/loadTrial.mjs`、`cmp node_modules/wsemi/test/tools/loadPreload.mjs test/tools/loadPreload.mjs`(輸出應為空).
**測試**:`test/unit-loadTrial.test.mjs`(不需桌面,`--lock`,約 4 秒)R06-1~R06-8:位元組全等;前綴;通過案(子行程取得 `WSEMI_LT_PROBE/LAG`、無 `MKEY_LT_*`、預載模組寫出 probe、預設 hangSec 30/runMax 900);失敗案之鍵格式;測完不退出之鍵與 `--exit-grace`;guard 失敗離開碼 3;不合法選項拒收;`--burners` 之壓力行程 PID 回驗已終止.夾具為測試自寫於 `test/_tmp/loadTrial/` 並於 `after` 刪除.

## R07 瀏覽器一律經 w-playwright(2026-11-13,排程第 442 項遷移輪)

**規格(唯一真理源)**:全庫設計報告(主控任務 `20261113103344` 之 `pw-design-設計報告.md` §5.1、§5.2、§8.4、§8.5)與 `w-playwright` 之 README、`sgud/rule/rulebook.md`(R-PW-ONLY、R-PW-WIRING).本節只摘要.
**why**:Windows 上 Chromium 系瀏覽器(真 Chrome 153 起、完整 Chromium、Edge)每啟動一個新根行程即以錯誤密碼替目前使用者呼叫一次 `LogonUser`,本機原則 10 分鐘內 10 次即鎖定帳號(2026-11-13 已發生).`w-playwright` 於每次啟動合併出**恰一串** `--disable-features`(Playwright 預設＋`AutofillAiWalletPrivatePasses`＋呼叫端自給者)並統一 Playwright 版本(`playwright-core` 精確 1.64.1).
**規則**:
1. `package.json` 不得宣告 `playwright`／`playwright-core`;`w-playwright` 為 `devDependencies`(`^1.0.1`;`src/` 不啟動瀏覽器,故不入 `dependencies`,`toolg/gDistRollup.mjs` 之 external／globals 不必加).
2. 全部 `.mjs`／`.js`(`src`,`test`,`toolg`,根目錄 `g*.mjs`;含動態 import、require)不得直接匯入 `playwright`／`playwright-core`.
3. 啟動點只有 `test/tools/helper.mjs` 之兩個入口(R09):①`launchBrowser()`(`wpw.launchChromium({ headless: false, channel: 'chrome' })`,有頭安裝版 Chrome:AHK 之 OS 層輸入與桌面截圖須見得到視窗;未啟用實機開關即拋錯、不啟動),`unit-mousekey`,`unit-runScp`,`unit-ckPic`(實機段),`unit-waitPics` 4 檔各於 `before` 呼叫一次;②`launchHeadlessBrowser()`(`wpw.launchChromium({ headless: true })`,受管 headless shell),`unit-compare` 於 `before` 呼叫一次.皆於 `after` 關閉(同檔共用,設計 §5.2).新增會啟動瀏覽器之測試:只驗頁面、影像、參數者走②;非實體輸入或真網站不可者才走①(並以 `skipUnlessRealChrome(this)` 為其 `before` 第一行),兩者皆須更新 `unit-pwOnly` 之全集.
4. 替身桌面 `fakeDesktop.mjs` 以 `wpw.setBrowserTypeForTest` 之替身(`launch(opts, next)` → `next({ ...opts, headless: true, channel: undefined })`)改走受管 headless shell(不啟動安裝版 Chrome),與 `helper.mjs` 取同一個 `w-playwright` 模組;替身就位後才設 `WMOUSEKEY_REAL_CHROME=1`.
5. 環境:不得移除或覆寫 `W_PLAYWRIGHT_LOGON_GUARD`(派工所設之執行期登入守門);跑會啟動真 Chrome/Edge/完整 Chromium 之測試前後以主控之 `badpw` 讀錯誤密碼次數,增加即停;`PWDEBUG`、`SELENIUM_REMOTE_URL` 不得設(`w-playwright` 拒絕,`E_ENV`).
**盤點指令**(可重跑,命中須為 0;防空集合以 `w-playwright/src/_pw.mjs` 為必命中之正例):

```bash
rg -n --glob '*.{mjs,js}' --glob '!**/node_modules/**' --glob '!**/dist/**' "(from\s+|import\(\s*|require\(\s*)['\"\`]playwright(-core)?['\"\`/]" .
rg -n --glob '**/package.json' --glob '!**/node_modules/**' "\"playwright(-core)?\"\s*:" .
rg -n "wpw\.(launchChromium|launchChromiumPersistent)\(" src test toolg   # 只應命中 test/tools/helper.mjs 兩處(launchBrowser、launchHeadlessBrowser)
```

**站點全集與判準**(2026-11-13;2026-12-04 起兩個入口與 `unit-compare` 改走 headless shell 見 R09):`test/tools/helper.mjs:launchBrowser`=已套(唯一啟動點);`test/unit-compare.test.mjs`=已套(原直接 `chromium.launch`,改經 `launchBrowser`);`unit-mousekey`,`unit-runScp`,`unit-ckPic`,`unit-waitPics`=已套(原即經 `launchBrowser`);`test/tools/fakeDesktop.mjs`=已套(原動態 import `playwright` 並改寫 `chromium.launch`,改 `setBrowserTypeForTest`).`src`,`toolg`=無啟動點(刻意不套).
**測試**:`unit-pwOnly`(R07-1 全庫無直接匯入與其防空集合 R07-1b;R07-2 `package.json`;R07-3 啟動點全集〔兩個入口之整行〕;R07-3b 有頭／安裝版之啟動選項全集;R07-4 呼叫兩入口之測試檔全集與閘門位置;皆只掃檔案文字,不啟動瀏覽器);`unit-pwWiring`(R07-7~9 見 R09;R07-5 以 `setBrowserTypeForTest` 替身斷言啟用時之 `launchBrowser` 送出 `headless:false`、`channel:'chrome'`、`args` 最後一個元素為恰一串 `--disable-features` 且含守門與 Playwright 全部預設、`ignoreDefaultArgs` 去掉預設串、替身確被呼叫、頁面選項不變;R07-6 以 `next({ ...o, headless: true, channel: undefined })` 走 `w-playwright` 完整流程後真啟動 **headless shell**〔不啟動真 Chrome〕,需受管瀏覽器:取得方式與略過語意見 R08,R07-6 自 2026-11-25 起置於子 `describe` 之 `before` 取得之後).
**不用 `setBrowserTypeForTest` 替身之真路徑**:`unit-compare`(headless shell,預設即跑)與實機開關開啟時之 4 個實機測試檔(真 Chrome),皆經 `w-playwright` 完整流程.

## R08 需受管瀏覽器之測試:集中取得、時限對齊安裝預算、失敗不靜默略過(2026-11-25,排程第 632 項)

**規格**:全域技能 role-coder-for-test 之「取得工具/瀏覽器於 `before` 集中、缺工具不得靜默略過」;與 R07 同屬測試端規則,**不改產品行為**.
**why**:舊寫法於 R07-6 之 `it` 內 `await wpw.ensureChromium()`(下載 headless shell 約 131 MB),受 `package.json` 之 `--timeout 180000` 約束——持續頻寬低於約 0.73 MB/s(5.8 Mbit/s)即逾時而該案紅,逾時後安裝子行程仍續行;且取得失敗即 `this.skip()`,乾淨環境(離線或下載被擋)之 R07-6 靜默不跑、報告仍綠.
**規則**:
1. 取得只放在 `before`(不放 `it`、不放 `catch` 後略過):`unit-pwWiring` 之子 `describe('R07-6 真路徑(需受管瀏覽器)')` 之 `before`,先 `this.timeout(PW_INSTALL_BUDGET_MS + 60000)`(須在 `await` 之前,否則計時器已以預設時限起算)再 `await ensurePwBrowserOrSkip()`;獨立之子 `describe` 使取得失敗不連累不需瀏覽器之 R07-5.
2. 預算常數 `PW_INSTALL_BUDGET_MS = 900000`(15 分鐘),定義於 `test/tools/pwInstall.mjs`(共用工具,唯一定義處).依據:headless shell 壓縮檔 129.8 MB＋ffmpeg 1.7 MB＋winldd 0.13 MB ≈ 131 MB,900 秒可容忍持續頻寬 ≥ 約 0.146 MB/s(1.2 Mbit/s);w-playwright 尚未匯出建議預算,匯出後改引用(回饋).
3. `test/` 下唯一直接呼叫 `wpw.ensureChromium(`(程式碼中出現 `ensureChromium` 識別字)者為 `test/tools/pwInstall.mjs`(`src/`、`toolg/` 無瀏覽器取得);同行程只取得一次,成功與失敗皆記憶(失敗後同行程之後續呼叫立即得同一錯誤,不各再等滿預算);失敗訊息附原錯誤與安裝輸出末段(2000 字元、去色碼、遮罩網址整串〔含帳密與內網鏡像位址;診斷輸出與遮罩規格 D3〕),帶 `cause` 與 `code`;成功時輸出一行 `[pw-browser] …安裝程序N次, 下載動作M次(依Playwright輸出計), 用時Tms`(`npm_config_loglevel` 為 silent/error/warn 時 Playwright 不印 `Downloading`,下載次數恆 0,以瀏覽器目錄內之 `INSTALLATION_COMPLETE` 或鏡像請求紀錄為準).
4. **取得失敗即 `before` 紅,不略過**;**只有明確離線才略過**:環境變數 `W_BIN_OFFLINE` 為 `1`/`true`(不分大小寫;與 R02 之外部執行檔共用同一旗標),**於 `pwInstall.mjs` 載入時讀取**(`OFFLINE_AT_LOAD`)——`setBinEnv` 於測試內設 `W_BIN_OFFLINE=1`,若於呼叫時才讀,同行程之取得失敗會被它靜默略過;略過時輸出 `[pw-browser] 略過…` 與原因,並 `this.skip()`.已備妥者離線亦不略過(`ensureChromium` 不連網即成功).
5. 全庫無 `autoInstall: true`(w-playwright 預設 false;缺檔立即 `E_BROWSER_MISSING`,不於案內靜默安裝而回到受案時限約束之舊問題);新增啟動受管瀏覽器(headless shell,無 `channel`)之測試檔,須於其第一個 `before` 以 `ensurePwBrowserOrSkip()` 取得(`this.timeout(PW_INSTALL_BUDGET_MS + 60000)` 在 `await` 之前),並比照 PI-7 為該檔補接線檢查;PI-7b 已鎖全庫不得有 `autoInstall`.現使用受管瀏覽器者:`unit-compare`(第一個 `before` 取得,接線檢查 PI-7c)與 R07-6;4 個實機測試檔用安裝版 Chrome(`channel: 'chrome'`),不使用受管瀏覽器,無須取得.
6. 驗收:模擬未安裝一律以環境變數 `PLAYWRIGHT_BROWSERS_PATH` 指向本庫 `./tmp/` 下之空夾(**不得動全機共用之 `%LOCALAPPDATA%\ms-playwright`**);模擬取得失敗以 `PLAYWRIGHT_DOWNLOAD_HOST` 與 `PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST`(兩者皆設,後者優先)指向本機未監聽之埠(如 `http://127.0.0.1:1`,不連外網);慢網路以限速鏡像(只限頻寬、不吃 CPU)重現修前紅:修前 R07-6 於 500 KB/s 下 `Timeout of 180000ms exceeded`(180 秒時 zip 僅下載 80.7 MB)且 mocha 不退出(須加 `--exit`).
7. 沙箱(`sbx-run`)未掛載 `%LOCALAPPDATA%\ms-playwright`,每次沙箱全套皆於 R07-6 之 `before` 真下載一次(實測見 `sgud/state/state.md`〈驗證紀錄〉);沙箱須有對外網路,否則 `before` 紅(不略過);確無網路之環境須明設 `W_BIN_OFFLINE=1` 才略過.
**盤點指令**(可重跑):`git grep -n --untracked "ensureChromium" -- test ":!test/unit-pwInstall.test.mjs"`(只應命中 `test/tools/pwInstall.mjs` 兩行:一行註解、一行 `wpw.ensureChromium(o)` 之呼叫);`git grep -n --untracked "autoInstall" -- test ":!test/unit-pwInstall.test.mjs"`(輸出應為空);`git grep -c --untracked "this.skip()" -- test/unit-pwWiring.test.mjs`(應為 1).
**測試**:`test/unit-pwInstall.test.mjs`(不需桌面,`--lock`,約 10 秒,13 案)PI-1 預算 900000 與 `ensure` 之引數(恰 `kind`、`timeout`=預算、`onTrace`、`funLog` 四鍵);PI-1b 預設接線(未注入 `ensure`)以 `wpw.ensureChromium` 之替身驗引數原樣轉交;PI-2 同行程只取一次(循序與並行);PI-3 失敗即拋錯並附輸出末段、去色碼(色碼置於末段內)、遮罩網址(含帳密)、有上限、帶 `cause`/`code`,失敗亦記憶;PI-3b `install-error` 之內容亦附於訊息;PI-4 離線政策(離線才略過並輸出原因;非離線拋錯;離線而成功不略過);PI-5 旗標判定與「以載入時為準」;PI-6 成功紀錄行(安裝程序計 `install-start`、下載次數);PI-7 `unit-pwWiring` 之接線(去註解之原始碼:R07-5 在子 `describe` 外、唯一 `before` 在子 `describe` 內且先於 R07-6 之 `it`、`this.timeout(PW_INSTALL_BUDGET_MS + 60000)` 在 `await` 之前、`let reason = await …` 不得接 `.catch`、全檔無 `catch`、`it` 內無取得、略過僅一處且以 `reason` 為條件、無 `describe/it.skip|only`;`test/` 下程式碼〔去註解〕出現 `ensureChromium` 識別字者僅 `tools/pwInstall.mjs`,含別名與方括號取用);PI-7b `test/` 下程式碼不得出現 `autoInstall`(含防空集合);PI-8、PI-8b、PI-9 **不用替身之真路徑**(子行程 `test/tools/pwInstallChild.mjs`,真 w-playwright、空瀏覽器夾、不通之下載主機,不連外網、不繼承代理):非離線⇒拋錯、訊息附真實之安裝輸出(`ECONNREFUSED`)與預算、無完成之安裝產物;`W_BIN_OFFLINE` 為 `0`/`false` 仍拋錯;`1` 離線⇒回略過原因並輸出.
**已知限制**:①每個 mocha 行程必 spawn 一次 `playwright install`(已備妥時約 0.3 秒,暫放 `__dirlock`),唯讀之瀏覽器夾或他行程持鎖時之行為未實測;②`Downloading` 計數依 Playwright 輸出(chunk 邊界理論上可能漏計一行,實跑未見);③`--parallel` 下各 worker 各取得一次(`npm test` 為 `--no-parallel`);④`unit-binManifest`、`unit-npmPack` 讀 `.gitignore`／用 git,於 `npm pack` 發布包解開之目錄(無 `.gitignore`、無 `.git`)必敗,發布包配置之驗證排除此二檔(兩檔於一般配置全套驗).

## R09 預設全套不跳出有頭瀏覽器、不啟動安裝版瀏覽器、不做實體輸入、不外連(2026-12-04,排程第 859 項)

**why**:全庫連動之跟跑與發布流程直接跑 `npm test`,而本機有人在使用:有頭瀏覽器會跳出視窗、AHK 實體輸入會搶走滑鼠鍵盤;安裝版 Chrome 每起一個根行程即以錯誤密碼替目前使用者呼叫一次 `LogonUser`(R07).需有頭真 Chrome 者為本質需求(實體輸入送達 DOM),不刪除,改為明示開啟.
**規則**:
1. 需有頭之安裝版 Chrome 或實體滑鼠鍵盤輸入(AutoHotkey 作用於桌面)之測試,只在環境變數 `WMOUSEKEY_REAL_CHROME` **恰為 `1`** 時執行;未開啟時其 `before` 第一行 `skipUnlessRealChrome(this)` 印 `[real-chrome] 略過 <套件名>: <原因與開啟方式>` 並 `this.skip()`(其後之 `setBinEnv`、桌面截圖、AHK、啟動一概不執行);含清理之 `after` 於未做任何準備時直接返回.
2. 唯一有頭入口 `launchBrowser()` 自身亦檢查開關,未啟用即拋錯、不呼叫 BrowserType(某測試漏了 skip 也開不出視窗).`env` 參數只供接線測試注入.
3. 只驗頁面、影像比對、參數或檔案處理者**不得**用有頭或安裝版:用 `launchHeadlessBrowser()`(受管 headless shell,取得依 R08)或替身(`sc.screenSave`、`mk.mouseClick` 屬性替換並於 `after` 還原),使其照常在預設全套中跑.
4. 全庫 `.mjs`/`.js` 之 `headless: false`、字串之 `channel:` 只出現在 `launchBrowser` 之啟動行,無 `executablePath:`.
5. 測試起 `npm` 一律帶 `--no-update-notifier`(npm 之每週更新檢查到期時會自行連 registry);執行期外部執行檔經本機鏡像(`setBinEnv`)或本機伺服器取得;受管瀏覽器之首次下載(R08)是唯一允許之外連,且只在尚未安裝時發生.
6. 執行時產物(截圖、裁切圖)寫 `test/_tmp/`,不寫版控內之 `test/imgs/`.
**盤點指令**(可重跑):①`git grep -n --untracked -E "headless: *false|channel: *['\"]" -- test src toolg ":!test/unit-pwOnly.test.mjs"`(只應命中 `test/tools/helper.mjs` 之 `launchBrowser` 啟動行);②`git grep -n --untracked -E "launch(Headless)?Browser\(" -- test`(啟動入口之呼叫站點);③`git grep -n --untracked "npm pack" -- "test/*.test.mjs"`(各列之 spawn 指令須含 `--no-update-notifier`).
**執行期驗證**(手動,改動啟動點、桌面輸入或測試取得方式時):`test/tools/launchGuard.mjs` 以 `NODE_OPTIONS=--import=<本檔 file:// 網址>`、`MK_LAUNCH_GUARD_LOG=<紀錄檔>` 包住全套;紀錄須只有 `load` 與 `browser`(headless shell)列,`block-*` 與 `browser-net` 皆為 0.驗外連時另以 `npm_config_cache` 指向空夾使 npm 之更新檢查到期(外層 `npm test` 本身之更新檢查不屬測試,故直接起 mocha).攔截器之限制:只涵蓋載入它的 node 行程(`unit-loadTrial` 之子 mocha 自行移除 `NODE_OPTIONS`,其夾具不啟動瀏覽器、不連網)與其啟動之 headless shell.
**站點全集與判準**(2026-12-04):

| 站點 | 啟動路徑 | 有頭 | 外連 | 處置 |
| --- | --- | --- | --- | --- |
| `unit-mousekey`(8 案) | `launchBrowser`+AHK 實體輸入 | 是(安裝版 Chrome) | 否 | 已套:開關(R09-1) |
| `unit-runScp`(1 案) | 同上 | 是 | 否 | 已套:開關 |
| `unit-waitPics`(1 案) | 同上 | 是 | 否 | 已套:開關;輪詢與點擊邏輯另由 `unit-waitPicsTrace`(替身)預設跑 |
| `unit-ckPic` 實機段(2 案) | 同上 | 是 | 否 | 已套:開關;辨識/點擊/門檻邏輯另由同檔替身段(3 案)預設跑 |
| `unit-compare`(4 案) | 改 `launchHeadlessBrowser` | 否 | 否 | 已套:headless shell,預設跑 |
| `unit-pwWiring` R07-5/7/8 | 替身(不啟動) | — | 否 | 刻意:啟用路徑之接線證明 |
| `unit-pwWiring` R07-6 | 受管 headless shell(替身改寫) | 否 | 僅首次下載 | 刻意(R08) |
| `test/tools/fakeDesktop.mjs`(手動) | 改受管 headless shell | 否 | 否 | 已套 |
| `unit-npmPack`(2 處)、`unit-binManifest`(1 處)之 `npm pack` | node 子行程 | — | 更新檢查會連 registry | 已套:`--no-update-notifier` |
| `api-ensureBins`、`unit-pwInstall` PI-8/8b/9 | 本機伺服器、本機鏡像、本機未監聽埠 | — | 否 | 刻意不套(本即本機) |

**變異證明**(2026-12-04,13 項皆被抓到):略過閘不略過、`launchBrowser` 無閘、任何非空值即啟用、headless 入口帶 channel／改有頭、兩處實機檔漏閘、閘不在第一行、取得吞錯、`ckPic` 之中心/`withClick`/區域偏移/門檻四項.

## R10 opt 與腳本數值之檢測與轉換(2026-12-04,排程第 896 項)

**規格(唯一真理源)**:主控跨套件規格 dspec〈輸入參數之檢測機制〉(K3 給了而無效視為未給、K4 檢測之值即使用之值、K5 布林與數字不互轉、V4 opt 須為一般物件且只讀自有屬性、V17 檢測先於副作用、寫入目標路徑 opt 拒絕).本節只摘要.
**why**:原寫法以 `get(opt,k)`＋`ispint`／`isint` 判型而原值交用:`dx: '5'` 使 `r.cx + x + dx` 變字串串接而點到錯誤座標(160 → "1605"),`threshold: null` 當 0 使任何畫面通過而點擊,`withDrag: 'false'` 當真而拖曳,`numMax`／`repeat: Infinity` 形成無限輪詢與無限點擊.
**規則**:
1. opt 經 `getOptReader(tag, opt)` 讀:整數用 `rd.int(key, def, spec, desc)`;實數用 `isenum` 判定後 `Number(v)`(`ckPic` 之 `rdNum`;`waitPics` 之 `timeDelay` 另限 `use:'timer'`,保留小數);布林只收 true／false;不再以 `get(opt, …)`＋自寫判型.
2. **拒絕類(dspec §11 K3 例外)**:判準＝該值直接決定不可收回之實體滑鼠鍵盤輸入之**是否、幾次、落在何處、送出什麼**,或寫入何處(改用預設會使實體輸入靜默錯置).給了而無效即拒絕(不取預設),且先於任何截圖、寫檔、滑鼠鍵盤動作;選填者之未給／`null`／`undefined` 取預設.現有:`ckPic` 之 `withClick`、`withDrag`、`threshold`(是否)、`x`、`y`、`width`、`height`、`dx`、`dy`、`dx1`、`dy1`、`dx2`、`dy2`(位置)、`fdTmp`(寫入目標)、`fdTar`、`modeCompare`(比對之對象與方式,決定是否點擊與落點;2026-12-11 mk906 由取預設改為拒絕);`waitPics` 之 `numMax`;腳本 `repeat`;`mouseClick` 之 `count`、`mouseScroll` 之 `amount`;`mouseClick`／`mouseDblClick` 之 `x`、`y`,`mouseDrag` 之 `x1`、`y1`、`x2`、`y2`,`mouseScroll` 之 `x`、`y`(必須之座標:wsemi `isenum` 判定、`Number()` 轉值後送出,其餘含 `undefined`、`null`、`''`、`NaN`、`±Infinity`、布林、BigInt 拒絕,訊息 `invalid <名>: must be a valid number`;mk906);`sendChar`／`sendString`／`sendCombo` 之內容(必須參數:字串或有限數字,其餘含 `undefined`、`null` 拒絕).opt 用 `rd.strict`／`rd.strictInt`(故其 opt 非一般物件亦拒);位置參數與腳本值判定後拋固定訊息.時間(`delay`、`timeDelay`)不屬此類.`waitPics`／`ckPics` 把整份 opt 轉傳 `ckPic`,其拒絕類鍵於第 1 輪之首次 `ckPic`(任何截圖之前)拒絕,錯誤原樣拋出.
3. 全部 opt 讀取與檢測先於任何截圖、寫檔、滑鼠動作;腳本全部物件之 `repeat` 檢測完才開始點擊.
4. 腳本(`runScp`)之數值非 opt:`repeat`、步驟 `x`／`y` 以 `iseint`,兩種 `delay` 以 `iseint(…,{use:'timer'})`,通過者一律 `cint` 轉值後使用;`x`／`y` 為必須值,無效拋錯.
5. OpenCV 線寬上限 32767(超過 `rectangle`／`circle` 拋非 Error 值),`drawBorderWidth` 限 1~32767;`drawCircleRadius` 限正 int32.
6. **薄包裝 `ensureBins`**:(2026-12-15 mk1221 改)一行轉呼叫,`opt` 原樣交 `fsEnsureBins` 之 `callerOpt`(wsemi>=1.9.114),由其單點檢測:opt 非一般物件(含 `0`、`''`、`false`、類別實例)或不可讀 reject(`code:'E_ARG'`、`step:'argument'`、`invalid opt: must be a readable object`),`pkgRoot` 等不採用之鍵見 R02.舊版本層自寫 `isPlainObj` 與剔除鍵,係因當時(wsemi<1.9.114)`fsEnsureBins` 以展開併入預設、不檢物件種類而自帶 `pkgRoot` 之類別實例會改用呼叫端之套件根(實測);該自寫已刪.三處行為差異(以 30 案對拍,24 案相同):使用端給之 `fs`／`path`／`spawn`／`crypto` 無效值原即 `E_ARG` 現忽略;`floatingManifestUrl` 存取器拋錯原 `E_ARG` 現忽略;不可列舉之自有 `names` 原被忽略(取全部檔)現讀取;其餘(非一般物件之 9 類輸入之錯誤訊息、`code`、`step`)全同.
7. **`mousekey.init`／`screen.init`**:函數鍵只讀一次(檢測之值即儲存之值);讀取範圍刻意不收窄(繼承屬性、類別實例照舊採用)——改走 `getOptReader` 會使類別實例上之替身被忽略而改用真實滑鼠鍵盤.
8. **`ckPic` 建 `fdTmp`**:跟進目錄連結後非資料夾才建(`fsIsFolder(fdTmp, { followLink: true })`),建立結果經 `chkFsResult`,失敗即中止於截圖之前.(2026-12-15 mk1221)原自寫 `isUsableFolder`(以 `fs.statSync` 跟進連結)與 `recScp` 之自寫 `isFolder` 為同一判斷,改用 wsemi `fsIsFolder` 之 `followLink: true` 後刪除,原「`fsIsFolder` 只認資料夾本身」之註解已過時;`fsCreateFolder` 對指向資料夾之連結仍回失敗而實際可寫,故建夾前須先以 `followLink` 判定.`ckPic` 之 `fsIsFolder(fdTar)`(不跟進連結)為既有行為、未改.
**站點全集**(盤點指令:Grep `opt\b|get\(|getOptReader|rd\.|isint|ispint|isp0int|isenum|iseint|isbol` path=`src`):

| 站點 | 鍵／值 | 判定 |
| --- | --- | --- |
| `ckPic` | `withClick`,`withDrag`(布林),`threshold`(有效數字),`fdTmp`(寫入目標) | 已套:拒絕類 |
| `ckPic` | `x`,`y`(非負整數),`width`,`height`(正整數),`dx`,`dy`,`dx1`,`dy1`,`dx2`,`dy2`(有效數字) | 已套:拒絕類(位置) |
| `ckPic` | `modeCompare`(只收 `'gray'`、`'color'`),`fdTar`(非空字串;資料夾存在與否之檢查照舊) | 已套:拒絕類(2026-12-11 mk906 依裁示改;`rd.strict`,未給／`null` 取預設) |
| `waitPics` | `numMax`(非負安全整數;**不用** `use:'count'`——4294967295 以上之合法值會被改成預設) | 已套:拒絕類 |
| `waitPics` | `timeDelay`(timer,可小數) | 已套:無效取預設(時間);mk1221 改 `rd.num('timeDelay', 1500, { use: 'timer' }, …)`(原 `rd(…)` 加 `Number` 與自補預設;`-0` 現為 `0`) |
| `ckPics` | 整份 opt 轉傳 `ckPic`;固定停頓 1500ms 非 opt | 刻意不套(轉傳) |
| `compare.calcSimilarity*`,`screenAndDrawCircle` | `useToGray`(布林),`drawBorderWidth`(1~32767),`drawCircleRadius`(正 int32),`drawBorderColor`(字串) | 已套;mk1221:`drawBorderColor` 無效(非字串、空字串、`oc.toRgb` 無法解析)取 `'#f00'`、debug 時警告,兩處共用 `getDrawColor`(R14 規則 5) |
| `runScp` 之腳本資料 | `repeat`(拒絕類),步驟 `x`,`y`(必須值,無效拋錯),步驟與重複之 `delay`(無效取 0) | 已套(規則 2、4);`opt` 僅 `onTrace`(函數;mk1221 起 `getOptReader` 後 `getTrace({ onTrace: rd.read('onTrace') })`,只收 opt 自有之鍵,R14 規則 4) |
| `mousekey.init`,`screen.init` | `moukey`,`screenshot`(函數) | 已套 `isfun`、只讀一次(規則 7) |
| `ensureBins` | 整份 opt 轉傳 wsemi `fsEnsureBins` 之 `callerOpt` | 已套:非一般物件拒收(規則 6;mk1221 起由 wsemi 單點檢測) |
| 帶預設值之位置參數 `mouseClick` 之 `count`、`mouseScroll` 之 `amount`(dspec K2 視同 opt 鍵) | 非負整數 | 已套:拒絕類 |
| `mouseClick`／`mouseDblClick`／`mouseDrag` 之 `button`、`mouseScroll` 之 `direction` | 列舉 | 已套(原即拒絕未知值);mk1221:`button` 之 `null` 視為未給取 `'left'`(dspec K2,與 `count`／`amount` 一致;`direction` 為必須參數不適用);訊息固定詞彙(mk1179 規則 8) |
| `sendChar`,`sendString`,`sendCombo` 之內容(必須之位置參數) | 字串或有限數字 | 已套:拒絕類(內容) |
| `mouseClick`,`mouseDblClick`,`mouseScroll` 之 `x`,`y`;`mouseDrag` 之 `x1`~`y2` | 必須之位置參數:有效數字(含數字字串、小數、負數) | 已套:拒絕類(位置;2026-12-11 mk906 `toCoord`).座標先於 `count`、`button` 檢測;數字字串以 `Number()` 後之數值送出(如 `' 12 '`→`12`、`'1e1'`→`10`、`'-0'`→`0`),整數與標準寫法之字串送出內容不變 |
| `runScp` 步驟之 `x`,`y` | 經 `iseint` 後再經 `mouseClick` 之座標檢測 | 已套(雙層);`runScp` 層訊息含給定值(既有,低優先未改) |
| `ckPic` 算出之點擊／拖曳落點 | 由有效之偏移與區域算得(有限數) | 已套(經 `mouseClick`／`mouseDrag` 之座標檢測為第二道) |
| `compare` 之 `scale`,`px`,`py`,`screen*` 之區域 | 非鍵 | 刻意不套(不送出實體輸入):`screen*` 由 sharp 拒收非整數,`scale` 由乘法隱式轉換(回傳之 `scale` 保留原型別) |
| `getSettings`,`action` | 無 opt | — |

**自寫寫法改用 wsemi(A 類,盤查 M1~M8)**:M1 `isfun`(`mousekey`,`screen`),M2 `isestr`、M3 `sep(input,'+')`(`keySyntax`),M4 `fsDeleteFile`(`screen` 暫存圖),M5~M6 上表,M7 `iseint`(`runScp`),M8 `chkFsResult`(`recScp`,寫檔失敗 `process.exit(1)`).
語意差異:M1、M2 無;M3 與原 `split/trim/filter` 以 30 萬條隨機字串(含各種空白)對拍輸出全同;M4 `unlinkSync` 會刪除任何非資料夾之項目(含連結),`fsDeleteFile` 只刪一般檔案(暫存圖由截圖 exe 建立為一般檔案;若為連結則留下),失敗改回結果物件(仍忽略);M5 opt 只讀自有屬性、非一般物件視為未給;M7 `Infinity`、`'0x10'`、非安全整數不再接受;M8 寫檔失敗由離開碼 0 改為 1.
**不改用(D)**:M9 `recScp` 之 `spawn` → wsemi `execCliSession`——對 AutoHotkey 視窗(`execCliSession` 固定 `windowsHide`)之影響須實跑程式驗證,本輪不啟動桌面程式,故不改(盤查 U5);`getSettings` 讀 JSON5(`fsReadJson` 只解嚴格 JSON);`waitPics` 輪詢(`waitFun` 之失敗通道與事件不同);`compare` 之 `instanceof Promise`(偵測第三方模組).
**測試**:`unit-optValues`(不需桌面、瀏覽器與桌面程式;數值與布林之輸入矩陣、數字字串、`Infinity`／`'false'`、寫入目標拒絕、`runScp` 腳本數值、`recScp` 寫檔失敗以子行程斷言離開碼;`recScp` 之錄製行程以替身 `test/tools/stubRec.mjs` 取代);`unit-keySyntax`(分割與拒收訊息).
`unit-inputGuard`(`count`／`amount`、`mouse*` 座標(33 種值 × 4 函數之每個座標)與 `send*` 內容之輸入矩陣、`init` 只讀一次,於子行程 `test/tools/inputChild.mjs` 以假替身驗,子行程攔下 `execFile`／`spawn` 故不會落到真實 AutoHotkey;`ensureBins` 拒收;`ckPic` 建夾失敗與目錄連結).`api-ensureBins` 接線段(真實 AutoHotkey 接縫,`execFile` 換為記錄替身):座標之送出參數(數字字串轉值)與無效座標 0 次啟動.`unit-optValues`:`modeCompare`／`fdTar` 之正向對照與拒收、`waitPics`／`ckPics` 轉傳之拒收.
**變異**(2026-12-04,80 項,鏡像根上改一處,全數擊殺):數值不轉型、改回原值、範圍放寬或收窄、預設值、門檻改含等號、拒絕類改回取預設、檢測改在點擊中途、`init` 讀兩次或收窄讀取範圍、`ensureBins` 不拒或原樣轉交、建夾不檢結果或不跟連結或先截圖、送出內容改回字串化或放寬／收窄、`recScp` 不檢結果、`keySyntax` 退回原寫法等.「只有 `threshold` 不經 `Number()`」為等價(比較運算子本即轉數值);現 `threshold` 與偏移量共用同一轉換,該變異由偏移量之案擊殺.
**寫測試之限制**:`opencv-js` 之值物件轉換以 `for-in` 走訪,污染 `Object.prototype` 之案(驗「只讀自有屬性」)須先以替身取代 `compare.calcSimilarityAndDraw`;應被拒之路徑輸入須以夾具內之暫存夾為工作目錄執行.

## R11 測試之目錄連結夾具(2026-12-04,mk896d)

**why**:發布前之全套於 Windows 沙箱內以快照執行(工作夾為自主機掛載之資料夾),於其內 `fs.symlinkSync(…, 'junction')` 回 `EPERM`;只在主機驗過之測試到發布時才紅.沙箱自身之磁碟(系統暫存夾)可建.
**規則**:
1. 測試要建目錄連結者一律經 `test/tools/dirLink.mjs` 之 `openDirLinks(首選夾)`:首選夾(`test/_tmp/<案名>/`)實際建一個探測連結;不能建即改用系統暫存夾下 `mkdtemp` 建之夾(用畢清除).連結與其目標都建在回傳之 `dir`.
2. 兩處皆不能建(`ok` 為 `false`)時:不需連結之斷言照跑,其後 `this.skip()`,原因寫入案名與紀錄.不得靜默通過、不得以替身假造連結.
3. 夾具須自驗前提(是連結;指向資料夾,或目標不在),使換了位置仍能證明原性質.
4. 清理呼叫 `close()`(逐一拆除連結並回驗,不跟進目標),之後才遞迴刪除所在之夾.
**盤點指令**(可重跑):`git grep -n --untracked -E "symlinkSync|symlink\(|junction" -- test ":!test/tools/dirLink.mjs"`(應無命中).站點全集:`unit-inputGuard` 之 `ckPic` 建 `fdTmp` 兩案.
**驗證**(手動):主機直接跑(走首選夾);沙箱 `sbx-run … --cmd "npx mocha test/unit-inputGuard.test.mjs --timeout 180000"`(紀錄須見 `[dir-link] 首選夾不能建目錄連結` 而兩案通過).

## R12 測試清理之刪除一律帶重試(2026-12-11,mk906 第 1045 項)

**why**:Windows 負載下(防毒掃描、索引、剛結束之子行程仍持有檔案)遞迴刪除測試暫存夾偶發 `ENOTEMPTY`、`EBUSY`、`EPERM`,使與被測物無關之 `after` 或 `afterEach` 失敗;Node `fs.rmSync` 之 `maxRetries`／`retryDelay` 只在 `recursive: true` 時生效.
**規則**:
1. 測試(含 `test/tools/`)刪除暫存夾或暫存檔,一律經 `test/tools/rmTree.mjs` 之 `rmTree(路徑)`(`recursive`、`force`,`maxRetries: 10`、`retryDelay: 300`;常數 `RM_RETRY`),不直接呼叫 `fs.rmSync`.
2. 夾內有目錄連結者,先以 `dirLink.mjs` 之 `close()` 拆除連結,才呼叫 `rmTree`(R11 規則 4).
3. 刻意不套:R06 之 wsemi 統一版 `test/tools/loadTrial.mjs` 之 `rmSync`／`unlinkSync`(須與 wsemi 位元組全等,重試由 wsemi 統一修改,已入 feedback);只刪空夾之 `rmdirSync`(「非空即略過」包於 try/catch 者,`dirLink.mjs` 探測用之空夾,`unit-inputGuard` 夾具之「使夾不存在」);`dirLink.mjs` 拆連結之 `unlinkSync`／`rmdirSync`(不得跟進連結);單一檔案之 `unlinkSync`(`unit-screen` 包於 try/catch;`unit-runScp` 之腳本檔,其後即 `rmTree` 整夾).
**盤點指令**(可重跑):`git grep -n --untracked "rmSync(" -- test`(應只命中 `test/tools/rmTree.mjs` 與 `test/tools/loadTrial.mjs`);`git grep -n --untracked -E "unlinkSync|rmdirSync" -- test`(命中者逐一屬規則 3 之刻意不套).
**站點全集**(2026-12-11):改經 `rmTree` 者 40 處(`api-ensureBins` 7、`unit-binManifest` 3、`unit-ckPic` 4、`unit-mousekey` 3、`unit-pwInstall` 4、`binEnv` 2、`unit-inputGuard`／`unit-loadTrial`／`unit-npmPack`／`unit-optValues`／`unit-runScpTrace`／`unit-waitPics`／`unit-waitPicsTrace` 各 2、`dirLink`／`unit-compare`／`unit-runScp` 各 1);刻意不套如規則 3.

## R13 使用者給之名稱、路徑、語法與腳本內容之檢測(2026-12-14,mk1168,排程第 1168 項＋第 1146 項⑫之本套件站點)

**規格(唯一真理源)**:主控跨套件規格 dspec〈輸入參數之檢測機制〉(K3 及其例外、K4 檢測之值即使用之值、K9／V20 訊息不回顯給定值、V19 訊息句型 `invalid <名>: must be <描述>`、V11 讀取一次、V17 檢測先於副作用、A1 陣列元素逐一檢測、O1 一般物件).本節只摘要,與 R10 並用(R10 管數值與布林之 opt,本節管「會組成路徑、會成為語法、會成為腳本內容」之使用者輸入).
**why**:①`name`／`names` 原只判「非空字串」,而名稱組成 `{fdTar}/{name}.png`、`{fdTmp}/{name}.all.png`／`.det.png`:`'../x'`、`'a/b'`、`'C:\\x'`、保留裝置名使寫入落在 `fdTmp` 之外;`waitPics` 傳非陣列時於輪詢中空轉約 90 秒才失敗;`isearr([null])` 為假而 `isearr([null,null])` 為真(同類輸入判定不一),以它判腳本陣列使 `[null]` 整份被靜默視為無內容.②`recScp(fp)` 原於錄完後才發現 `fp` 無效,錄製內容全失;`spawn` 無 `'error'` 監聽,執行檔不存在時行程崩潰、提前結束時無聲掛住.③`keySyntax` 以 `obj[k]` 查表使 `'constructor'`、`'__proto__'`、`'toString'` 等繼承屬性被當成合法鍵,空段(`'ctrl++a'`)被靜默吃掉.
**規則**:
1. **名稱為單一路徑段**:`ckPic` 於入口 `chkPath(name,'name',{segment:true})`,無效即拋;`waitPics`／`ckPics` 經內部 `src/getNames.mjs`(不對外匯出)於 `getTrace` 之後、任何截圖、寫檔、輪詢、滑鼠鍵盤動作之前檢測並取**快照**:字串視為單一名稱之陣列(空字串亦然,由元素檢測拒絕);容器與元素以 wsemi `chkValues(names,'S1','names',{nonEmpty:true})` 判定(dspec〈資料陣列〉:元素以自有屬性描述讀取、不呼叫存取器、空洞視為 `undefined` 而無效、遇第一個無效元素即停、回傳新陣列為快照),再逐一 `chkPath(…,{segment:true})`;**不用 `isearr`**(它把 `[null]` 視為空),亦不自寫陣列走訪.訊息:`invalid names: must be a non-empty array`／`invalid names: must be a readable array`／`invalid names[i]: must be a non-empty string|a readable value`／`invalid name|names[i]: must be a single file or folder name (…)`,皆不含給定值.
2. **`recScp(fp)` 入口檢測**:`chkPath(fp,'fp',{file:true})` 且 `fp` 不得為既有資料夾(`invalid fp: must be a file path`),先於 `ensureBins`、啟動錄製與錄製.
3. **錄製行程之失敗由 `recScp` 本身處理**:`spawn` 同步拋錯、`child.on('error')`、`child.on('exit')`(Ctrl+C 處理開始前)皆以固定詞彙 reject:`recScp: failed to start the recording process (<CODE>)`／`recScp: the recording process exited before the recording was stopped (code N|signal SIG)`,`<CODE>` 只取 `^[A-Z][A-Z0-9_]{0,31}$` 之錯誤碼(不含原生訊息與路徑);失敗時移除 `SIGINT` 監聽、終止子行程、**不寫檔**.Ctrl+C 之流程(寫檔失敗離開碼 1、成功 0)不變.測試一律以替身執行檔或注入之 `spawn` 替身,不啟動真實 AutoHotkey.
4. **`keySyntax`(`xdotoolToAhk`)**:查表只認自有屬性(`Object.prototype.hasOwnProperty.call`),不用 `obj[k]`;以 `+` 分段並 `trim`(wsemi `trim`;mk1221 由 lodash-es `trim` 改,33.7 萬字串對拍 0 差異)後,全空 → `xdotoolToAhk: empty input`,任一空段 → `xdotoolToAhk: invalid input: must be keys joined by '+' without empty segments`;未知修飾鍵 → `xdotoolToAhk: unknown modifier`(不含給定值);非 `isestr` → `invalid input: must be a non-empty string`.**未知多字元主鍵**(不在 `SPECIALS` 表,原一律包成 `{name}` 交 AutoHotkey):包裝前須符合 `^[A-Za-z0-9_]+$`(AutoHotkey 鍵名之字元),否則 `xdotoolToAhk: invalid input: must be a key name of letters, digits and underscores`(mk1179;`'Enter 1000'` 原成 `{Enter 1000}` 即連按 1000 次,`'a}'`、`'{}'`、分號、百分號、空白、非 ASCII 皆成為語法而非鍵名);**單一字元主鍵**(含標點如 `;`)不經此分支,照原樣輸出,不受白名單影響.
5. **`runScp` 腳本內容**(dspec A1、K2、K3 之例外、V17;mk1179 收嚴):`loadScript` 讀檔後,單一物件(`isPlainObj`;mk1221 由 `isobj` 改,對拍 JSON5 可產生之值域 0 差異,見 state〈驗證紀錄〉)包成陣列,**頂層須為陣列**(非 `isarr` 即拒 `invalid script: must be an object or an array of objects`,含 `null`、數字、字串、布林;原只印無內容而靜默返回);**空陣列為明載之無內容**(`runScp` 以 `isarr1` 判定:印 `no content found or empty script.`、發 `empty`、返回),**不用 `isearr`**(它把 `[null]`、`['']` 當空陣列而靜默略過,`[null,null]` 卻通過);每個元素須 `isPlainObj`,否則 `invalid script[i]: must be an object`(`[null]`、`[null,null]`、`[1]`、`[[]]` 皆拒);**全部腳本物件與步驟於任何點擊前檢測完並取快照**:`getScript(sp, ii)` 依序 `getRepeat`(`repeat` 給了而非安全整數拒絕)、`steps`(缺鍵與 `null` 為無步驟;**給了而非陣列拒絕** `invalid script[i].steps: must be an array`,原視為空而靜默略過,理由:`steps` 決定是否點擊與點在何處,屬 K3 例外之鍵)、逐步驟 `getStep(st, ii, j)`(`x`／`y` 須安全整數,訊息 `invalid script[i].steps[j].x|y: must be a safe integer`,不含給定值;`delay` 非 0~2147483647 之整數取 0);`getStep` 為預檢與執行之**單一判定**,`runSps` 只執行快照、不再判定(K4、V11);預檢失敗不發任何 `onTrace` 事件(`start` 之前),`error` 事件只對應點擊拋錯.
6. **範圍有明定**(每個範圍皆附理由):`ckPic.threshold` 為 `[-1, 1]`(相似度值域:灰階 `TM_CCOEFF_NORMED` 為 [-1,1],彩色 `1−TM_SQDIFF_NORMED` 為 [0,1];比較式為 `similarity > threshold`,超出值域之門檻使比較恆真或恆假,點擊成為無條件或永不);`mouseClick.count`、`mouseScroll.amount` 為 0~1000 之整數(每次動作約數十毫秒且期間滑鼠為腳本所控,原可至 9.0e15 等同無限期霸占滑鼠;1000 次約需數十秒,遠大於連點與捲動之實需);`dx`/`dy`/`dx1`/`dy1`/`dx2`/`dy2` 為有效數字(`rd.strictNum`);`fdTmp`／`fdTar` 為 `rd.strictPath`(`fdTmp` 加 `nonBlank`);`modeCompare` 為 `rd.strictEnum`.
7. **`mousekey.init`／`screen.init`**:`opt` 為 `null`/`undefined` 視為未給;函數鍵只讀一次,`undefined`／`null` 視為未給,非函數(含字串、數字、物件)拋 `invalid opt.moukey: must be a function`／`invalid opt.screenshot: must be a function`(原靜默忽略,使呼叫端以為替身已生效而實際走真實滑鼠鍵盤);R10 規則 7 之讀取範圍(繼承屬性、類別實例)不變.
8. **`button`／`direction`**:只收原始型別之字串(不收 `String` 物件或有 `toString` 之物件),訊息 `invalid button: must be one of 'left', 'right', 'middle'`／`invalid direction: must be one of 'up', 'down', 'left', 'right'`,不含給定值.
9. **錯誤訊息不以樣板字串回顯輸入或路徑**(dspec K9、V19、V20;mk1179 收尾):`ckPic` 之 `opt.fdTar` 不是資料夾、`{fdTar}/{name}.png` 不是檔案,原訊息帶路徑(`opt.fdTar[<路徑>] is not a folder`、`fpTar[<路徑>] is not a file`),現為 `invalid opt.fdTar: must be an existing folder`、`invalid name: must be the name of an existing png file in opt.fdTar`.訊息中允許插值者只有**程式常數**:參數名(`${name}`,由呼叫端字面傳入)、上限常數(`${TIMES_MAX}`)、迴圈序號(`${ii}`、`${j}`).
**站點全集**(盤點指令,可重跑):
- 使用者名稱組成路徑者:`git grep -n -E "\\$\\{(fdTar|fdTmp)\\}" -- src` → 組路徑者只有 `ckPic.mjs`(`fpTar`、`fpAll`、`fpDet`,其前於入口檢測 `name`);`waitPics`／`ckPics` 之名稱經 `getNames`(`git grep -n "getNames" -- src` → 兩處呼叫);`action.mjs` 之 `${name}` 全為註解掉之死碼(只報告,不改).
- 呼叫者給之完整路徑(非名稱→路徑):`screen.screenSave(fp)`、`compare` 之檔案參數、`runScp(fp)`(唯讀)、`getSettings(fp)`、`recScp(fp)`(本規則 2);前四者不寫入呼叫者未指定之位置,刻意不套 segment 檢測.
- `isearr` 殘留:`git grep -n "isearr" -- src`(應只命中 `runScp.mjs` 說明為何不用之註解,不得有呼叫).
- 以 `obj[k]` 查使用者字串者:`git grep -n -E "\\[(k|key|name|tok)\\]" -- src/keySyntax.mjs`(應只命中 `hasOwnProperty` 守門後之一行).
- 錯誤訊息以樣板字串回顯之全集(規則 9):`git grep -n -E 'Error\([^)]*[$][{]' -- src` → 命中只應有 `mousekey.mjs`(`${action}`:內部非匯出函數 `moukeyAhk` 之 `switch` 值,由 6 個字面呼叫點傳入;`${name}`、`${TIMES_MAX}`:程式常數)、`runScp.mjs`(序號)、`action.mjs` 之註解;其餘 `throw new Error(<變數>)` 之變數須為固定詞彙(`chkPath`／`chkValues` 之 V19 字串、`msgStart`／`msgExit`).
**已知未改(觀察,非本規則範圍)**:進度輸出 `console.log`(`ckPic` 之 `console.log(name, 'similarity', …)`)回顯名稱,非錯誤訊息;(原列之**原生 fs／JSON5 錯誤**〔`runScp` 之 `readFileSync`／`JSON5.parse`、`compare`、`screen` 之讀寫檔〕已於 2026-12-15 mk1221 改固定詞彙加 `code`,見 R14;)`keySyntax` 單一字元主鍵若為 AutoHotkey Send 之特殊字元(`{`、`^`、`!`、`#`)仍照原樣輸出(不能形成指令,但輸出為不完整之按鍵序列);`keySyntax` 之 `SPECIALS` 表無 `scroll_lock`,`Scroll_Lock` 經未知主鍵分支輸出 `{Scroll_Lock}`(AutoHotkey 之鍵名為 `ScrollLock`,輸出不變、白名單放行);`compare.mjs` 之尺寸過小訊息帶影像尺寸(量測值、非輸入字串或路徑,且為中文);M9(`recScp` 之 `spawn` 改 `execCliSession`)未做.
**測試**:`unit-nameGuard`(14 案:`ckPic`／`waitPics`／`ckPics` 之名稱矩陣、非陣列於輪詢前即拒絕、快照不隨呼叫端陣列變動、`[null]`／`[]`)、`unit-recScpGuard`(9 案〔mk1221 增 1 案,見 R14〕:`fp` 矩陣、`/force` 以外之參數、`error`／`exit` 之固定詞彙、無部分寫入、`SIGINT` 監聽移除;以替身執行檔,子行程 `test/tools/recScpChild.mjs`＋`stubRec.mjs`)、`unit-keySyntax`(26 案:自有屬性、空段;mk1179 增 4 案:白名單拒絕清單〔空白、大括號、分號、百分號、標點、非 ASCII、控制字元、`Down{Down 100}`,含修飾鍵前綴〕附固定訊息與不洩漏標記、合法鍵名輸出不變、經 `normalizeKey` 風格之特殊鍵名輸出不變、單一字元標點主鍵照原樣)、`unit-runScpTrace`(19 案:`[null]`／`[null,null]`／`[]`、元素非物件;mk1179 增:頂層非陣列非物件、`steps` 非陣列與缺鍵/`null`/`[]` 正向對照、任一步驟或腳本無效於任何點擊與事件之前拒絕、預檢與執行同一判定、進度輸出之 `sp(i/n)`)、`unit-optValues`(43 案:`threshold` 範圍、`fdTmp`／`fdTar`／`modeCompare` 嚴格值;mk1179 增:`fdTar`／圖檔不存在之固定詞彙且不含路徑與名稱)、`unit-waitPicsTrace`(9 案:`fdTar`／圖檔不存在之訊息改為完整比對固定詞彙)、`unit-inputGuard`(`count`／`amount` 上限、`init` 非函數、`button`／`direction` 固定訊息).
**變異**:最終樹 275 項殺 271,存活 4 項皆判等價(`modeCompare` 之預設值、`recScp` 之 `isFolder` catch 回傳值、`toToken` 之無效回傳值、成功路徑 `process.exit(0)` 之引數),各附可重跑之證據(`git grep -n modeCompare -- src/ckPic.mjs`、`git grep -n isFolder -- src/recScp.mjs`、`git grep -n toToken -- src/recScp.mjs`、`git grep -n exitCode -- src` 無命中);明細見 `sgud/state/state.md`〈驗證紀錄〉2026-12-14.四項指名變異(去掉 `name` 單段檢測、去掉 `fp` 入口檢測、去掉 `'error'` 監聽、自有屬性查表改 `obj[k]`)改後須仍被擊殺.
**變異(mk1179)**:對 `src/ckPic.mjs`、`src/keySyntax.mjs`、`src/runScp.mjs` 之改動行(`--test-files` 為 `unit-keySyntax`、`unit-runScpTrace`、`unit-optValues`、`unit-waitPicsTrace`,`--bail --test-timeout 20000`)94 項殺 91、存活 3 項:`getDelay` 無效時之回傳值 `0` 改為 `(-1)`／`undefined` 2 項判等價(該值只被 `> 0` 比較消費,三者皆假;證據 `git grep -n -E "timeDelay(St)?" -- src/runScp.mjs`);`size(scripts)` 之引數改 `undefined` 1 項(進度行之總數無斷言)補案 `unit-runScpTrace` 之「進度輸出」案,`--rerun … --ids M078` 後被殺.任務書指名之三類變異另以 `--custom` 逐項驗證且皆被殺:去掉白名單、預檢只及第 1 步或第 1 個腳本(`x`、`y`、`repeat` 各一)、`steps` 非陣列與頂層非陣列照收、兩處固定詞彙改回路徑回顯.
**相依之測試**:`test/api-ensureBins.test.mjs` 之 `startRec` 啟動 `recScp` 而不等待,須接住其 Promise(`.catch`):替身行程被終止後 `recScp` 依規則 3 reject,未接住即成為未處理之 rejection,`opencv.js` 之處理器將其改拋而使整個 mocha 行程中止(全套於載入該檔後即結束,離開碼 7,非單案失敗).日後凡在行程內呼叫 `recScp` 之測試皆須接住或 `await`.

## R14 檔案讀寫、暫存截圖、錄製解析與 opt 讀取之收斂(2026-12-15,mk1221,改用 wsemi 既有函數與低缺陷修正)

**規格(唯一真理源)**:主控跨套件規格 dspec〈輸入參數之檢測機制〉(V4 opt 只讀一般物件之自有屬性、V11 每鍵讀一次且 `debug`／`funLog` 於業務鍵之後讀、K2 `null` 視為未給、K3 不影響安全之選項無效即取預設、K9／V19／V20⑥ 訊息固定詞彙不回顯路徑與內容、保留 `code`);自有套件已有之函數優先(wsemi `fsIsFolder`、`genTmpFilePath`、`fsDeleteFileSafe`、`fsReadText`、`fsWriteBufferAtomic`、`chkFsResult`、`getOptReader`、`getTrace`、`trim`、`isPlainObj`).本節只摘要.
**規則**:
1. **讀檔失敗為固定詞彙並保留 `code`**:`runScp` 之 `loadScript` 以 `chkFsResult(fsReadText(fp), 'runScp: failed to read the script file')`(`fp` 無效亦同一訊息,不再拋原生 `TypeError`);JSON5 解析失敗經 `parseScript` 拋 `runScp: failed to parse the script file`,僅當 `lineNumber`／`columnNumber` 皆為安全整數時附 ` (line L, column C)`,**不含檔案內容**(原 JSON5 訊息回顯出錯處字元);`compare` 之 `readImage`、`screen` 之暫存圖讀取(wsemi 無讀二進位之 `fsReadBuffer`,故保留 `fs.readFileSync` 於 `try/catch`,錯誤以 `chkFsResult({ error: err || 'read failed' }, '<固定詞彙>')` 轉為固定訊息加 `code`):`compare: failed to read the image file`、`screen: failed to read the screenshot file`.
2. **存圖一律原子寫入**:`screenFullSave`、`screenSave`、`compare.writeImage` 以 `chkFsResult(fsWriteBufferAtomic(fp, buf, { createParent: false }), '<固定詞彙>')`(`screen: failed to write the image file`、`compare: failed to write the image file`).**`createParent: false`**:wsemi 預設會建立缺少之上層資料夾,本套件原 `writeFileSync` 為上層須已存在,不於呼叫者未指定之位置建資料夾,故明給 `false` 保持原語意;其後果:上層不存在、目標為資料夾時 wsemi 回字串錯誤(無 `code`),系統層錯誤(`EPERM`、`EBUSY` 等)保留 `code`.中文路徑可寫(`unit-fileIo` 實測).
3. **截圖暫存 png**:`getScreenWin32` 以 `genTmpFilePath('png', { prefix: 'w-mousekey-shot-' })` 取名(取代自組之 `_shotSeq` 序號),`try { execProcess; 讀檔 } finally { fsDeleteFileSafe(fpOut) }`——截圖行程拒絕或讀檔拋錯時亦刪除(原殘留於系統暫存夾);R02 要點 5(交換檔不寫執行檔所在夾)不變.
4. **`getTrace` 只收自有之 `onTrace`**:`waitPics` 之順序為 `getNames` → `getOptReader`(`keys: ['numMax','timeDelay','onTrace']`)→ `rd.strictInt('numMax')`(opt 非一般物件即拋)→ `rd.num('timeDelay')` → `getTrace({ onTrace: rd.read('onTrace') })`;`runScp` 於入口 `getOptReader(…, { keys: ['onTrace'] })` 後同式.先 names 後 opt 之拋錯順序不變(`unit-optRead` 釘住);**行為變化**:繼承之 `onTrace`、`runScp` 之類別實例 opt、讀取拋錯之存取器皆視為未給(原 `getTrace(opt)` 以 lodash `get` 讀整個 `opt`,存取器拋錯原樣拋出);已撤銷之 Proxy 為 `waitPics` 之 opt 時拒絕 `invalid opt: must be a readable object`(原拋原生 `TypeError`).
5. **`drawBorderColor` 無效取預設 `'#f00'`**:`compare.mjs` 之 `isColorStr`(`isestr` 且 `oc.toRgb` 不拋)與 `getDrawColor(rd)`(`rd('drawBorderColor', '#f00', isColorStr, 'a valid color string', "'#f00'")` 後 `oc.toRgb`),`calcSimilarityAndDraw`、`screenAndDrawCircle` 共用同一判定;`opt.debug: true` 時警告 `[w-mousekey <函數名>] invalid opt.drawBorderColor: must be a valid color string, using default '#f00'`(不含給定值).**已知**:wsemi `color.mjs` 於解析失敗時先 `console.log(err)` 再拋錯(雜訊),且無不拋錯之驗證函數(見 feedback);測試以靜音 `console.log` 處理.
6. **`button` 之 `null` 取 `'left'`**:`normalizeBtn` 對 `undefined`／`null` 取 `'left'`(`mouseClick`、`mouseDblClick`、`mouseDrag` 共用);其餘帶預設之位置參數已逐一查:`count`、`amount` 之 `null` 原即取預設(`toTimes`),`direction`、座標、內容為必須參數不適用,`init(null)`、`compare` 之 `opt = null` 原即視為未給.
7. **`recScp` 之錄製輸出解析抽為 `src/recParser.mjs`**(`createRecParser()` → `{ push(text) }` 回 `{ clicks, ignored }`,不匯出於 `WMousekey`):緩衝 = 上次尾段 + 新文字,以 `\` 切段,**最後一段為未完之尾段保留至下次**;完整段 `trim` 後空白略過,只收 `^Click (-?\d+) (-?\d+)$` 且座標為安全整數者(`-0` 取 `0`),其餘計入 `ignored`;尾段逾 256 字元丟棄並計入 `ignored`.`recScp` 逐筆以收到時刻計 `delay`(基準不變),`ignored > 0` 時於 stderr 輸出數量(不含內容).AutoHotkey 錄製腳本 `zrecord.ahk` 之實際輸出格式:`FileAppend "Click " x " " y "\`n", "*"`(`Click X Y\` 加換行,座標可為負整數).測試不起 AutoHotkey,以注入之假子行程餵文字段.
8. **其他替換**:`recScp`、`ckPic` 之跟進連結判斷改 `fsIsFolder(fp, { followLink: true })`(R10 規則 8);`keySyntax` 之 `trim`、`runScp` 之 `isobj` 改 wsemi 版(R13 規則 4、5,對拍 0 差異).
**站點全集**(盤點指令,可重跑):
- 原生檔案讀寫:`git grep -n -E "readFileSync|writeFileSync" -- src ':!src/action.mjs'` → 應只命中 `compare.mjs`(`readImage`,`try/catch`＋`chkFsResult`)、`screen.mjs`(暫存圖讀取,同)與 `getSettings.mjs`(**已知未改**:讀設定檔之原生錯誤含路徑,非本輪範圍).
- 固定詞彙之全集:`git grep -n -E "failed to (read|write|parse)" -- src`(6 個訊息,各有測試:`unit-fileIo`).
- `getTrace(`:`git grep -n "getTrace(" -- src` → 只應有 `waitPics.mjs`、`runScp.mjs` 各一處且引數為 `{ onTrace: rd.read('onTrace') }`(`unit-optRead` 釘住讀取順序與只讀自有).
- 自寫暫存檔名:`git grep -n -E "_shotSeq|os\.tmpdir" -- src` 應無命中.
**測試**:`unit-fileIo`(21 案:暫存圖於截圖行程失敗／讀檔失敗／讀檔拋出假值或字串／成功之清理與命名、`screenFullSave`／`screenSave` 之中文路徑／覆寫／無暫存殘留／固定訊息與唯讀目標之 `code`、`compare` 讀寫錯誤〔含讀檔拋出假值或字串〕、`runScp` 讀檔與 JSON5 解析之固定詞彙〔含解析錯誤只帶部分位置時不附位置〕與頂層物件 `__proto__` 鍵;以注入之 `cp.execFile` 替身＋`test/tools/stubShot.mjs`,不截圖)、`unit-recParser`(9 案:純函數,含 1～2 點之全部切法、逐字元、亂數切法等價、尾段上限〔256 保留、257 捨棄〕、畸形段)、`unit-recScpChunks`(7 案:假子行程以 chunk 計畫餵輸出,`test/tools/recScpChunksChild.mjs`,含 `delay` 基準、stdout 之 `recorded: click at (x, y), delay: Nms` 與 stderr 略過個數)、`unit-recScpGuard`(+1 案:`fp` 為指向資料夾之目錄連結時拒絕,證 `fsIsFolder` 之 `followLink`;連結建不出時略過並印出原因)、`unit-optRead`(10 案:`timeDelay` 表、已撤銷 Proxy、存取器拋錯、只讀自有、讀取順序)、`unit-optValues`(+3 案:`drawBorderColor` 有效／無效／debug)、`unit-inputGuard`(`button` 之 `null`;`ensureBins` 三處差異各 1 案).
**變異**:見 `sgud/state/state.md`〈驗證紀錄〉2026-12-15.

## 改動範圍 → 測試檔對照(規範:依輪次只跑受影響者)

| 改動 | 測試檔 |
| --- | --- |
| `src/ensureBins.mjs`,`bin/manifest.json`,`bin/*`,`toolg/genBinManifest.mjs` | `api-ensureBins`,`unit-binManifest`,`unit-npmPack` |
| `.npmignore`,`.gitignore`,`.gitattributes`,`package.json`,新增/搬移套件根檔案 | `unit-binManifest`,`unit-npmPack` |
| `src/ckPic.mjs`,`src/waitPics.mjs`,`src/runScp.mjs`,`src/compare.mjs`,`src/recScp.mjs` 之 opt／數值處理 | `unit-optValues`(R10,不需桌面,`--lock`);`src/keySyntax.mjs` 另跑 `unit-keySyntax` |
| `src/getNames.mjs`,`src/ckPic.mjs`／`src/ckPics.mjs`／`src/waitPics.mjs` 之名稱檢測,`src/recScp.mjs` 之入口檢測與錄製行程錯誤處理,`src/runScp.mjs` 之腳本元素檢測(R13),`src/ckPic.mjs` 之不存在訊息與 `src/keySyntax.mjs` 之主鍵白名單(R13 規則 4、9) | `unit-nameGuard`,`unit-recScpGuard`,`unit-runScpTrace`,`unit-optValues`,`unit-keySyntax`,`unit-waitPicsTrace`,`unit-inputGuard`;`recScp` 另跑 `api-ensureBins`(接線案不得留下未處理之 rejection;R13 相依之測試) |
| `src/mousekey.mjs`,`src/screen.mjs` 之 `init`／`count`／`amount`／座標／送出內容,`src/ensureBins.mjs`,`src/ckPic.mjs` 之建夾 | `unit-inputGuard`(R10,不需桌面,`--lock`)＋`api-ensureBins` |
| `src/screen.mjs`(暫存圖、存圖),`src/compare.mjs`(讀寫圖、`drawBorderColor`),`src/runScp.mjs`(讀檔、解析、`onTrace`),`src/waitPics.mjs`(`timeDelay`、`onTrace`),`src/recScp.mjs`／`src/recParser.mjs`,`src/mousekey.mjs` 之 `button`(R14) | `unit-fileIo`,`unit-recParser`,`unit-recScpChunks`,`unit-optRead`,`unit-optValues`,`unit-inputGuard`,`unit-recScpGuard`,`unit-runScpTrace`,`unit-waitPicsTrace`(皆不需桌面,`--lock`);`screen.mjs` 另跑 `api-ensureBins`(接線) |
| `test/tools/rmTree.mjs`,測試之清理 | R12 盤點指令＋全套 |
| `test/tools/dirLink.mjs` | `unit-inputGuard`(R11;主機＋沙箱各一次) |
| `src/mousekey.mjs`,`src/screen.mjs`,`src/recScp.mjs`,`src/WMousekey.mjs` | 上列 + `unit-screen`(截圖,無視窗)+ `unit-keySyntax`;`unit-mousekey`,`unit-runScp`,`unit-ckPic`(實機段),`unit-waitPics`需可見Chrome與真實滑鼠,預設略過(R09),只在 `WMOUSEKEY_REAL_CHROME=1` 時跑,本機有人使用時不開;跑時須工作階段未鎖定、未中斷且使用者未在操作該畫面,視窗縮小可(須使用者端已設登錄),且測試開始前 200 秒起至結束,使用者不得操作遠端桌面(Windows 前景鎖 `HKCU\Control Panel\Desktop\ForegroundLockTimeout`=200000 ms:最後一次使用者輸入後 200 秒內,背景啟動之有頭 Chrome 無法取得前景、被當時之前景視窗遮住;超過則可,最大化之 VS Code 亦無妨)(見〈需真實桌面之測試之前置〉),一律`--lock-exclusive` |
| `src/waitPics.mjs`,`src/runScp.mjs`,`src/ckPic.mjs` | `unit-waitPicsTrace`,`unit-runScpTrace`,`unit-ckPic`(替身段)(不需桌面,`--lock`) + 4個桌面測試檔之實機案(`WMOUSEKEY_REAL_CHROME=1`,`--lock-exclusive`) |
| `test/tools/helper.mjs`,`test/tools/traceRecorder.mjs` | 4個桌面測試檔 + `unit-waitPicsTrace`,`unit-runScpTrace` + `unit-compare`(經 `launchHeadlessBrowser`)+ `unit-pwOnly`,`unit-pwWiring`,`unit-pwInstall` |
| `test/tools/fakeDesktop.mjs`,`package.json` 之 `w-playwright`,`w-playwright` 升版 | `unit-pwOnly`,`unit-pwWiring`,`unit-compare`(不需桌面,`--lock`);另以替身桌面實跑 4 個桌面測試檔(`NODE_OPTIONS=--import=<fakeDesktop.mjs網址>`,啟動受管 headless shell);有真實桌面時 4 個實機測試檔經沙箱(`sbx-run`,指令前加 `set WMOUSEKEY_REAL_CHROME=1&&`) |
| 測試之啟動點、桌面輸入、測試取得外部資源之方式,`test/tools/launchGuard.mjs` | `unit-pwOnly`,`unit-pwWiring`,`unit-pwInstall`,`unit-compare`,`unit-ckPic`;另依 R09〈執行期驗證〉以 `launchGuard` 包住全套 |
| `test/tools/loadTrial.mjs`,`test/tools/loadPreload.mjs`,wsemi升版 | `unit-loadTrial`(不需桌面,`--lock`);另以`loadTrial`實跑不需桌面之子集一次 |
| `toolg/gDistRollup.mjs` | 以`tmp/`重建UMD載入驗證(`ensureBins`之套件根,external/globals含`url`,`crypto`,`stream`,`stream/promises`,`os`) |

## 測試環境變數

- `WMOUSEKEY_TEST_NO_DESKTOP=1`:沒有桌面工作階段(服務/CI)時略過真截圖exe案;未設定時截圖失敗即測試失敗.

## 需真實桌面之測試之前置(2026-10-29;同日主控實測後改為新條件;2026-10-30 再補前景鎖條件)

- 先決(R09):4 個實機測試檔之實機案只在 `WMOUSEKEY_REAL_CHROME=1` 時執行,否則略過;開啟即會跳出可見之安裝版 Chrome 視窗並做實體輸入,本機有人使用時不開.
- `unit-mousekey`、`unit-runScp`、`unit-ckPic`、`unit-waitPics` 之 `before` 呼叫 `test/tools/helper.mjs` 之 `assertDesktopVisible()`:桌面截圖 RGB 全為 0 即以明確訊息失敗(不略過).
- 理由(實驗):遠端桌面工作階段不繪製(鎖定、中斷連線,或視窗縮小而使用者端未設下述登錄)時,桌面截圖全黑,AutoHotkey 送出之滑鼠鍵盤送不到視窗;程式皆能啟動、不報錯,只有斷言得空字串.10-26、10-27 兩次全套之 9 failing 與 10-29 縮小視窗之實驗完全相同 9 案;桌面繪製時全綠.
- **現行條件(2026-10-29 主控實測)**:使用者端已設登錄 `RemoteDesktop_SuppressWhenMinimized=2`,**遠端桌面視窗縮小時桌面仍會繪製,GUI 自動化可正常運作**(縮小狀態下 4 檔實測 12 passing).執行這 4 檔時須:**工作階段未鎖定、未中斷連線,且使用者未在操作該畫面**(執行期間勿於遠端畫面內操作滑鼠鍵盤);**視窗縮小可**,不需在最上層、不需焦點、部分顯示亦可(10-29 使用者實測:雙螢幕只部分顯示、焦點在本機另一瀏覽器時全綠);此處「視窗」指本機上之遠端桌面連線視窗,遠端桌面**內**之視窗另見下條.
- **條件更正(2026-10-30,主控查證)**:「使用者未操作」之確切意義為**測試開始前 200 秒起至結束,使用者不得操作遠端桌面(Windows 前景鎖 `HKCU\Control Panel\Desktop\ForegroundLockTimeout`=200000 ms:最後一次使用者輸入後 200 秒內,背景啟動之有頭 Chrome 無法取得前景、被當時之前景視窗遮住;超過則可,最大化之 VS Code 亦無妨)**.不必縮小 VS Code:10-29 下午之縮小視窗實驗,VS Code 開著而 12 passing.2026-10-29 21:04 舊版快照之 9/12 落空,桌面繪製正常(非全黑)而截圖見不到目標圖(相似度 0.52/0.70)、輸入全落空,原因為使用者當時正在操作 VS Code(前景鎖期間 Chrome 被遮);10-30 07:26 使用者操作 VS Code 時,舊版快照於 8 壓力行程下亦 1/10 次落空(相似度 0.5289),同時誤觸開出 Edge;使用者不操作畫面後,主控以改造後之 4 檔實跑 12 passing(9 秒,目標圖相似度約 1.0).新測試以 `waitTargetOnScreen`/mousedown 已送達為條件,遮蔽時於 15 s 以明確訊息失敗(不盲目鍵入).
- **對會盲目鍵入之測試(如改造前之舊版快照)**:每次執行前先以改造後 helper 做前景確認(桌面截圖見到目標圖後,才實體點擊並確認 mousedown 已送達測試頁面;見到目標之前不送任何輸入),失敗即停止整批、不得盲跑;負載試驗器 `test/tools/loadTrial.mjs` 的 `--guard <腳本>` 於每輪前執行該腳本、離開碼非 0 即停止其後各輪(離開碼 3).
- 此登錄屬**使用者端各機之設定**,換機須另設;`assertDesktopVisible()` 失敗(桌面全黑)時先確認:工作階段是否鎖定/中斷、該登錄是否已設,**不要反覆重試**.
- 宜避開他套件 CPU 滿載之測試(10-29 於 4 個負載行程並行時仍全綠,非硬性);4 檔獨占螢幕與滑鼠,須以 `--lock-exclusive` 取鎖(見〈R05〉).

## 變異驗證(2026-10-29,bin-mousekey;一次性,在`./tmp`副本上做,結果見任務報告)

| 變異 | 被抓到之測試 |
| --- | --- |
| 轉傳`floatingManifestUrl` | `api-ensureBins`:floatingManifestUrl not forwarded |
| 套件根取自`process.cwd()` | `api-ensureBins`:package root does not depend on the working directory |
| 不轉傳選項(names/fetch/cacheDir) | `api-ensureBins`:T3~T7多案 |
| 取得後仍用repo`bin/`路徑(mousekey exe/腳本,screen,recScp) | `api-ensureBins`:各接線案 |
| 不限`names`(mousekey/screen) | `api-ensureBins`:only the files its function needs |
| 另直連全域`fetch` | `api-ensureBins`:mousekey actions…without global fetch |
| 交換檔寫在執行檔所在夾 | `api-ensureBins`:screen…os.tmpdir() |
| `.npmignore`缺`/bin/*`,`!/bin/manifest.json`,`/bin-cache/`,`*.exe` | `unit-binManifest`:T1;`unit-npmPack` |
| 清單sha256/size/commit/name/mode錯 | `unit-binManifest`:schema,M4,T2,提交位元組比對 |
| 加`postinstall` | `unit-binManifest`:no install scripts |

## R15 非 Windows 之拒絕(2026-12-23)

- **規則**:本套件之執行檔皆為 Windows 版;實際執行之入口於取得執行檔(下載)、刪除、寫檔之前檢查 `process.platform`,非 `win32` 即以固定訊息 `operating system is not windows` 拒絕(與 w-ffmpeg、w-html2docx 相同).`import` 不拋錯;`ensureBins`(預先取得執行檔)不受限,供於他機備妥離線鏡像;無效參數之訊息優先.
- **站點**(全集):`src/mousekey.mjs` 之 `moukeyAhk`、`src/recScp.mjs`;`src/screen.mjs` 只在 `win32` 才用本套件之截圖執行檔,其他平台走 screenshot-desktop,刻意不擋.以 `mousekey.init`、`screen.init` 注入替身者不經此檢查.
- **why**:於 Linux 安裝本套件而未用到該功能者不受影響;用到時若不檢查,會先下載 Windows 執行檔再以系統錯誤(`spawn EACCES`)失敗,看不出原因.
- **盤點**:`git grep -nE "ensureBins\(|ensureTools\(" -- src`,每個會接著執行該檔之呼叫端,其前須有平台檢查.
- **測試**:`test/unit-notWindows.test.mjs`(改寫 `process.platform`、離線且空快取;拿掉檢查即轉紅).

