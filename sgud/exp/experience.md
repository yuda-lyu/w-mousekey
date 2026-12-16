# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

## 2026-12-15 改用 wsemi 既有函數與低缺陷修正(mk1221;規則 R14)

- **以「有鑑別力之對拍」驗純替換**:`ensureBins` 一行化以 30 案離線矩陣對拍(非一般物件 9 類、注入鍵、存取器、不可列舉鍵等,逐案記訊息／`code`／`step`):24 案全同、6 案不同,**差異清單本身就是交付物**(注入鍵由使用端給了無效值原 `E_ARG` 現忽略等),README〈Breaking changes〉逐項列出;`waitPics` 之 `timeDelay` 以 35 值語料對拍(僅 `-0`／`'-0'` 之事件值由 `-0` 變 `0`)、`names × opt` 64 格矩陣對拍(8 格差異皆為已撤銷之 Proxy 或拋錯之存取器,原拋原生錯誤、現改固定訊息或視為未給,先 names 後 opt 之順序不變);`trim` 33.7 萬字串(全 BMP 單碼點、兩側／夾中、2 萬隨機)與 `isobj`／`isPlainObj` 於 JSON5 值域之對拍皆 0 差異.探測腳本放 `./tmp/`,結案前複製至任務資料夾;**要證明「順序不變」須把兩個錯誤同時餵入**(無效 `names` ＋ 不可讀之 `opt`),只測單一錯誤看不出先後.
- **把「讀整個物件」改為「讀一個鍵」時之連帶行為**:`getTrace(opt)` 改 `getTrace({ onTrace: rd.read('onTrace') })` 後,`getOptReader` 之 V4 使「類別實例 `opt` 之 `onTrace`」不再被採用(`runScp` 之 `opt` 無嚴格鍵,故靜默視為未給而非拋錯);`rd.read` 對已撤銷之 Proxy／存取器拋錯回未給.這是規格要求之後果,不是缺陷,但須寫入 README 與測試(`unit-optRead`),不得靠「測試仍綠」帶過.
- **原子寫入之 `createParent` 預設為 `true`**:wsemi `fsWriteBufferAtomic` 預設會建立缺少之上層資料夾,與原 `fs.writeFileSync`(上層須已存在)語意不同;直接替換會使呼叫端給錯路徑時靜默建出資料夾.本套件三處皆明給 `createParent: false`;代價是上層不存在與目標為資料夾時錯誤為字串(無 `code`),測試分開斷言(有 `code` 者只斷言系統層之唯讀目標).
- **假子行程餵 chunk 驗串流解析**:`recScp` 之子行程改以 `EventEmitter` 假物件取代 `cp.spawn`(`test/tools/recScpChunksChild.mjs` 於子行程內替換並 `process.emit('SIGINT')` 收尾),依計畫 `[{ text, wait }]` 逐 chunk 發送;切分位置以「窮舉單點與雙點切分」＋「逐字元」＋「固定種子隨機切分」三種驗等價(純函數層 `unit-recParser`),接線層(`unit-recScpChunks`)只驗代表性切法與 `delay` 之基準;不起 AutoHotkey.
- **假時鐘與 opencv 首次載入**:`waitPics` 之 `timeDelay` 表以 `mock.timers`(只 `setTimeout`)推進,須先以一次真實呼叫完成 opencv 之載入(沿用 `unit-waitPicsTrace` 既有作法與其註解「假時鐘期間不得首次載入」;未單獨驗證不暖機之後果).
- **警告去重表為行程內共用**:`opt.debug` 之警告同一 tag＋key 每個行程只出一次,測試中「debug 關時不警告」與「有效值不警告」之斷言須排在會警告之案**之前**,否則已被去重而失去鑑別力;警告之案本身只能斷言一次.
- **wsemi `oc.toRgb` 失敗時先 `console.log(err)`**:測試以暫時換掉 `console.log` 靜音(`finally` 還原);判定有效顏色只能 `try/catch` 包 `toRgb`(已入 feedback).
- **mutcheck 之範圍**:改動行含新增檔(`src/recParser.mjs` 全檔);`--test-files` 排除會實際截桌面之 `unit-screen`、`api-ensureBins`(190 次變異各跑一次會反覆截圖),`src/screen.mjs` 之變異改由 `unit-fileIo`(替身)擊殺.約 33 分鐘(190 項,序列).
- **mutcheck 首輪存活之形狀(14 項,12 項補案、2 項等價)**:①**後備字樣**(`err || 'read failed'`):只有拋出假值時才走後備,真實之 fs 錯誤永遠為物件,測試須以替身讓讀檔拋 `undefined`／`null`／`0`／`''`／字串;②**模板插值**(進度行之 `c.x`、`c.y`、`delay`):既有案只斷言副作用(寫出之檔),須另斷言 stdout 行;③**界線值**(尾段上限 256 對 257、`ignored > 0` 對 `> 1`):各補「恰在界線」與「剛超過」之案;④**呼叫引數／選項**(`fsIsFolder(fp, { followLink: true })`):須有跟進連結之夾具(目錄連結建不出時略過並印出原因);⑤**成對條件之 `&&`**(JSON5 錯誤之行與列皆為安全整數才附位置):補只有行、只有列、非整數之案;⑥**逾時列**(`getOptReader(…, undefined, …)` 使 opt 被忽略,`unit-optRead` 之 `before` 以 `numMax: 1` 呼叫 `waitPics` 卻走預設 60 輪而逾 60 秒):以 `--timeout-min 150` 重跑可轉被殺,但**以 `before` 之逾時擊殺,不是專屬斷言**.
- **等價判定須附可重跑之對拍**:`isColorStr` 之 `catch` 不回傳(`undefined` 對 `false`)與 `getOptReader` 之 tag 引數,以 `getOptReader` 原寫法／變異寫法逐項對拍(輸入含非字串、空字串、無法解析之顏色、繼承、類別實例、存取器拋錯、已撤銷之 Proxy;比對回傳值、console 輸出與 funLog 資訊),並附 2 項負對照(check 恆回 true;改以會警告之 `rd` 取值使 tag 不同)證對拍有鑑別力.
- **修前紅鏡像之殘留**:以修前之 `src/` 鏡像跑 `unit-fileIo` 時,舊程式之暫存截圖(`w-mousekey-shot-<pid>-<n>.png`,無 `finally`)會殘留於使用者暫存夾;跑完須只刪本次所產之檔(以行程號辨識).系統暫存夾內舊日期之同名殘留(本輪以前)為原缺陷之遺跡,不屬本輪,未刪.

## 2026-12-14 收嚴殘項:固定詞彙、按鍵名白名單、腳本先全檢再執行(mk1179;規則 R13)

- **「執行前檢測」與「執行中判斷」須是同一個函式、且只讀一次**:`runScp` 原本在執行迴圈內逐步判 `x`／`y`,第二步無效時第一步已點擊.改為 `getScript`／`getStep` 於 `runScp` 一開頭把全部腳本與步驟轉成快照(型別已定、值已轉),`runSps` 只執行快照,不再重新判斷;故「檢測值＝使用值」(dspec K4)與「先檢測再動作」(V17)同時成立.測試以 `x:'5', y:' -6 ', delay:'abc'` 這類「可轉值」之輸入驗證兩處不會判成不同結果.
- **事件語意隨之改變須入 README**:先檢測後,座標無效不再產生 `start`→`error`,而是整個 Promise 拒絕且 `onTrace` 一個事件都沒有;`error` 事件只剩點擊執行期之拋錯.舊案例釘住 `['start','error']` 者要改成 `[]`(Grep 測試目錄中對該事件序列之斷言,動工前列出,共 3 個測試檔).
- **白名單以「獨立預言機＋三個變異體」驗對拍工具**:新舊 `xdotoolToAhk` 以 7 萬筆語料對拍(含單字元全可見 ASCII、命名鍵與其大小寫與修飾鍵組合、6 萬筆種子固定之隨機組合、經下游 `normalizeKey` 之 4.5 萬筆輸出);預言機不看新版實作,只以舊版輸出推定「舊版成功、主鍵為多字元且被 `{name}` 包裝、而 name 不合白名單者,新版須拋固定訊息,其餘與舊版逐位相同」;對拍結果 `mismatch=0`.採信前先植三個變異體(去掉白名單、白名單多放 `-`、單字元分支也套白名單),分別得 34253、325、1616 筆不一致,證明工具對三種偏差都有鑑別力.
- **eslint `object-property-newline`**:在測試內以單行物件列「名稱→預期」之對照表會被擋(16 筆);改為 `[名稱, 預期]` 之陣列對再 `for…of`,既通過 lint 也便於斷言訊息帶上名稱.
- **回報訊息不回顯路徑/名稱之驗法**:測試夾具以唯一標記(`SECRETDIR99`、`SECRETFILE99.txt`)為資料夾與檔名,斷言 `err.message` 不含該標記;若只比對固定訊息則「釘住固定詞彙」與「不回顯」是同一件事,但前者在日後有人改回模板字串時給的失敗訊息較不直觀,故兩者並列.
- **盤點模板字串回顯之指令**:`git grep -n -E 'Error\([^)]*[$][{]' -- src`(須單引號,雙引號內之跳脫在 Git Bash 下會使 `git grep` 回空);預期命中只剩程式常數與索引之內插(`mousekey.mjs` 之動作名／`TIMES_MAX`、`runScp.mjs` 之 `script[${ii}]`)與一處註解.
- **`mutcheck` 執行期間 `src/` 會被其改寫**:執行中對 `src/runScp.mjs` 之變更為工具之變異,不是自己之編輯;期間不編輯 `src/` 與所選測試檔,結束後以 `cmp` 對 `<out>/orig/` 核對已還原再做後續之 README 對照與全套.

## 2026-12-14 名稱、`recScp(fp)`、`keySyntax`、腳本內容之檢測(mk1168;規則 R13)

- **陣列檢測先查 wsemi 之 `chkValues`**:`waitPics`／`ckPics` 之 `names` 首版自寫了約 40 行之 `getNames`(讀長度、逐元素 try/catch、`isarr1`),事後才發現 wsemi 1.9.113 已有 `chkValues(vs, 'S1', name, { nonEmpty: true })`(dspec〈資料陣列〉:容器 `Array.isArray`、長度可信核對、元素以自有屬性描述讀取而不呼叫存取器、空洞無效、遇第一個無效元素即停、回傳新陣列為快照),改後剩約 10 行(再逐一 `chkPath(…,{segment:true})`);陣列元素為路徑段者無對應 kind,故兩段式.查既有函數之入口:`ls node_modules/wsemi/src | grep -i -E "^(chk|is)"`,不只看 README.
- **`isearr` 之 `[null]` 陷阱**:`isearr([null])`、`isearr([''])` 為真(視為空),`[null,null]` 卻為假;以它判「無內容」會把 `[null]` 靜默略過、`[null,null]` 放行到後面才拋非預期錯誤.判資料陣列一律 `isarr1` 加元素種類檢測(dspec A1).
- **先紅後綠遇行程崩潰**:修前版對「執行檔不存在」之 `spawn` 因無 `'error'` 監聽,未處理之 `'error'` 事件使整個 mocha 行程以離開碼 7 崩潰,無逐案報告.分類記為「crash(即缺陷本身)」,再以排除該 3 案之 `--grep -i` 重跑取得其餘案逐案之紅綠.測 `recScp` 一律用假執行檔(`test/tools/stubRec.mjs`)或注入之 `spawn` 替身,不啟動真實 AutoHotkey.
- **`recScp` 既有資料夾為 `fp`**:入口拒絕後,原「錄完才寫檔失敗」之晚失敗案無法再由資料夾 `fp` 觸發;改以子行程模式 `mkdir-at-stop`(於收到停止前才建同名資料夾)保留晚失敗之覆蓋.
- **`mutcheck` 中途停止後之還原**:`TaskStop` 停掉後,被變異之檔可能留著一處變異(本輪 `src/ckPics.mjs` 留下 `i = 1`);以 `cmp` 對 `<out>/orig/` 逐檔核對、手動還原.**之後才執行 `mutcheck --restore <out>`**——它依 journal 把範圍內全部檔還原為「該次開跑時之原檔」,會**覆蓋停止期間對 `src/` 所做之編輯**(本輪即因此把剛改寫之 `src/getNames.mjs` 退回舊版,幸有內容在手可重寫).要改 `src/` 時,先 `--restore`(或確認已無變異)、再改,不在兩者之間改.
- **改某函數之失敗行為後,先 Grep 全部測試檔(含 `api-`)對該函數之行程內呼叫**:`recScp` 增 `'exit'` 監聽後,舊行為「提前結束即無聲掛住」變為 reject;`api-ensureBins` 之 `startRec` 不等待也不接住其 Promise,替身行程於 `afterEach` 被終止後成為未處理之 rejection.因 `@techstark/opencv-js`(由 `ckPic` 載入)之 `unhandledRejection` 處理器將其改拋,**整個 mocha 行程中止**(全套載入該檔後即結束,離開碼 7,只見 `abort(Error: …)`,無逐案失敗),且只在全套(已載入 opencv)才現形,單檔跑 `unit-recScpGuard` 與 `unit-optValues` 皆綠.修在測試夾具(`startRec` 接住),不改 `src/`.本輪首次全套才發現,應於動工前 Grep `recScp\(` 全測試目錄(Step 2 第 6 點②).
- **測試內之未處理 rejection 會使整個 mocha 行程中止**(載入 `ckPic` 即載入 `opencv.js`,其 `unhandledRejection` 處理器改拋):被測之 `recScp` 在正向對照案中被變異而 reject、案內尚未掛處理器時,mutcheck 只得「killed(crash-only)」(無具名失敗案).凡 `let p = recScp(...)` 先等別的事件(如 `waitSpawn`)再 `settle(p)` 者,須在建立後**即刻**掛處理器(`unit-recScpGuard` 之 `waitSpawn(n, p)` 同時接住並於 spawn 前落定時失敗),使缺陷現形為具名斷言失敗.判讀 mutcheck:摘要行 `crash-only N` 不為 0 時,逐一以 `--rerun --status killed --ids` 重跑並看 `last-run.log` 末端是否為 `abort(`／未處理之錯誤.
- **預設值之變異靠「未給」案擊殺**:`rd.strictPath('fdTmp', './_tmp', …)` 之預設改為 `undefined` 時,沿用 `fdTmp: tmpDir` 之輸入矩陣全不受影響;須以夾具為工作目錄(`process.chdir`)、未給 `fdTmp`,斷言產物落在 `./_tmp/`.`modeCompare` 之預設則為等價(唯一使用處 `=== 'color'`).

## 2026-12-11 座標、`fdTar`／`modeCompare` 改為無效即拒絕;測試清理之刪除帶重試(mk906;規則 R10、R12)

- **正向對照另立 `it`**:先紅後綠要求「正向對照於修前與修後皆綠」,與變更之斷言放同一個 `it` 時,修前整案紅,證不了正向對照本身於修前即綠;拆成獨立之 `it` 才能逐案列出修前紅／修後綠.
- **座標之送出內容以真實接縫驗**:`api-ensureBins` 之接線段把 `cp.execFile` 換為記錄替身而走真實之 `mousekey`→AutoHotkey 參數組裝(非 `moukey` 替身),可斷言數字字串轉值後之送出參數(`'1e1'`→`'10'`、`'-0'`→`'0'`)與無效座標 0 次啟動.
- **拒絕類鍵之修前危害要以實際工作目錄重現**:`fdTar` 無效時修前改用 `./pic`;以含 `./pic/target.png` 之夾具為工作目錄時,修前會靜默比對並點擊(替身),以不含 `./pic` 之工作目錄則只得「not a folder」之錯誤而看不出危害.
- **批次改檔腳本之插入點**:以「最後一行以 `import` 開頭者」決定插入 import 之位置,會插進測試檔內嵌之夾具模板字串(其內亦有 `import` 行);eslint 之 `no-undef` 才攔下.插入點取檔頭連續之 import 區塊之末行,改完逐檔看插入點.
- **`fs.rmSync` 之重試只在 `recursive: true` 時生效**:單檔刪除亦經 `rmTree`(遞迴)才帶重試;R06 之 wsemi 統一版不得各自修改,其缺重試由 wsemi 統一修.
- **列舉預設值之變異多為等價**:`modeCompare` 只用於 `=== 'color'`,預設由 `'gray'` 改為任何非 `'color'` 之值結果相同,變異存活屬等價(邏輯推演),不另補案.

## 2026-12-04 Windows 沙箱之掛載資料夾不能建 junction(mk896d;規則 R11)

- **現象**:主機全套全綠,發布前之沙箱全套兩案紅:`EPERM: operation not permitted, symlink 'C:\work\…\gone' -> 'C:\work\…\dangling'`.`sbx-run` 把套件快照掛成 `C:\work`,掛載夾內不能建目錄連結;沙箱自身之磁碟可建.
- **作法**:先實建一個探測連結(不以平台或路徑猜),不能建才換位置;`test/tools/dirLink.mjs`.
- **主機上重現沙箱情境**:以預載包 `fs.symlinkSync`,對含 `test/_tmp` 之路徑拋 `EPERM`(換位置那一路),對全部路徑拋(略過那一路);不必在測試碼留開關.
- **用到檔案系統特性(連結、鎖、權限、監看)之新測試,交付前以 `sbx-run … --cmd "npx mocha <該檔>"` 單檔跑一次**:主機綠不代表發布流程綠.

## 2026-12-04 位置類鍵與鍵入內容改為無效即拒絕(mk896c;規則 R10)

- **字串化即送出是危險寫法**:`` `${v}` `` 讓 `undefined`、`null`、物件都成為可鍵入之文字(`zsend.ahk` 直接 `SendText(參數)`).送出內容須先判種類.
- **座標之拒絕判準**:決定落點之鍵取預設會「點得成、但點錯」,比報錯更糟;原版對 `x`／`y`／`width`／`height` 之無效值本由 `sharp` 拋錯而不點擊,中途改取預設反而變成照點.改寫入口檢測時,要比較**原版對該無效值之結果**,不只看新舊兩版程式.
- **以替身量「修前行為」之陷阱**:把 `sc.screenSave` 換成替身後量到「`x:'10'` 造成座標字串串接」,但真實路徑會先在 `sharp.extract` 拋錯,走不到點擊.修前行為之敘述要在不經替身的那一段另行驗證.
- **`AutoHotkey` 腳本只讀不跑**:判斷參數如何被使用可讀 `bin/*.ahk`;需實跑才能確定之行為(如 `Click` 對空字串)會送出實體輸入,只能標為推定.

## 2026-12-04 實體輸入類參數改為無效即拒絕(mk896b;規則 R10)

- **「取預設」對實體輸入是危險方向**:`withClick` 預設 `true`,依「非布林取預設」時 `'false'`、`0` 照樣點擊;`numMax` 之 `'abc'`、`-1` 原為 0 輪,改取預設 60 反而新增點擊.決定是否／幾次送出實體輸入之鍵要拒絕,不是取預設.
- **`fsEnsureBins` 不拒非一般物件**:它以 `{...預設, ...opt}` 併入、不檢物件種類;字串、數字、陣列只是因缺 `pkgRoot` 而被拒(訊息指 `pkgRoot`),自帶 `pkgRoot` 之類別實例照常執行.薄包裝要自己拒.
- **指向資料夾之目錄連結**:`fsIsFolder` 回 `false`、`fsCreateFolder` 回 `invalid fd: must be a folder or not exist`,但寫入可行.把「忽略建夾結果」改成 `chkFsResult` 會改壞以 junction 當輸出夾之用法,須先以 `statSync`(跟進連結)判斷.
- **`init` 之測試要在子行程**:`mk.init`／`sc.init` 只增不減;子行程先把 `execFile`、`spawn` 換成拋錯,替身未被採用時也到不了真實 AutoHotkey.
- **等價變異**:`similarity > threshold` 之比較本即把字串轉數值,拿掉 `Number()` 不可觀察(以隨機對拍佐證).

## 2026-12-04 數值與布林 opt 之檢測與轉換(mk896,排程第 896 項;規則 R10)

- **範圍選用之陷阱**:整數之「個數」鍵若用 `iseint` 之 `use:'count'`,上限 4294967295 以上之合法值(如 `Number.MAX_SAFE_INTEGER` 當作「幾乎無限」)會靜默改成預設,與「合法輸入行為不變」牴觸(獨立複審指出);以舊行為接受之範圍為準,`numMax` 用 `{ min: 0 }`.
- **不啟動任何桌面程式地跑全套**:`launchGuard` 只擋安裝版瀏覽器、AutoHotkey 之輸入腳本與外連;`api-ensureBins` 另會實跑 `AutoHotkey64.exe`(ExitApp 腳本)與截圖 exe,`unit-screen` 亦實截桌面.需完全不啟動時,另以預載拒絕檔名為 `AutoHotkey*.exe`／`screenCapture*.exe` 之啟動,並以 `--grep "a script with only ExitApp" --invert` 排除該案、`WMOUSEKEY_TEST_NO_DESKTOP=1` 略過實截案(`unit-screen` 4 案因而 pending);桌面類另以 `fakeDesktop.mjs` 跑 4 個實機檔與 `unit-screen`.
- **修前紅之鏡像**:以 `git show HEAD:<src 檔>` 逐檔寫入 `tmp/` 下之鏡像根(連同現行 `test/`、`bin/`、`package.json`),相依沿父目錄解析;`recScp` 之子行程測試需 `bin/` 實檔作本機鏡像來源.
- **修前版會寫到套件根之輸入**:`fdTmp` 無效值在舊版落回 `./_tmp`;應被拒之路徑案一律以夾具內暫存夾為工作目錄,並讓截圖替身只寫入夾具內路徑.
- **污染 `Object.prototype` 會使 `opencv-js` 失敗**(`fields[fieldName].write is not a function`,其值物件以 `for-in` 走訪);驗「只讀自有屬性」時先替身化影像比對.
- **OpenCV 線寬上限 32767**:超過時 `rectangle`／`circle` 拋出非 `Error` 之數值(訊息形如 `the number … was thrown`).
- **合成畫面之鑑別力**:目標圖原樣貼在灰底時,灰階與彩色比對之相似度皆為 1.0,分不出 `useToGray`;改用不含目標圖之畫面.

## 2026-12-04 預設全套不跳出有頭瀏覽器、不啟動安裝版、不外連(mk859,排程第 859 項;規則 R09)

- **盤點結果**:改前預設全套有 5 個測試檔經 `launchBrowser()` 啟動**有頭安裝版 Chrome**(`unit-compare` 無條件);外連只有一處且平日看不出——測試起之 `npm pack` 在 npm 每週更新檢查到期時連 registry(`npm_config_cache` 指空夾即重現),加 `--no-update-notifier` 即消.
- **先寫攔截器才敢跑修前紅**:`test/tools/launchGuard.mjs`(`child_process` 與 `net`/`dns` 包裝＋headless shell 之本機記錄代理)先以假路徑 `Z:/nope/chrome.exe`、`.invalid` 網域與 TEST-NET 位址做正例,全被擋後才用它包住舊版全套;Playwright 之啟動走 `require('child_process').spawn`,包裝模組物件即攔得到(`syncBuiltinESMExports` 另涵蓋具名匯入).拋錯式攔截使有頭啟動變成 `browser launch failed`,不會開窗.
- **`unit-compare` 不需有頭**:改 headless shell 後相似度與點擊座標不變(target 1.0000、btn_b 0.8319、btn_c 0.2687、點擊 (80,80)).但它原把截圖、裁切圖寫到版控內之 `test/imgs/`(換渲染即改版控檔),改寫 `test/_tmp/compare/`;舊的三個追蹤中產物檔(`screenshot.png`、`cropped_b.png`、`cropped_c.png`)未刪,待裁示.
- **mocha**:`before` 內 `this.skip()` 會清掉其後之 before(`runner.js` 之 `hooks = []`),`after` 照跑——略過時 `after` 之清理須先判斷「有沒有做過準備」(`unit-ckPic` 實機段之 `after` 原會 `rm -rf test/_tmp`,即使什麼都沒做).
- **掃描型鎖定會抓到自己**:`unit-pwInstall` 新案用字面 `launchHeadlessBrowser(` 搜尋時,被 `unit-pwOnly` R07-4 算成呼叫點而紅;改用不含該字面之正則.
- **替身桌面同時是「啟用路徑」之接線證明**:`fakeDesktop.mjs` 原以 `next({ ...opts, headless: true })` 起**安裝版** Chrome 之無頭(master 守則亦禁),改 `channel: undefined` 走 headless shell 並於替身就位後自設開關;4 檔實機案 12 passing＋替身段 3 passing,啟動 4 次 headless shell.另設開關而不用替身桌面、以攔截器包住跑 `unit-mousekey`,見到 `spawn` 安裝版 `chrome.exe`(無 `--headless`)被擋,即開關確實打開有頭路徑.
- **變異在鏡像根做**:`tmp/` 下之鏡像(src、test、toolg、package.json…)解析仍用本套件 `node_modules`,13 項變異全程套攔截器,變異出的啟動也不會成真.

## 2026-11-25 受管瀏覽器改於 before 集中取得、失敗不靜默略過(tmk632,排程第 632 項;規則 R08)

- **舊寫法之真相**:R07-6 之取得在 `it` 內(不是 `before`),受 describe 層與 `npm test` 之 `--timeout 180000` 約束;取得失敗即 `this.skip()`,乾淨環境(離線或下載被擋)之 R07-6 靜默不跑(實測:下載主機不通+空夾,舊版 `1 passing, 1 pending`、離開碼 0).
- **自然環境不重現修前紅**:本機網路快(空夾取得 headless shell＋ffmpeg＋winldd 約 13 秒),舊寫法照綠.以**限速鏡像**重現:把 `PLAYWRIGHT_DOWNLOAD_HOST` 與 `PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST` 皆指向本機鏡像(鏡像把請求轉到 Playwright CDN 並以固定頻寬回送;只限頻寬、不吃 CPU;一次性工具,不入版控),500 KB/s 下舊 R07-6 於 180 秒 `Timeout of 180000ms exceeded`(當時 zip 僅下載 80.7 MB/129.8 MB);須給 mocha `--exit`,否則逾時後懸置之安裝使行程不退出(`--exit` 結束時安裝連線一併關閉).修後同條件 297.3 秒取得完成、2 passing;鏡像紀錄 zip 129,830,431 B(288.9 秒)、ffmpeg、winldd 各恰 1 筆 `complete`.
- **沙箱實況**:Windows 沙箱(`sbx-run`)只唯讀掛載 Node、Chrome、Git 並掛載工作快照與輸出夾,**未掛 `%LOCALAPPDATA%\ms-playwright`**;沙箱有對外網路,故每次沙箱全套之 R07-6 皆於 `before` 真下載一次(實測 22.1~25.5 秒,`[pw-browser]` 行「安裝程序 1 次, 下載動作 3 次」),不是離線略過;沙箱無對外網路時 `before` 會紅(不略過),須明設 `W_BIN_OFFLINE=1`(`sbx-run --cmd` 可加環境變數前綴)才略過.沙箱全套 121 passing 約 4 分半.
- **`PLAYWRIGHT_BROWSERS_PATH` 於 w-playwright 載入時固定**(執行期改動不生效):驗收與 PI-8/PI-8b/PI-9 一律以獨立子行程(`test/tools/pwInstallChild.mjs`)給環境;子行程須不繼承 `W_BIN_OFFLINE`、`PLAYWRIGHT_*` 與代理.模擬未安裝只指向 `./tmp/` 空夾,不碰 `%LOCALAPPDATA%\ms-playwright`.
- **模擬取得失敗**:下載主機指向本機未監聽之埠(`http://127.0.0.1:1`):Playwright 重試數次(輸出中 `ECONNREFUSED` 重複),約 1.5 秒內失敗,不連外網;chromium 家族另認 `PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST`(優先),ffmpeg、winldd 只認 `PLAYWRIGHT_DOWNLOAD_HOST`,兩個都要設.
- **離線旗標須於載入時讀**:`setBinEnv`(桌面測試之 `before`)會於測試行程內設 `W_BIN_OFFLINE=1` 並於 `after` 還原;若呼叫時才讀,同行程之取得失敗可能被它靜默略過.mocha 先載入全部測試檔再執行,故模組頂層讀取時尚未被任何測試改動.
- **mocha 語意**:`before` 內 `this.skip()` 使該 `describe` 之測試全為 pending(父層之 R07-5 不受影響,故 R07-6 獨立為子 `describe`);`this.timeout()` 須在 `await` 之前設;hook 之 `Timeout of N ms` 不分擔取得.
- **鑑別力教訓**(複審指出):①真路徑案(不用替身)只驗「失敗了」不夠,須驗真實安裝輸出進入訊息(`ECONNREFUSED`),否則預設接線丟掉 `timeout/onTrace/funLog` 仍全綠——另以 `wpw.ensureChromium` 之替身驗預設接線之引數(PI-1b);②去色碼之斷言須讓色碼落在輸出末段內,否則被長度上限擠出而成空斷言;③結構檢查之去註解須保留網址(`https://`),且不應只認 `wpw.ensureChromium(`(別名、解構、方括號取用皆須命中);④`OFFLINE_AT_LOAD` 之變異(任何非空值皆離線)靠 `W_BIN_OFFLINE=0/false` 之真路徑案擊殺.
- **公開庫衛生**:測試檔頭之跑法註解不得寫主控工具之本機路徑(複審抓到一處,已改為 `npx mocha …`);`sgud/feedback` 之依據欄亦同.
- **發布包配置**:`npm pack` 之發布包無 `.gitignore`、無 `.git`,且 `bin/` 之執行檔依 R01 不入包——`unit-binManifest`(git、`.gitignore`)與 `unit-npmPack`(`.gitignore`)必敗,桌面測試之 `setBinEnv` 需 `bin/` 實檔作鏡像來源;故發布包配置之驗證另把 `bin/` 實檔複製進解開之目錄、排除該二檔(該二檔於一般配置全套驗).Git Bash 下 `robocopy` 須 `MSYS_NO_PATHCONV=1` 並用反斜線路徑.

## 2026-11-18 離線缺檔訊息改結構欄位(eb1)

- wsemi 1.9.64 起 `E_OFFLINE_MISSING` 訊息不帶值(V20),原斷言訊息含 sha256、大小、快取與鏡像路徑之案改驗 `err.missing[0]`(`name`、`sha256`、`size`、`cachePath`、`mirrorPath`、`url`、`bundle`),訊息只斷言含檔名且不含 sha256 與路徑;`mirrorPath` 於未設鏡像時為 `null`,故鏡像位置另以設了鏡像之案驗.本套件 `src/` 無錯誤包裝(錯誤物件原樣向上傳),無須改碼.

## 2026-11-13 瀏覽器改經 w-playwright(pm-mk,排程第 442 項)

- **為何**:Chromium 系瀏覽器(真 Chrome 153 起)每啟動一個新根行程即以錯誤密碼替目前使用者呼叫一次 `LogonUser`,10 分鐘內 10 次鎖帳號;`w-playwright` 於每次啟動合併出恰一串 `--disable-features`(含 `AutofillAiWalletPrivatePasses`).規則見規則帳本 R07.
- **安全紀律**:修前之真瀏覽器測試不得跑(舊 helper 直接 `chromium.launch` 無守門);修前紅只用**不啟動瀏覽器**之測試(`unit-pwOnly` 只掃檔案文字,拷貝到 `git archive HEAD` 解出之舊樹實跑即 4 failing);接線測試之變異一律只改 helper 之**副本**(`tmp/pm-mk/mut/`)且變異後之行為只經替身或 headless shell,不會落到真 Chrome(例:變異「繞過 w-playwright」讓 R07-5 之替身落空、`seen.length` 為 0 而紅,不會真啟動)——若變異會讓 `launchBrowser` 真去啟動真 Chrome(如改匯入 `playwright-core` 直接 `launch`),**不得跑**.
- **`setBrowserTypeForTest` 之 `next(o)` 對已合併之選項再合併**:結果之 `--disable-features` 集合與第一次相同,只是項目排序改為「守門在前、其餘依字母序」(`getChromiumLaunchOptions(getChromiumLaunchOptions(x))` 之 `args` 不逐字相等、`ignoreDefaultArgs` 相等);斷言以集合比對,不要比對字串.`fakeDesktop.mjs` 之 `next({ ...opts, headless: true })` 因此安全(命令列仍恰一串).
- **盤點正則不能被測試自身命中**:R-PW-ONLY 之 `rg` 盤點指令會命中測試檔內「正例字串」(如以字串寫 `from` 加引號再接 playwright);`unit-pwOnly` 之防空集合案以變數組字(`'play' + 'wright'`)產生正反例,原始碼不含可命中之字面,並排除自身檔.
- **同檔共用**:`unit-compare` 原自行 `chromium.launch`,改經 `launchBrowser()`(唯一啟動點);R07-4 以掃描鎖定「呼叫 `launchBrowser` 之測試檔=5、各至多 1 次」,新增會啟動瀏覽器之測試時須同步該全集.
- **替身桌面實跑**:`NODE_OPTIONS=--import=file:///…/test/tools/fakeDesktop.mjs`(路徑之中文須百分比編碼),4 個桌面測試檔 12 passing(約 5 秒),啟動 4 次無頭真 Chrome(經 w-playwright 之登入守門),`badpw` 前後 0→0.fakeDesktop 與 helper 取同一個 `w-playwright` 模組(皆解析自本套件 `node_modules`);FD_TREE 副本若在別處且自帶 `node_modules`,替身作用不到副本(兩份模組),須放本套件根之下.

## 2026-11-02 npm包檢查測試依新規格改寫(pk-mousekey)

- **舊規定(「開發用檔/sgud/docs/test/toolg不得入包」、整包大小上限)已作廢**:規格改為 dspec〈自有套件之npm發布範圍〉原則1(npm包=git版控內容,皆隨包)與原則2〈套件測試之npm包檢查〉①「不得入包」只列外部執行檔/壓縮檔、`bin/`除清單外之檔、`CLAUDE*.md`、`tmp/`、`test/_tmp/`、`.env`;②大小只計執行期`src/`+`dist/`+`bin/`.日後新增打包斷言先對照此規格,**不得斷言`sgud/`,`docs/`,`test/`,`toolg/`,`script.txt`,開發設定檔「不在」**.
- **`.npmignore`首段須與`.gitignore`逐行一致(含順序)**:原先`/bin-cache/`只在第二段,首段少一行;`unit-npmPack`新增「首段抄錄」案以去註解/空行後之列比對.`.gitignore`改動時兩檔同步.
- **夾具案(把`.npmignore`套在自建夾具)的期望清單要改成「保留」多於「排除」**:排除只剩外部執行檔類與`.gitignore`所列;期望值用 `kept` 清單 `deepStrictEqual`,日後`.npmignore`誤加`sgud`/`test/tools`等會立刻紅.
- **口徑對照案**:變異「`docs/`放2MB檔」大小案仍綠,證明大小只計`src/+dist/+bin/`;變異作法為暫放假檔/暫改`.npmignore`後跑mocha(`--reporter json --reporter-option output=<檔>`收失敗案名),`finally`還原並以sha256回驗.

## 2026-10-30 負載執行器改用wsemi統一版(a-mousekey,第184項)

- **來源與環境變數**:`test/tools/loadTrial.mjs`、`loadPreload.mjs` 自 `node_modules/wsemi/test/tools/`(wsemi 1.9.33 隨包發布 `test/tools/`)以 `cp` **同時**複製,`cmp`/sha256 驗位元組全等,不改一個字.環境變數 `MKEY_LT_*` → `WSEMI_LT_PROBE/LAG/DIAG`(取代下列 10-29 節「改 `MKEY_LT_LAG/PROBE`」之作法);原本本套件自加的「報告寫出後逾 30 秒未退出」即統一版的 `--hang-sec`(預設 30,別名 `--exit-grace`),失敗鍵改為 `(mocha did not exit)`;`--guard` 為統一版內建,離開碼 3 照舊(下列 10-30 節的 `fgcheck` 作法不變).新增 `--run-max`(預設 900 秒,舊版無上限;逾 15 分之單次須給 `--run-max 0`)與 `--diag`.
- **本套件測試與 `src/` 原無任何依 `MKEY_LT_*` 或失敗鍵字串解析之處**(盤點見規則帳本 R06 之 git grep),故無須改既有測試;新增 `unit-loadTrial` 以真實 loadTrial 起真實 mocha 子行程(夾具 `test/_tmp/loadTrial/`)驗上述契約,8 案約 4 秒,不需桌面.
- **測負載執行器的陷阱**:①`summary.runs[].lag.procs` 只計 `count>0` 的 probe;夾具(結束於 0.3 秒內)實測 `procs` 為 0(原因推測為事件迴圈延遲取樣數為 0,未另行驗證),預載模組是否載入要看 `probeK/probe-<pid>.json` 檔存在(結束時一定寫);②測完不退出的夾具用 `setInterval(()=>{},1000)`(未 unref)即可,mocha 11 預設不強制結束;`--exit-grace 2` 約 2.7 秒內判定;③測試內再起 loadTrial 時,子行程環境須清掉 `NODE_OPTIONS` 與 `WSEMI_LT_*`,否則外層若亦在負載試驗下,內層會疊加兩個預載與外層的 lag.
- **變異驗證作法**(不動 repo 檔):在 `tmp/a-mousekey/mut/<id>/` 放 `test/unit-loadTrial.test.mjs`、`test/tools/{binEnv,loadTrial,loadPreload}.mjs` 副本與**真實複製**(非 junction)之假 `node_modules/wsemi/test/tools/` 兩檔,對副本套一處變異,`findMocha` 沿父目錄解析到本套件 `node_modules/mocha`.8 項(含無變異對照)結果:失敗鍵退回舊名、前綴退回 `MKEY_LT_`、去掉 `--exit-grace` 別名、guard 離開碼 3→1、`runMax` 預設 900→0、壓力行程不終止,皆使對應案轉紅;只改位元組(加註解)僅 R06-1 轉紅.

## 2026-10-30 真實桌面負載試驗/變異/全套(tm-mousekey2)

- **條件更正(主控 10-30 查證)**:「使用者未操作」須為**測試開始前 200 秒起至結束,使用者不得操作遠端桌面(Windows 前景鎖 `HKCU\Control Panel\Desktop\ForegroundLockTimeout`=200000 ms:最後一次使用者輸入後 200 秒內,背景啟動之有頭 Chrome 無法取得前景、被當時之前景視窗遮住;超過則可,最大化之 VS Code 亦無妨)**.10-29 21:04 之 9/12 落空與 10-30 07:26 之 1/10 落空,皆為使用者正在操作 VS Code 之時;不必縮小 VS Code.已寫入規則帳本〈需真實桌面之測試之前置〉.診斷時看 `waitTargetOnScreen` 之最後相似度:≈0.5~0.7 且 `assertDesktopVisible` 通過 → 遮蔽/未繪製;全黑 → 工作階段不繪製.
- **舊快照盲目鍵入之防護**:`loadTrial.mjs --guard <腳本>` 每輪前跑前景確認(`fgcheck`:開有頭 Chrome → `waitPageReady` → `waitTargetOnScreen` 見到目標圖**之後**才實體點擊並確認 mousedown 與 `#result`,見到之前不送任何輸入;最多 3 次嘗試因滿載時第一次可能逾 15 s 看門狗;失敗離開碼 2,`loadTrial` 轉離開碼 3 並停止其後各輪);變異批次(`mutate.mjs`)每次舊測試前亦跑.本輪共 37 次前景確認(含起始 2 次、舊版煙霧與三組各輪、變異 9 次、對照組 10 次)全過.
- **時序變異「送達延後」在真實桌面須限制送出時機**:變異 `mkT` 讓 `mousekey` 先返回、1.5 s 後才啟動 AHK;若遲到之輸入落在案例或瀏覽器結束之後會打到別的視窗.用 mocha root hooks(`--require x.cjs` 匯出 `mochaHooks.beforeEach/afterEach` 設/清 `globalThis.__mkLateOk`),變異程式碼只在旗標為真時送出,案例外丟棄.舊測試 9/12 轉紅、新測試 0/12.
- **舊版 8 壓力行程失敗要分開歸因**:①`after` hook 之 `browser.close()` 逾 30 s(mousekey、runScp 檔 `this.timeout(30000)`),與同步方式無關;②連鎖:hook 逾時後遲到之 `restoreBin()` 把 `process.env.W_BIN_*` 改回前一檔之舊值並刪 `_tmp/<tag>`,下一檔 `ensureBins` 找不到截圖 exe(`fsEnsureBins offline … _tmp/mousekey/cache`;機制為推論);③真正的固定延時失敗:僅在「舊版+只加 hook 逾時修補」之對照 10 次中見 1 次(整個 `unit-mousekey` 7 案+`runScp` 落空,該檔 `mouseClick` 案桌面截圖相似度 0.5289 見不到目標圖),原因是固定 500 ms 後頁面尚未繪於桌面還是前景被他物短暫遮蔽,**日誌無法區分**.新測試對前者以 15 s 看門狗等待,對後者明確失敗而不盲鍵.要量「固定延時是否不穩」不能只看舊版總失敗次數,須加 hook 逾時修補之對照組,否則會把 hook 看門狗之改善誤算成事件同步之功.
- 阻塞負載 `--lag L:P` 須 **P > L**:P ≤ L 時計時器恆已逾期,事件迴圈近乎連續阻塞(本輪誤用 `1500:500`,一輪 290 s、1 案 mocha 30 s 逾時,屬退化負載,已棄用).執行僅 1.5~2 秒之測試(onTrace 兩檔),規格之 `1500:3000` 實際不落入(量測最大延遲僅 68~73 ms,首次阻塞要等 3 s),須另加較密之週期(`300:500`、`700:1000`、8 壓力行程+`300:500`,實測最大延遲 316~725 ms)才有負載意義.
- **排鎖**:本輪 06:55 起獨占鎖即時取得(無人排隊);合併為單次 `--lock-exclusive` 內以 bash 腳本依序跑(前景確認→新煙霧→舊煙霧→舊三組→新三組→onTrace 三組→變異→`quiet-run npm test`〔不帶鎖旗標,已持鎖〕),約 28 分鐘跑完.單次內若需再補跑,另排一次短的獨占請求.
- 真實桌面實測量:無負載煙霧新 11.7 s/舊 21.0 s;單案耗時:移除固定延時後 `sendChar`、`mouseScroll`、`sendCombo` 約縮短 83~85%,案耗時加總縮短 58~65%(各負載組);`ckPic(withClick=false)` 案本身未改,其耗時隨阻塞落點變動,不是同步方式造成.

## 2026-10-29 計時器相關測試改事件同步(tm-mousekey)

- **遠端桌面條件變更(主控實測,取代下節「縮小即全黑」之限制)**:使用者端已設登錄 `RemoteDesktop_SuppressWhenMinimized=2`,視窗縮小時桌面仍繪製,4 個桌面測試檔縮小狀態下 12 passing.新條件:工作階段未鎖定、未中斷連線,使用者未在操作該畫面;縮小可.此登錄屬使用者端各機設定,換機須另設;`assertDesktopVisible()` 失敗時先查鎖定/中斷/登錄,不要反覆重試.
- **10-29 21:04 舊版快照煙霧測試仍 9 案落空,但桌面非全黑**(`assertDesktopVisible` 通過):`mouseClick` 案桌面截圖比對相似度 0.52、`ckPic` 原圖比對 0.70(目標圖應 ≈1.0).另取一張桌面截圖(唯讀,看完即刪)見桌面正常繪製、前景為最大化之 VS Code(主控 session),測試 Chrome 不在其中——假設:有頭 Chrome 因前景鎖被最大化視窗遮在後面,輸入因而落到別處.診斷順序:先看 `waitTargetOnScreen` 之錯誤訊息(最後相似度)與桌面截圖內容,再查登錄/鎖定;**需真實桌面之測試開始前 200 秒起至結束,勿操作遠端桌面**(前景鎖;VS Code 開著無妨).
- 替身桌面(`tmp/tm-mousekey/fakedesk/preload.mjs`,不入 repo):無頭 Chrome 之 `screenX/screenY=(10,10)`、`outer=inner=800×400`、`document.hasFocus()=true`;以 `sc.init({screenshot})`(把頁面截圖貼在 1000×600 灰底之 (10,10))與 `mk.init({moukey})`(Playwright 滑鼠鍵盤,座標減視窗偏移)取代 OS 層,舊/新測試檔不改一行即可實跑(`NODE_OPTIONS=--import=<preload>`,檔名須含 mocha 才啟用).用於驗證輔助函式邏輯、變異(輸入層注入缺陷)與「非缺陷之時序變異」(`FD_LATE_MS` 使輸入延後送達);Playwright 輸入是同步的,故純負載下舊測試亦不失敗,舊測試之脆弱處只在延後送達時現形.
- 桌面測試之固定等待分兩種,各有可觀察之替代:①動作後等結果(輸入框值、`#result`/`#wheelInfo` 文字、ctrl+a 之選取範圍)——`page.waitForFunction` 等條件,`polling` 用固定週期(50ms,取樣頻率)而非 rAF(視窗被遮擋時 rAF 暫停);②載入 settle——等 `load`、`visibilityState==='visible'`、圖片 `complete&&naturalWidth>0`、兩個 rAF,再**輪詢桌面截圖直到辨識到目標圖**(須在 reload 之後做,否則舊畫面仍見到目標會誤判就緒).
- 實體點擊(AHK)確保 OS 焦點在瀏覽器:改以頁面內事件紀錄器(`addInitScript` 注入 `window.__mkEv`,捕獲階段記 mousedown/click/dblclick/contextmenu/wheel/keydown/input)確認 mousedown 已送達,再等 `document.hasFocus()`;`dblclick` 先經兩次 click 使 `#result` 暫為 CLICKED,故須等**最終**文字 DBLCLICKED,不可等「非空」.
- 輸入框值之等待只用「等於 expected」(正向),不用「input 事件數」或「是否仍為 expected 之前綴」:全選取代時既有值 `hello` 非 `xx` 之前綴,前綴法會在尚未輸入時就誤判;事件數法假設每字元恰一個 input 事件.送錯/漏字元時於看門狗上限(15s)報出當下值.
- mocha 同一行程內 `mk.init({moukey})`/`sc.init({screenshot})` 設定後無法還原(`_initialized` 只增不減),會污染後續真實 AHK 測試;單元測試改以 property 替換(`mk.mouseClick`、`sc.screenSave`)並於 `after` 還原,`ckPic`/`waitPics`/`runScp` 皆以 `mk.`/`sc.` 屬性呼叫故有效.影像比對(opencv)走真實實作,以 sharp 合成「灰底+目標圖」與「灰底+另一圖」兩張假螢幕.
- 假時鐘(`node:test` 之 `mock.timers`,`apis:['setTimeout']`)用於 `timeDelay`/腳本 `delay`:`wait` 事件於 `trace()` 同步呼叫後才排入 `delay` 計時器,測試等到事件後須 `setImmediate` 讓出一次再 `tick`;opencv 須在假時鐘前已載入(先跑過一次辨識);防懸置看門狗用模組載入時保存之真實 `setTimeout`.`wsemi delay` 呼叫全域 `setTimeout`,`pmSeries` 無計時器.
- (2026-10-30 已被統一版取代:不再自改,環境變數為 `WSEMI_LT_*`,見最上節)負載試驗器 `test/tools/loadTrial.mjs` 複製自 wsemi 並加「json 報告寫出後逾 30 秒仍未退出即殺行程樹並計失敗」;環境變數改 `MKEY_LT_LAG/PROBE`(避免與 wsemi 同名而互相干擾).`--cwd` 指向 `git archive` 解出之舊版快照,mocha 取自本套件 `node_modules`,快照在 `./tmp` 下故 `node_modules` 沿父目錄解析,**不需 junction**.
- 排鎖實況(10-29):共用鎖 `--lock` 等 6 分~23 分;獨占 `--lock-exclusive` 自 21:36 排隊至 23:40 才取得(2 小時 4 分),因兩槽被他套件之長時間 `npm test`(w-web-perm 自 21:08 持槽 2 小時 22 分)占住且佇列前有共用請求;4 小時預算大半耗在排鎖.**教訓**:需獨占之工作(負載試驗、全套)盡早排隊,並把所有需獨占者合併為單次取鎖(單一 bash 腳本內依序執行),取消重複之獨占請求(自己排隊之請求可自行終止,殘留號碼牌由後續等鎖者順手清除);排鎖期間只做不需測試之工作.
- 替身桌面下舊測試於 8 壓力行程之純 CPU 負載:單次 `mousekey` 之 `after all` hook(`browser.close()`)逾 30s 逾時(`this.timeout(30000)` 適用 hook),為負載下關瀏覽器過慢,與同步方式無關(新測試之 `after` 與逾時相同,同樣有此風險);若真實桌面重現,應調高 hook 逾時或在 `after` 內以事件(`browser.on('disconnected')`)等關閉,而非只加大 timeout.
- 排鎖:`--lock-exclusive` 須等所有槽空出,他套件持有之長時間 `--lock`(如開發伺服器 `runsrv.mjs`)會使獨占請求排在佇列首位而卡住其後所有人,實測 10-29 排隊逾 10 分鐘;排隊期間只做不需測試之工作(寫碼、文件、`node --check`、eslint).

## 2026-10-29 縮小遠端桌面視窗即桌面全黑、輸入落空(主控實驗;已被上節之登錄設定改變條件)

- 使用者縮小遠端桌面視窗後,主控執行 4 個需真實桌面之測試檔:3 passing、9 failing——輸入、單字元、點擊、雙擊、右鍵、滾輪、全選取代、腳本點圖、辨識並點擊皆得空字串;測試前後之桌面截圖皆為 1920×1080 全黑(PNG 約 10 KB).Chrome、AutoHotkey 皆正常啟動、不報錯.
- 與 10-26、10-27 兩次全套之 9 failing 完全相同(同 9 案同訊息);10-27 13:07 全綠者當時視窗顯示.故先前「疑時序」之推論不成立,根因為工作階段不繪製.
- 對照:使用者還原遠端視窗後全套 72 passing、0 failing(當時另有 4 個負載試驗行程並行);使用者另指出當時遠端視窗於雙螢幕只**部分顯示**、焦點在本機另一瀏覽器——故條件是「未縮小、未鎖定(工作階段仍繪製、可互動)」,不需最上層或焦點.
- 處置:`assertDesktopVisible()` 前置檢查(以明確訊息失敗);規則帳本〈需真實桌面之測試之前置〉.不在 Playwright 頁面內之操作(桌面截圖、SendInput)都受影響;只靠 Chrome 自身繪製者(如「辨識目標圖(withClick=false)」「等待並找到目標圖」)不受影響.

## 2026-10-29 外部執行檔改依制式規格、共用wsemi `fsEnsureBins`(bin-mousekey)

- 規格與範本:主控跨套件規格 dspec〈外部執行檔之存放下載校驗與離線〉;範本取自`wsemi-run04-修正報告.md`§8與已完成之w-html2docx(`test/api-ensureBins.test.mjs`).本套件為A類:原有自寫釘選清單與下載,**整套刪除**(`src/binEnsure.mjs`,`src/binManifest.mjs`,`src/getAhk.mjs`,`src/getScreenCapture.mjs`及其測試),不留相容層(原則14).
- 同一功能需多個檔(exe+腳本)而各檔落在不同內容定址夾(`<快取>/<sha256>/<name>`):AutoHotkey腳本改以**絕對路徑**傳入即可,無`#Include`之相對依賴;快取路徑含中文實測可行.
- 攔截子行程啟動的方法:wsemi `execProcess`以`cp.execFile(...)`於呼叫時查找(`import cp from 'child_process'`之預設匯出物件),直接替換`cp.execFile`即可;`recScp`與wsemi `fsEnsureBins`以**具名匯入**`spawn`,替換`cp.spawn`後須呼叫`module.syncBuiltinESMExports()`,還原後再呼叫一次.替身讓被啟動者改為`node test/tools/stubExe.mjs`,不動桌面.`recScp`永不結束(`await new Promise(()=>{})`),測試不等待,啟動後須移除它登記之`SIGINT`處理(比對呼叫前後`process.listeners('SIGINT')`).
- 副本內要唯讀使用git(`git ls-files`,`git cat-file blob <commit>:<path>`):副本根放一個內容為`gitdir: <repo>/.git`之`.git`檔即可(HEAD副本、變異副本皆如此);其中**不得執行寫入類git指令**.
- Windows下GNU tar把`C:`當遠端主機:`git archive -o x.tar`後解壓改用相對路徑呼叫`tar -xf <相對> -C <相對>`.
- 其他套件之測試同機並行,常用埠(如8941)可能處於TIME_WAIT/占用:本套件測試埠用8944,開測前`netstat -ano`看一眼.
- `unit-ckPic`,`unit-waitPics`之`after`會`fs.rmSync(test/_tmp)`整夾:本機鏡像之`setBinEnv`的`restore()`對不存在之夾須容忍(`rmSync force`,`rmdirSync`包try).
- `quiet-run --lock`等鎖曾達約2分40秒:多段驗證(新測試,修前紅,變異)寫成一支腳本於同一次鎖內依序跑.
- 變異驗證之等價變異:`.npmignore`的`/test/_tmp/`在pack層無效果(`/test/`已整夾排除),只能以「規則存在」之斷言抓;`*.exe`兜底與`/bin/*`重疊,誘餌要用`.dll`,`.zip`,`.bin`等非兜底副檔名才能讓缺`/bin/*`確定性變紅.
- 打包驗證(UMD):用`w-package-tools/src/rollupFiles.mjs`以`toolg/gDistRollup.mjs`之設定(只改fdSrc/fdTar)建到`tmp/.../pkg/dist`,並把`bin/manifest.json`複製到`tmp/.../pkg/bin/`當假套件根,`require`後呼叫`ensureBins`,路徑落在`pkg/bin-cache/`即證明`import.meta.url`被換成`pathToFileURL(__filename)`後套件根判定可用(`url`,`stream`,`stream/promises`須列external/globals).
- `bin/manifest.json`之`commit`須含`bin/`實檔且已推GitHub:本輪由主控先提交(`949e2af…`),agent只用`genBinManifest --commit`產生清單並以`git cat-file blob`比對提交內位元組.
- 既有`test/tools/helper.mjs:checkScreen`會把截圖失敗一律當無桌面略過(既有缺陷,範圍外):新增之截圖exe取得步驟放在其`try`外,鏡像或清單有誤時直接拋錯,不被吞掉.

## 2026-10-26 執行檔改為首次使用時下載(mousekey-run01)(自寫下載已於2026-10-29刪除;下列與`binEnsure`並行保護,測試猴補丁,外審缺陷類別有關者僅供參考,git blob雜湊,`.npmignore`錨定,npm 12 pack格式,AHK行為,eslint規則仍有效)

- **雜湊要用GitHub raw實際回傳之位元組(=git blob,LF)**.本機`core.autocrlf=true`,工作區`.ahk`是CRLF(`zclick.ahk`工作區210位元組,blob與GitHub為203),直接`sha256sum _autoHotkey/zclick.ahk`會得到錯的雜湊.取值用`git cat-file blob HEAD:<路徑> | sha256sum`,並用HTTP實取互相對照.測試比對工作區檔案時`.ahk`先以`\r\n`→`\n`正規化.
- **`.npmignore`的樣式要以`/`錨定套件根**:`g*.mjs`會把`src/getAhk.mjs`,`src/getSettings.mjs`也排掉.副檔名樣式(`*.exe`等)故意不錨定,作為日後任何位置新增此類檔的兜底;因此單測「漏排資料夾」要另斷言資料夾前綴,否則被副檔名樣式遮住(`license.txt`,`說明.txt`,`.ico`等非禁止副檔名之檔才會暴露)。
- **npm 12的`npm pack --json`輸出是物件`{"w-mousekey":{files:[...]}}`**,不是陣列;用`Object.values(j)[0]`.測試中用單一字串指令加`shell:true`呼叫`npm`,傳參數陣列加`shell:true`會有DEP0190警告.
- **AutoHotkey v2的`/ErrorStdOut`把錯誤寫到stderr,語法錯誤結束碼為2**,正常`ExitApp`為0.AutoHotkey是GUI子系統exe,但以`spawnSync`接管道可正常取得stderr.
- **完整走過AHK路徑又無副作用**:`mousekey.sendString('')`→`zsend.ahk`→`SendText('')`.其他動作(click,drag,scroll,sendCombo)都會動到使用者桌面,實證時不要用.
- **測試並行保護的作法**:同行程用`import('../src/binEnsure.mjs?inst=1')`的查詢字串取得獨立模組實例(各有各的單飛表,同pid),只能靠暫存檔名帶亂數區分;跨行程用子行程+`fs.renameSync`猴補丁卡在「暫存檔已寫入並驗證、尚未更名」,以`signalDir/go`檔放行,可決定性重現「一個行程下載到錯誤內容並刪暫存檔,另一個行程已驗證完待更名」之交錯.兩者都是直接改`fs`預設匯出物件的屬性(模組內以`fs.xxx`呼叫,故有效),測完必須還原.
- **更名容錯會遮住「暫存檔名固定」的變異**(多個行程用同名暫存檔,後更名者ENOENT但目的檔已正確→視為成功),所以另設「錯誤內容+正確內容交錯」案例,才讓固定暫存名必然失敗.日後若動這段,三個變異(固定暫存名,拿掉單飛,拿掉更名容錯)都要重跑.
- **rollup打包**:新增使用Node內建模組(`crypto`)時須同步補`toolg/gDistRollup.mjs`的`globals`與`external`,否則警告「No name was provided for external module」.驗證打包:用`w-package-tools/src/rollupFiles.mjs`把`fdTar`指到`./tmp/...`重建(它會先清空`fdTar`,切勿指向`dist/`),再`require`載入檢查匯出鍵。
- **eslint規則**:`operator-linebreak`要求`+`在行尾;匯出清單`export { a, b }`最後一項不可有逗號(物件字面值則要求有).
- **外審(sol,Codex)抓到而自測沒抓到的幾類**(日後同類程式先自查):①`AbortSignal.timeout`逾時的`DOMException.message`是唯讀getter,就地`err.message = ...`會另拋TypeError而遺失網址——包裝外來錯誤一律`new Error(msg, { cause })`;②並行呼叫共用同一個rejected promise,逐呼叫就地附加訊息會重複;③「檢查→刪除」之間檔案可能被別的行程換掉:刪前再取檔案身分(大小,mtime,ino)比對,測試用`fs.statSync`猴補丁在第2次取身分時以「寫swap檔+utimes+rename」發布好檔來重現;④先檢查通過的群組成員,在補下載的await期間可能被改,補完後要重新驗證整個群組;⑤`existsSync`不等於一般檔案,override與dev來源都要`statSync().isFile()`;⑥`finally`裡吞掉`rmSync`錯誤會讓訊息謊稱「已丟棄」;⑦測試用「所有檔案的總呼叫數 >= 2」斷言重試次數辨識力不足,要逐網址精確計數;⑧未錨定的`.npmignore`樣式(`g*.mjs`)與過窄的樣式(`/g.*`)各有誤傷與漏排,用夾具測樣式本身。
- 截圖測試不可把「任何失敗」都當作無桌面而略過,會掩蓋exe真壞;改為明確環境變數`WMOUSEKEY_TEST_NO_DESKTOP=1`才略過。
- 現有需可見Chrome與真實滑鼠的測試(`unit-mousekey`等)不能在有人使用本機時跑;驗證AHK路徑用上條無副作用做法。
