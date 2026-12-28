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
| R15 | 非 Windows 時,執行類函數於下載、刪除、寫檔之前以固定訊息拒絕;`import` 與 `ensureBins` 不受限 | `test/unit-notWindows.test.mjs` |
| R16 | 寫檔目標、外部程式、選項快照與影像比對(mk1764):`fp` 之檢測只經 `getFpOut` 且先於截圖與錄製;比對用本次截圖之緩衝區;`ckPic`／`ckPics`／`waitPics` 之選項於入口取一次快照(`getCkPicOpt`);OpenCV 初始化共用同一次等待、`cv.Mat` 一律釋放、讀圖一律 8 位元 RGB;外部程式只經 `execBin`(時限、固定訊息);`recScp` 於 Ctrl+C 後等輸出收完;鍵名錯誤帶 `E_ARG`;`getSettings` 只把不存在當成沒有設定 | `test/unit-getFpOut.test.mjs`,`test/unit-fileIo.test.mjs`,`test/unit-ckPicSnapshot.test.mjs`,`test/unit-compareImage.test.mjs`,`test/unit-execBin.test.mjs`,`test/unit-recScpGuard.test.mjs`,`test/unit-recScpChunks.test.mjs`,`test/unit-getSettings.test.mjs`,`test/unit-keySyntax.test.mjs`,`test/unit-readmeApi.test.mjs` |
| R17 | 錄製之間隔、輪詢之等待、名稱長度與第三方套件之錯誤(mk1842):腳本檔之 `delay` 只有「點擊後、下一次點擊前之等待」一個意義,`recScp` 照此寫入;等待只在尚有下一輪時;圖檔名稱以衍生之最長檔名計長度(`chkPicName`);`sharp`、OpenCV、截圖套件與讀檔之錯誤一律經 `callWithMsg` 改為固定訊息 | `test/unit-recScpChunks.test.mjs`,`test/unit-waitPicsTrace.test.mjs`,`test/unit-optRead.test.mjs`,`test/unit-nameGuard.test.mjs`,`test/unit-compareImage.test.mjs`,`test/unit-fileIo.test.mjs`,`test/unit-execBin.test.mjs` |
| 廢止 | 舊R02~R05(自寫下載/快取/校驗,並行保護,環境變數自行指定路徑)已隨自寫程式刪除 | — |

## 分冊索引

2026-12-26 起依類型分冊(只搬移,條號、節號、標題與內容不變).他處所引之「rulebook.md 之某條」依下表找到所在之檔;〈索引〉所寫之「本檔」指拆分前之 `rulebook.md`,所在之檔以本表為準.新增規則時編號續用、寫入所屬分冊,並更新本表.

| 檔 | 內容 | 條號或節 |
|---|---|---|
| `rulebook.md`(本檔) | 總說明、依條之〈索引〉、外部執行檔與入口接線、非 Windows 之拒絕 | 〈索引〉、R01～R04、R15 |
| `rulebook_input.md` | opt 與腳本數值、名稱與路徑及腳本內容、檔案讀寫與錄製解析 | R10、R13、R14 |
| `rulebook_exec.md` | 寫檔目標之檢測、外部程式之時限與失敗訊息、選項快照、影像比對與記憶體、設定檔;錄製之間隔、輪詢之等待、名稱長度、第三方套件之錯誤 | R16、R17 |
| `rulebook_test.md` | 事件同步、負載執行器、瀏覽器、預設全套不做之事、夾具與清理、改動範圍 → 測試檔、環境變數、前置、變異驗證 | R05～R09、R11、R12、〈改動範圍 → 測試檔對照〉、〈測試環境變數〉、〈需真實桌面之測試之前置〉、〈變異驗證〉 |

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

## R15 非 Windows 之拒絕(2026-12-23)

- **規則**:本套件之執行檔皆為 Windows 版;實際執行之入口於取得執行檔(下載)、刪除、寫檔之前檢查 `process.platform`,非 `win32` 即以固定訊息 `operating system is not windows` 拒絕(與 w-ffmpeg、w-html2docx 相同).`import` 不拋錯;`ensureBins`(預先取得執行檔)不受限,供於他機備妥離線鏡像;無效參數之訊息優先.
- **站點**(全集):`src/mousekey.mjs` 之 `moukeyAhk`、`src/recScp.mjs`;`src/screen.mjs` 只在 `win32` 才用本套件之截圖執行檔,其他平台走 screenshot-desktop,刻意不擋.以 `mousekey.init`、`screen.init` 注入替身者不經此檢查.
- **why**:於 Linux 安裝本套件而未用到該功能者不受影響;用到時若不檢查,會先下載 Windows 執行檔再以系統錯誤(`spawn EACCES`)失敗,看不出原因.
- **盤點**:`git grep -nE "ensureBins\(|ensureTools\(" -- src`,每個會接著執行該檔之呼叫端,其前須有平台檢查.
- **測試**:`test/unit-notWindows.test.mjs`(改寫 `process.platform`、離線且空快取;拿掉檢查即轉紅).
