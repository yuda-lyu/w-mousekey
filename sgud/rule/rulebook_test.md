# 規則帳本:測試

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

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
7. 以替身取代 `child_process.execFile` 而執行真實之 `src/mousekey.mjs`、`src/screen.mjs` 者,於 `before` 併用 `test/tools/denyBins.mjs` 之 `denyBins()`(`after` 還原):啟動方式若改為 `spawn` 或 `exec`,該替身即失效而啟動真正之 AutoHotkey 或截圖程式;`denyBins` 使此二者拋錯而該案轉紅(2026-12-29,機械變異時實際走到,由外掛之守門攔下).站點:`git grep -n "cp.execFile = " -- "test/*.test.mjs"` 之 `unit-execBin`、`unit-fileIo` 已套;`api-ensureBins` 同時取代 `spawn` 與 `execFile`,不需.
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

## 改動範圍 → 測試檔對照(規範:依輪次只跑受影響者)

| 改動 | 測試檔 |
| --- | --- |
| `src/ensureBins.mjs`,`bin/manifest.json`,`bin/*`,`toolg/genBinManifest.mjs` | `api-ensureBins`,`unit-binManifest`,`unit-npmPack` |
| `.npmignore`,`.gitignore`,`.gitattributes`,`package.json`,新增/搬移套件根檔案 | `unit-binManifest`,`unit-npmPack` |
| `src/ckPic.mjs`,`src/waitPics.mjs`,`src/runScp.mjs`,`src/compare.mjs`,`src/recScp.mjs` 之 opt／數值處理 | `unit-optValues`(R10,不需桌面,`--lock`);`src/keySyntax.mjs` 另跑 `unit-keySyntax` |
| `src/getNames.mjs`,`src/ckPic.mjs`／`src/ckPics.mjs`／`src/waitPics.mjs` 之名稱檢測,`src/recScp.mjs` 之入口檢測與錄製行程錯誤處理,`src/runScp.mjs` 之腳本元素檢測(R13),`src/ckPic.mjs` 之不存在訊息與 `src/keySyntax.mjs` 之主鍵白名單(R13 規則 4、9) | `unit-nameGuard`,`unit-recScpGuard`,`unit-runScpTrace`,`unit-optValues`,`unit-keySyntax`,`unit-waitPicsTrace`,`unit-inputGuard`;`recScp` 另跑 `api-ensureBins`(接線案不得留下未處理之 rejection;R13 相依之測試) |
| `src/mousekey.mjs`,`src/screen.mjs` 之 `init`／`count`／`amount`／座標／送出內容,`src/ensureBins.mjs`,`src/ckPic.mjs` 之建夾 | `unit-inputGuard`(R10,不需桌面,`--lock`)＋`api-ensureBins` |
| `src/screen.mjs`(暫存圖、存圖),`src/compare.mjs`(讀寫圖、`drawBorderColor`),`src/runScp.mjs`(讀檔、解析、`onTrace`),`src/waitPics.mjs`(`timeDelay`、`onTrace`),`src/recScp.mjs`／`src/recParser.mjs`,`src/mousekey.mjs` 之 `button`(R14) | `unit-fileIo`,`unit-recParser`,`unit-recScpChunks`,`unit-optRead`,`unit-optValues`,`unit-inputGuard`,`unit-recScpGuard`,`unit-runScpTrace`,`unit-waitPicsTrace`(皆不需桌面,`--lock`);`screen.mjs` 另跑 `api-ensureBins`(接線) |
| `src/getFpOut.mjs`,`src/screen.mjs`／`src/compare.mjs`／`src/recScp.mjs` 之 `fp`(R16 規則 1、2) | `unit-getFpOut`,`unit-fileIo`,`unit-recScpGuard`,`unit-notWindows`(皆不需桌面,`--lock`) |
| `src/getCkPicOpt.mjs`,`src/ckPic.mjs`／`src/ckPics.mjs`／`src/waitPics.mjs` 之選項與檢查次序(R16 規則 3～5) | `unit-ckPicSnapshot`,`unit-optValues`,`unit-optRead`,`unit-nameGuard`,`unit-inputGuard`,`unit-waitPicsTrace`,`unit-ckPic`(替身段) |
| `src/compare.mjs` 之讀圖、初始化、影像記憶體(R16 規則 6～8),`sharp`、`@techstark/opencv-js` 升版 | `unit-compareImage`,`unit-compare`,`unit-optValues`,`unit-fileIo` |
| `src/execBin.mjs`,`src/mousekey.mjs` 之動作、`src/keySyntax.mjs` 之錯誤(R16 規則 9、11) | `unit-execBin`,`unit-keySyntax`,`unit-inputGuard`,`api-ensureBins`;`mouseDrag` 等另以替身桌面跑 `unit-mousekey` |
| `src/recScp.mjs` 之 `delay` 與提示、`src/waitPics.mjs` 之等待(R17 規則 1、2) | `unit-recScpChunks`,`unit-recScpGuard`,`unit-runScpTrace`,`unit-waitPicsTrace`,`unit-optRead` |
| `src/chkPicName.mjs`(R17 規則 3) | `unit-nameGuard`,`unit-ckPicSnapshot`,`unit-optValues` |
| `src/callWithMsg.mjs`,`src/screen.mjs` 之截圖來源與裁切(R17 規則 4) | `unit-fileIo`,`unit-compareImage`,`unit-notWindows` |
| `src/recScp.mjs` 之結束流程(R16 規則 10) | `unit-recScpChunks`,`unit-recScpGuard`,`unit-optValues` |
| `src/getSettings.mjs`,`src/parseJson5.mjs`(R16 規則 12) | `unit-getSettings`,`unit-fileIo`,`unit-runScpTrace` |
| 新增或移除匯出、JSDoc 首句、README 之 API 表(R16 規則 13) | `unit-readmeApi` |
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
