# 規則帳本:寫檔目標、外部程式、選項快照與影像比對

本檔為 `rulebook.md` 之分冊,總說明與〈分冊索引〉見該檔.

## R16 寫檔目標、外部程式、選項快照與影像比對(2026-12-28,mk1764)

**規格(唯一真理源)**:主控跨套件規格 dspec〈輸入參數之檢測機制〉(V17 檢測先於副作用、K4 檢測之值即使用之值、V11 每鍵讀一次且先於 `debug`／`funLog`、K9／V19 訊息固定詞彙)、〈診斷輸出與遮罩〉(D2 外部程式之輸出不原樣帶出).本節只摘要,與 R10、R13、R14 並用.

**規則**:

1. **寫檔目標之檢測只有一處:`src/getFpOut.mjs`**(不對外匯出),一律先於截圖、讀圖、取得執行檔與錄製.給 `fp`,回絕對路徑(其後工作目錄改變亦寫入呼叫時所指之處),無效即拋錯.判定:非空字串且不含 NUL;不以分隔字元、`.`、`..` 結尾;每一段(含上層)尾端非點或空白、不恰為 Windows 保留裝置名、不逾 255 字元;`<>:"|?*` 與控制字元只於 Windows 拒絕;不為既有資料夾;Windows 之既有檔須可寫.
   - `createParent: true`(`recScp`;以 `fsWriteJson` 寫入,會自建上層):往上第一個既有項目須為資料夾.
   - 預設(`screen`、`compare`;以 `fsWriteBufferAtomic` 寫入):上層須已存在且為資料夾,`fp` 不為連結.
   - `msg`:給了者一律以之為訊息(`screen`、`compare` 沿用存圖失敗之固定訊息);對應於系統錯誤者附 `code`(`EISDIR`、`ENOTDIR`、`ENOENT`、`EPERM` 等).
   - 不用 wsemi `fsChkFileTarget`:它拒絕部分實際可寫入之名稱(如 `nul.txt`).
   - 通過檢測後仍可能寫入失敗(磁碟滿、其後被占用),由寫檔者照 R14 規則 2 回報.
2. **先在記憶體完成,最後才寫入一次**:`screenAndDrawCircle` 以 `sc.screen` 取得截圖之緩衝區,畫完才寫 `fp`;截圖、繪製失敗者既有檔不變.
3. **比對之內容為本次截圖之緩衝區**:`ckPic` 把 `screenSave` 回傳之緩衝區交 `calcSimilarityAndDraw`,不從 `{fdTmp}/{name}.all.png` 讀回(同名之並行呼叫會取代該檔).`{name}.all.png`、`{name}.det.png` 照舊寫出,只供查看,同名者後寫者為準.
4. **選項於入口取一次快照:`src/getCkPicOpt.mjs`**(不對外匯出;同檔之 `CKPIC_KEYS` 為全部鍵名).`ckPic`、`ckPics`、`waitPics` 皆於入口以 `getOptReader(…, { keys })` 讀齊後交它檢測與轉值;`ckPics`、`waitPics` 其後各張、各輪只用該份快照,不再把呼叫端之 `opt` 轉交 `ckPic`.`fdTar`、`fdTmp` 於此解析為絕對路徑(值再經本函數不變),輪詢期間工作目錄改變者不換資料夾.新增 `ckPic` 之選項時兩處(`CKPIC_KEYS` 與回傳物件)同時加.`compare` 之三個函數同理:選項皆於第一個 `await` 之前讀完.
5. **`ckPic` 之檢查次序**:名稱 → 選項 → `fdTar` → 目標圖 → 建立 `fdTmp` → 截圖.目標圖不存在者不留下空資料夾.
6. **OpenCV 之初始化共用同一次等待**:`getCv()` 記住同一個 Promise;`initCv()` 掛 `onRuntimeInitialized` 時保留使用端已掛上者.回傳 `{ cv }` 而不直接以模組物件為 Promise 之值:該物件自帶 `then`,會被再次展開而永不結束.
7. **讀圖一律轉為 8 位元三通道 RGB**(`toColourspace('srgb')`、`removeAlpha()`、`raw({ depth: 'uchar' })`),並核對資料長度為寬 × 高 × 3,不合即拋 `compare: failed to decode the image as 8-bit RGB`.
8. **`cv.Mat` 一律以 `useMats` 之 `add` 登記**,不論成敗於 `finally` 釋放;新增 `new cv.Mat` 而未經 `add` 者為缺陷.
9. **會自行結束之外部程式只經 `src/execBin.mjs` 執行**(AutoHotkey 之各動作、Windows 截圖程式):時限為 60 秒加每單位內容(字元、點擊、捲動格)100 毫秒,逾時結束該行程;失敗為 `Error` 且訊息為固定詞彙,只附離開碼或系統錯誤碼,不含外部程式之輸出(內有腳本之絕對路徑).逾時之 `code` 為 `TIMEOUT`.
10. **`recScp` 之結束**:收到 Ctrl+C 並終止錄製行程後,等 `'close'`(輸出已讀完)才寫檔,至多 2 秒,逾時照已收到者寫出;其間再按 Ctrl+C 不重複處理.錄製行程之錯誤輸出只以固定詞彙提示一次,但須持續讀取.
11. **鍵名錯誤之 `code` 固定為 `E_ARG`**:`keySyntax.mjs` 之錯誤皆經 `genErr`,訊息不變.
12. **`getSettings` 只把「不存在」當成沒有設定**:`ENOENT` 回 `{}`;讀不到、不是合法 JSON5、內容不是一般物件者拋固定訊息.JSON5 之解析只有一處:`src/parseJson5.mjs`(`runScp` 共用),失敗只附行列號.
13. **公開函數皆列於 README 之 API 表**:該表由 JSDoc 產生,新增匯出者須補 JSDoc,並於標記列 `files=` 加檔名後重產.

**刻意之界限**:

- `ckPic` 不另於截圖前檢測 `det.png`:與 `all.png` 同資料夾、檔名等長,`screenSave` 之檢測已涵蓋上層、名稱與長度.
- 非 Windows 之截圖(`screenshot-desktop`)不加時限:該套件不提供其子行程,逾時亦無法結束它.
- `recScp` 之錄製行程不加時限:本即執行到使用者按 Ctrl+C 為止.
- `compare.isColorStr`、`getFpOut.lstat`、`recScp` 失敗時之 `child.kill()` 吞掉錯誤:三者之失敗即為「否」「不存在」「已結束」,無可回報.

**站點全集**(盤點指令,可重跑;皆不含待開發之 `src/action.mjs`):

- 寫檔:`git grep -n --untracked -E "fsWriteJson\(|fsWriteBufferAtomic\(|writeFileSync\(|toFile\(" -- src ':!src/action.mjs'` → 4 處(`compare.writeImage`、`recScp`、`screen` 2);`git grep -n --untracked "getFpOut(" -- src` → 5 處(`compare` 2、`recScp`、`screen` 2),每個公開之寫檔函數各一.
- 選項快照:`git grep -n --untracked "getCkPicOpt(" -- src` → 3 處(`ckPic`、`ckPics`、`waitPics`).
- 影像:`git grep -n --untracked -E "new cv\.Mat\b" -- src` → 5 處,皆為 `add(new cv.Mat(…))`.
- 外部程式:`git grep -n --untracked -E "execBin\(|execProcess\(|[^a-zA-Z]spawn\(|screenshot\(" -- src ':!src/action.mjs'` → 5 處(`execBin` 內之 `execProcess`、`mousekey` 與 `screen` 之 `execBin`、`recScp` 之 `spawn`、`screen` 之 `screenshot`).
- 解析:`git grep -n --untracked -E "JSON5\.parse\(|parseJson5\(" -- src ':!src/action.mjs'` → 3 處(`parseJson5.mjs` 內 1、`getSettings`、`runScp`).

**測試**:`unit-getFpOut`(檢測本身)、`unit-fileIo`〈存圖之路徑檢測先於截圖〉(四個存圖函數)、`unit-recScpGuard`(`recScp`)、`unit-ckPicSnapshot`(同名並行、快照、目標圖不存在)、`unit-compareImage`(冷啟動並行、色彩模式、尺寸界限、記憶體釋放、選項於呼叫當下取值;子行程 `test/tools/cvColdChild.mjs`)、`unit-execBin`(時限、失敗訊息、動作之次序與座標;`test/tools/ahkReplay.mjs` 依腳本各列記錄動作,不執行 AutoHotkey)、`unit-recScpChunks`(Ctrl+C 後之輸出、等待上限、錯誤輸出)、`unit-getSettings`、`unit-keySyntax`(`E_ARG`)、`unit-readmeApi`(API 表)、`unit-optRead`(讀取順序)、`unit-optValues`(入口即拒).`unit-mousekey` 之 `mouseDrag` 案以頁面事件斷言次序與座標,平時略過(R09),以替身桌面(`test/tools/fakeDesktop.mjs`)驗證.
