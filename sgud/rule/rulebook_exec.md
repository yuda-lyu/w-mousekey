# 規則帳本:寫檔目標、外部程式、選項快照與影像比對

本檔為 `rulebook.md` 之分冊,總說明與〈分冊索引〉見該檔.

## R16 寫檔目標、外部程式、選項快照與影像比對(2026-12-28,mk1764)

**規格(唯一真理源)**:主控跨套件規格 dspec〈輸入參數之檢測機制〉(V17 檢測先於副作用、K4 檢測之值即使用之值、V11 每鍵讀一次且先於 `debug`／`funLog`、K9／V19 訊息固定詞彙)、〈診斷輸出與遮罩〉(D2 外部程式之輸出不原樣帶出).本節只摘要,與 R10、R13、R14 並用.

**規則**:

1. **寫檔目標之檢測只有一處:`src/getFpOut.mjs`**(不對外匯出),一律先於截圖、讀圖、取得執行檔與錄製.給 `fp`,回絕對路徑(其後工作目錄改變亦寫入呼叫時所指之處),無效即拋錯.判定:非空字串且不含 NUL;不以分隔字元、`.`、`..` 結尾;每一段(含上層)不逾 255 字元;不為既有資料夾;讀不到狀態(無權限、被占用等)者不當成不存在,以該次之錯誤碼拒絕(`invalid fp: must be accessible`;狀態經 wsemi `fsGetEntryKind`).**只於 Windows**:每一段尾端非點或空白、不恰為保留裝置名、不含 `<>:"|?*` 與控制字元,既有檔須可寫(其他平台上述名稱為有效之檔名,唯讀之檔可以改名取代,故不拒絕;`screen`、`compare` 於其他平台仍可使用,`recScp` 則於本檢測之後以 R15 之固定訊息拒絕).
   - `createParent: true`(`recScp`;以 `fsWriteJson` 寫入,會自建上層且經連結寫入):往上第一個既有項目須為資料夾;`fp` 為連結者須指得到目標.
   - 預設(`screen`、`compare`;以 `fsWriteBufferAtomic` 寫入):上層須已存在且為資料夾,`fp` 不為連結.
   - `msg`:給了者一律以之為訊息(`screen`、`compare` 沿用存圖失敗之固定訊息);對應於系統錯誤者附 `code`(`EISDIR`、`ENOTDIR`、`ENOENT`、`EPERM` 等).
   - 指不到目標之連結於兩種寫檔方式皆為 `invalid fp: must be a file path`(`EISDIR`);`invalid fp: must be writable` 只用於既有之檔案不可寫者(fb1927).Windows 之 `fs.accessSync` 對目錄連結只看連結本身,指不到目標者照樣通過,故須另以 `fs.existsSync`(跟進連結)判定.
   - 上層資料夾之名稱含 `<>:"|?*` 或控制字元者,訊息取自 wsemi `chkPath`(`winName`;1.9.132 起為 `must not contain a parent folder name with …`),本套件不另改寫;檔名本身含此等字元者仍為 `must be a file path`.
   - 不用 wsemi `fsChkFileTarget`:它拒絕部分實際可寫入之名稱(如 `nul.txt`).
   - 通過檢測後仍可能寫入失敗(磁碟滿、其後被占用),由寫檔者照 R14 規則 2 回報.
2. **先在記憶體完成,最後才寫入一次**:`screenAndDrawCircle` 以 `sc.screen` 取得截圖之緩衝區,畫完才寫 `fp`;截圖、繪製失敗者既有檔不變.
3. **比對之內容為本次截圖之緩衝區**:`ckPic` 把 `screenSave` 回傳之緩衝區交 `calcSimilarityAndDraw`,不從 `{fdTmp}/{name}.all.png` 讀回(同名之並行呼叫會取代該檔).`{name}.all.png`、`{name}.det.png` 照舊寫出,只供查看,同名者後寫者為準.
4. **選項於入口取一次快照:`src/getCkPicOpt.mjs`**(不對外匯出;同檔之 `CKPIC_KEYS` 為全部鍵名).`ckPic`、`ckPics`、`waitPics` 皆於入口以 `getOptReader(…, { keys })` 讀齊後交它檢測與轉值;`ckPics`、`waitPics` 其後各張、各輪只用該份快照,不再把呼叫端之 `opt` 轉交 `ckPic`.`fdTar`、`fdTmp` 於此解析為絕對路徑(值再經本函數不變),輪詢期間工作目錄改變者不換資料夾.新增 `ckPic` 之選項時兩處(`CKPIC_KEYS` 與回傳物件)同時加.`compare` 之三個函數同理:選項與輸入圖之路徑皆於第一個 `await` 之前取得(路徑經 `toSrc` 解析為絕對路徑;空字串與非字串原樣交 `readImage` 拒絕,不得轉換,否則成為工作目錄),各以自己之函數名建 `getOptReader` 並給 `keys`(業務鍵先讀,`debug`、`funLog` 最後讀,每鍵一次).
5. **`ckPic` 之檢查次序**:名稱 → 選項 → `fdTar` → 目標圖 → 建立 `fdTmp` → 截圖.目標圖不存在者不留下空資料夾.
6. **OpenCV 之初始化共用同一次等待**:`getCv()` 記住同一個 Promise;`initCv()` 掛 `onRuntimeInitialized` 時保留使用端已掛上者;使用端者拋錯時,本套件之等待照常完成(`finally`),該錯誤原樣向外拋出,不吞掉(fb1927).回傳 `{ cv }` 而不直接以模組物件為 Promise 之值:該物件自帶 `then`,會被再次展開而永不結束.
7. **讀圖一律轉為 8 位元三通道 RGB**(`toColourspace('srgb')`、`removeAlpha()`、`raw({ depth: 'uchar' })`),並核對資料長度為寬 × 高 × 3,不合即拋 `compare: failed to decode the image as 8-bit RGB`.
8. **`cv.Mat` 一律以 `useMats` 之 `add` 登記**,不論成敗於 `finally` 釋放;新增 `new cv.Mat` 而未經 `add` 者為缺陷.
9. **會自行結束之外部程式只經 `src/execBin.mjs` 執行**(AutoHotkey 之各動作、Windows 截圖程式):時限為 60 秒加每單位內容(字元、點擊、捲動格)100 毫秒,以計時器之上限 2147483647 毫秒為限(逾者 `execProcess` 視為未給而不限時),逾時結束該行程;失敗為 `Error` 且訊息為固定詞彙,只附離開碼或系統錯誤碼,不含外部程式之輸出(內有腳本之絕對路徑).逾時之 `code` 為 `TIMEOUT`.
10. **`recScp` 之結束**:收到 Ctrl+C 並終止錄製行程後,等 `'close'`(輸出已讀完)才寫檔,至多 2 秒,逾時照已收到者寫出;終止時拋錯者亦同(fb1927);其間再按 Ctrl+C 不重複處理.錄製行程之錯誤輸出只以固定詞彙提示一次,但須持續讀取.
11. **鍵名錯誤之 `code` 固定為 `E_ARG`**:`keySyntax.mjs` 之錯誤皆經 `genErr`,訊息不變.
12. **`getSettings` 只把「不存在」當成沒有設定**:`ENOENT` 回 `{}`;讀不到、不是合法 JSON5、內容不是一般物件者拋固定訊息.JSON5 之解析只有一處:`src/parseJson5.mjs`(`runScp` 共用),失敗只附行列號.
13. **公開函數皆列於 README 之 API 表**:該表由 JSDoc 產生,新增匯出者須補 JSDoc,並於標記列 `files=` 加檔名後重產.

**刻意之界限**:

- `ckPic` 不另於截圖前檢測 `det.png`:與 `all.png` 同資料夾、檔名等長,`screenSave` 之檢測已涵蓋上層、名稱與長度.
- 非 Windows 之截圖(`screenshot-desktop`)不加時限:該套件不提供其子行程,逾時亦無法結束它.
- `recScp` 之錄製行程不加時限:本即執行到使用者按 Ctrl+C 為止.
- `compare.isColorStr`、`recScp` 之 `child.kill()`(失敗時與 Ctrl+C 時兩處)吞掉錯誤:兩者之失敗即為「否」「已結束」,無可回報.

**站點全集**(盤點指令,可重跑;皆不含待開發之 `src/action.mjs`):

- 寫檔:`git grep -n --untracked -E "fsWriteJson\(|fsWriteBufferAtomic\(|writeFileSync\(|toFile\(" -- src ':!src/action.mjs'` → 4 處(`compare.writeImage`、`recScp`、`screen` 2);`git grep -n --untracked "getFpOut(" -- src` → 5 處(`compare` 2、`recScp`、`screen` 2),每個公開之寫檔函數各一.
- 選項快照:`git grep -n --untracked "getCkPicOpt(" -- src` → 3 處(`ckPic`、`ckPics`、`waitPics`).
- 影像:`git grep -n --untracked -E "new cv\.Mat\b" -- src` → 5 處,皆為 `add(new cv.Mat(…))`.
- 外部程式:`git grep -n --untracked -E "execBin\(|execProcess\(|[^a-zA-Z]spawn\(|screenshot\(" -- src ':!src/action.mjs'` → 5 處(`execBin` 內之 `execProcess`、`mousekey` 與 `screen` 之 `execBin`、`recScp` 之 `spawn`、`screen` 之 `screenshot`).
- 解析:`git grep -n --untracked -E "JSON5\.parse\(|parseJson5\(" -- src ':!src/action.mjs'` → 3 處(`parseJson5.mjs` 內 1、`getSettings`、`runScp`).

**測試**:`unit-getFpOut`(檢測本身)、`unit-fileIo`〈存圖之路徑檢測先於截圖〉(四個存圖函數)、`unit-recScpGuard`(`recScp`)、`unit-ckPicSnapshot`(同名並行、快照、目標圖不存在)、`unit-compareImage`(冷啟動並行、色彩模式、尺寸界限、記憶體釋放、選項於呼叫當下取值;子行程 `test/tools/cvColdChild.mjs`;使用端先掛之 `onRuntimeInitialized` 正常、拋錯、沒有掛三種以替身驗,子行程 `test/tools/cvHookChild.mjs`)、`unit-execBin`(時限、失敗訊息、動作之次序與座標;`test/tools/ahkReplay.mjs` 依腳本各列記錄動作,不執行 AutoHotkey)、`unit-recScpChunks`(Ctrl+C 後之輸出、等待上限、終止時拋錯、錯誤輸出)、`unit-getSettings`、`unit-keySyntax`(`E_ARG`)、`unit-readmeApi`(API 表)、`unit-optRead`(讀取順序)、`unit-optValues`(入口即拒).`unit-mousekey` 之 `mouseDrag` 案以頁面事件斷言次序與座標,平時略過(R09),以替身桌面(`test/tools/fakeDesktop.mjs`)驗證.

## R17 錄製之間隔、輪詢之等待、名稱長度與第三方套件之錯誤(2026-12-29,mk1842)

**規格(唯一真理源)**:主控跨套件規格 dspec〈輸入參數之檢測機制〉(V17 檢測先於副作用、K9／V19 訊息固定詞彙)、〈診斷輸出與遮罩〉(D2)、〈計時器相關函數之觀察回調與測試〉(事件對應實際發生之事).本節只摘要.

**規則**:

1. **腳本檔之 `delay` 只有一個意義:該次點擊之後、下一次點擊之前之等待**(`runScp` 於點擊後才等待).`recScp` 照此寫入:收到點擊時補入前一步之 `delay`(不小於 0:系統時鐘往回調整者記為 `0`,fb1927),新的一步先記 `0`,故最後一步為 `0`;開始錄製到第一次點擊之時間不寫入.改 `recScp` 之時間處理者,以「錄製之檔交 `runScp` 重播,各次點擊之間隔同錄製時」驗,不只比對檔內之數字.點擊當下還不知道其後之間隔,主控台之提示只寫與前一次之間隔(`Nms after the previous click`).
2. **等待只在尚有下一輪時**:`waitPics` 最後一輪失敗即已知結果,直接 `giveUp` 並回傳 `false`,不發 `wait`、不等待.
3. **名稱之長度以衍生之最長檔名計:`src/chkPicName.mjs`**(不對外匯出):`{name}.all.png` 不逾 `getFpOut` 之 `NAME_MAX`(255),即 `name` 至多 247 字元;訊息 `invalid <名>: file name too long`.`ckPic` 與 `getNames` 共用,先於建立 `fdTmp`.新增衍生檔名者,於此改以最長者計.
4. **第三方套件與讀檔之錯誤一律經 `src/callWithMsg.mjs`**(不對外匯出):`sharp`、OpenCV、`screenshot-desktop`、`fs.readFileSync` 之原生錯誤可能帶出所給之值或路徑,且隨版本而異,OpenCV 並有以數字拋出者;改拋固定訊息之 `Error`,系統錯誤碼留於 `code`.訊息全集:`compare: failed to read the image file`、`compare: failed to decode the image as 8-bit RGB`、`compare: failed to match the images`、`compare: failed to draw on the image`、`compare: failed to write the image file`、`screen: failed to read the screenshot file`、`screen: failed to take the screenshot`、`screen: failed to crop the screenshot`.

**刻意之界限**:

- 使用端以 `screen.init`、`mousekey.init` 注入之函數拋錯者原樣向外拋出:為使用端自己之錯誤.
- `runScp` 每次重複完成後皆等待(`repeatWait`),`ckPics` 每張圖辨識後皆停頓 1500 毫秒:兩者為 JSDoc 明載之行為,不適用規則 2.
- 縮放後之目標圖過小、大於畫面圖之兩個訊息附影像尺寸:為本套件自己之訊息,只含數字.

**站點全集**(盤點指令,可重跑):

- `git grep -n --untracked "callWithMsg(" -- src` → 10 處(`compare` 7、`screen` 3).
- `git grep -n --untracked -E "readFileSync\(|sharp\(|screenshot\(|cv\.(resize|cvtColor|matchTemplate|minMaxLoc|rectangle|circle)\(" -- src ':!src/action.mjs'` → 除註解外每處皆在 `callWithMsg` 之內.
- `git grep -n --untracked "chkPicName(" -- src` → 2 處(`ckPic`、`getNames`).
- 計時:`git grep -n --untracked -E "delay\(|setTimeout\(|timeout:" -- src ':!src/action.mjs'` → 等待 4 處(`waitPics`、`ckPics`、`runScp` 2)、時限 1 處(`execBin`)、上限 1 處(`recScp` 等輸出收完).

**測試**:`unit-recScpChunks`(`delay` 之值、提示列、錄製後以 `runScp` 重播)、`unit-waitPicsTrace` 與 `unit-optRead`(事件序列、最後一輪不經任何計時)、`unit-nameGuard`(247／248 字元)、`unit-compareImage`(固定訊息、相對路徑、讀取順序、警告前綴)、`unit-fileIo`(裁切與截圖來源;`test/tools/screenStubChild.mjs` 於子行程內換掉截圖套件並擋下一切外部行程)、`unit-execBin`(時限上限).
