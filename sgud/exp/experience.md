# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.
2026-12-28 抽出:2026-11-25 以前各節移至 `experience_20261228.md`(外部執行檔之取得、瀏覽器改經 w-playwright、真實桌面與負載試驗、計時器相關測試、npm 包檢查;需要時以日期或關鍵字 Grep 該檔).

## 2026-12-30 使用端先掛之回呼、指不到目標之連結、終止時之例外與時鐘回撥(fb1927;規則 R16、R17-1)

- **外審所寫之錯誤碼先實跑再寫進文件**:外審推測 `recScp` 之 `fp` 為指不到目標之連結時,得 `must be writable` 或 `ENOENT` 之拒絕;實測改前並未拒絕.Windows 之 `fs.accessSync` 對目錄連結只看連結本身,檢查通過,錄製照常進行,結束後寫檔才以 `ENOENT` 失敗.改前改後對照表依實測寫,不依外審之推測寫.
- **「檢查時存在」要問的是目標,不是連結**:`fs.lstatSync` 說明路徑本身是什麼,`fs.accessSync`、`fs.existsSync` 對連結之解讀依平台與連結種類而異;判斷連結是否指得到目標,以 `lstat` 之 `isSymbolicLink()` 加 `existsSync` 併用,並以真的目錄連結驗.檔案之符號連結於無權限之機器建不起來(`EPERM`),該案須略過並寫明原因,不可當成已驗.
- **相依升版會改變固定訊息**:路徑檢測由 wsemi 供給,1.9.132 起上層資料夾名稱有自己之訊息,本套件既有之一案因此轉紅.先以未改之 `src` 跑一次同一案,即可分辨是相依之改變還是本輪之改動;屬前者時跟隨相依之訊息,並同步 README 與規則.
- **替身模組物件以真正之模組為原型**:驗 `onRuntimeInitialized` 之三種情形(正常、拋錯、沒有掛)時,替身只覆寫這一個屬性,其餘取自真正之 opencv 模組,初始化完成後之比對照常可用;從零寫一個假模組者,只驗得到回呼本身,驗不到「其後之比對真的能用」.
- **終止外部程式之呼叫也會同步拋錯**:`child.kill()` 於行程已不可操作時可拋錯;於 `SIGINT` 之處理函數內拋出者會使整個錄製中斷而不收尾.同檔其他終止處已包 `try/catch`,新增或改寫時以同檔之既有寫法為準逐處比對.

## 2026-12-29 錄製之間隔、輪詢之等待、名稱長度與第三方套件之錯誤(mk1842;規則 R17)

- **一方寫、另一方讀之欄位,以接起來之結果驗**:`recScp` 與 `runScp` 各自之測試皆綠,而兩者對 `delay` 之意義差一步(一為點擊前、一為點擊後),重播時間隔整體錯位.原測試只比對檔內之數字,把錯的意義一併釘住.現以替身時鐘走完「錄製 → 重播」並比對兩邊點擊之時刻差.
- **換掉 CommonJS 套件之替身,改 `require.cache` 對 `import` 無效**:測試子行程以此替換 `screenshot-desktop`,`src` 之 `import` 仍取得真的套件而要起外部程式;當時由預載之守門(只准起 `node`、`taskkill`)於啟動前攔下,未截圖.改以 `node:module` 之 `registerHooks` 於解析階段換成替身,並於子行程內擋下全部外部行程,替身失效時得到紅案而不是真的截圖.
- **會走到真實預設值之新測試,第一次執行即掛守門**:上一則能於啟動前攔下,是因守門在第一次跑時就掛著,不是等變異檢查才掛.
- **只取代一種啟動函數之替身,變異後會起真的程式**:`unit-execBin`、`unit-fileIo` 只換 `child_process.execFile`;機械變異把啟動方式之選項拿掉後,被測物改走另一種啟動函數,4 次要起真正之 AutoHotkey(引數為要打出之文字),由外掛之守門攔下.兩檔改為併用 `test/tools/denyBins.mjs`(規則 R09-7),不靠外掛亦不會啟動.
- **等「已啟動」之迴圈要有「已結束」之出口**:`unit-execBin` 之時限案原只等到替身被呼叫,未啟動即拒絕者要等到單案逾時(60 秒)才轉紅;加上「已拒絕」之出口後立即轉紅.
- **顏色分量之測試用三者相異且皆非 0 之顏色**:原只用純紅、純綠、純藍,綠或藍之分量漏傳(成為 0)時結果相同;機械變異存活後才補.
- **純色之夾具驗不出比對之差異**:對拍初版之目標圖為純色,灰階之標準化相關係數處處滿分,「找不到」之案其實找到了.改用棋盤圖樣後才有「未命中」.
- **時限類之邊界以「可走到之入口」測**:`count`、`amount` 已限 1000 次,走不到時限之上限;能走到者只有 `sendString` 之長字串.實際上 Windows 之命令列長度會先使啟動失敗,時限上限屬防護.
- **外審寫「由各函數回報不支援」者先看各函數**:其他平台之拒絕只在 `mousekey` 與 `recScp`,`screen` 與 `compare` 於其他平台可用,文件要寫的是「於 Windows」,不是「不支援」.

## 2026-12-28 寫檔目標、外部程式、選項快照與影像比對(mk1764;規則 R16)

- **外審列為[推測]者先實跑再定性**:「灰階等非三通道圖被當成 RGB」兩份外審皆列為高,實測 17 種圖型(灰階、灰階加透明、調色盤、16 位元、CMYK 等)於現用之 `sharp` 皆已解為三通道 8 位元,與明寫轉換逐位相同,現象不成立;「並行初始化後先呼叫者永不結束」則以冷啟動之子行程重現(5 次只完成 1 次).前者只加明寫轉換與長度核對,不寫成已修之缺陷.
- **修前紅要看失敗原因,不只看紅**:影像案初版以緩衝區輸入,修前之程式只收路徑,因此全部轉紅,看似重現了缺陷.改以檔案輸入後,圖型各案於修前即為綠,只剩真正之缺陷為紅.測試之輸入形式須是修前也支援者,否則紅案證明不了什麼.
- **以模組物件作為 Promise 之值會懸置**:`@techstark/opencv-js` 之模組物件自帶 `then`,`resolve(cv)` 或於 `async` 函數 `return cv` 會被再次展開;共用同一個 Promise 時須包一層(`{ cv }`).
- **選項快照之測試須在執行中途改動 `opt`**:`waitPics` 於 `onTrace` 之 `wait` 事件內、`ckPics` 於截圖替身內改值、刪鍵、補上原本沒有之鍵,再逐項斷言第二輪(第二張)之區域、門檻、落點、資料夾;只在呼叫後立即改動者,驗不到「每輪重讀」.三種改動各要一案:只驗改值者,看不出「呼叫時沒有、其後才補上之鍵」是否被採用.
- **60 秒以上之時限不必真的等**:以假時鐘推進到「上限減 1 毫秒」與「上限」兩點,各驗未結束與已結束(行程亦已結束);各動作之上限值另以記錄用之 `setTimeout` 取得.`ensureBins` 自己也設計時器(約 10 分鐘),只記啟動外部程式之後所設者.
- **變異測試會走到真的執行檔**:把啟動參數或判斷式改壞後,測試可能越過替身而啟動 AutoHotkey 或截圖程式.本輪以 `NODE_OPTIONS=--import=<守門>` 使測試行程及其子行程只准起 `node`、`taskkill`,其餘拋錯並記錄;守門先以正例驗過會擋,再驗基準為全綠.第一次因守門一併擋下無頭瀏覽器,基準有 1 個紅案,即停下排除該檔後重跑.
- **變異檢查開跑前先讀 `--dry` 之清單補案**:會起 `node` 子行程之測試檔用不了單一行程模式,走到這些檔之變異每項要跑整套(約 27 秒),整機忙時另須等待.本輪跑到 58 項(存活 10)時,對照清單已看得出其餘缺口之類型(邊長恰為界限、只有一邊不合、訊息之寬高、`createParent: false`、警告之標籤、等待上限).停下補案後,把相關測試檔排在前面並加 `--bail` 重跑,比跑完再補省時.
- **逐項改回要逐個機制改**:OpenCV 並行初始化之修正含兩個機制(各呼叫共用同一次等待、改掛回呼時串接先前者).只拿掉共用等待時,串接仍使並行者全部完成,冷啟動案照樣全綠.兩個機制各須有自己觀察得到之斷言;該案因此另驗「`onRuntimeInitialized` 只被改掛一次」.
- **自訂變異(`--custom`)也要給 `--test-files`**:各項雖已指定自己之測試檔,工具之基準仍以整套 `npm test` 執行,會走到 `unit-screen` 與 `api-ensureBins`;以各項所用測試檔之聯集指定即可.
- **守門放行清單依測試檔而定**:時限案須以 `taskkill` 結束替身行程,`unit-compare` 須起自帶之無頭瀏覽器;一併擋下者會得到與程式無關之紅案.先看守門印出之紀錄,再判斷是不是程式之問題.
- **`mouseDrag` 不拋錯不代表有拖曳**:原案只驗不拋錯.改以頁面收到之 `mousedown`、`mousemove`、`mouseup` 之次序與座標斷言,並於替身桌面植入「移動不到終點」「起訖對調」「不送出」三種缺陷確認皆轉紅.腳本各列另以記錄替身驗(不需桌面).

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
