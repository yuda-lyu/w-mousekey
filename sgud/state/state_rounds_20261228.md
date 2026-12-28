# 歷輪驗證紀錄(2026-12-14～2026-12-15)

本檔自 `state.md`〈驗證紀錄〉於 2026-12-28 搬出(只搬移,未改寫),只在需要某輪之細節時以代號或日期 Grep,不必整份讀入.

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
