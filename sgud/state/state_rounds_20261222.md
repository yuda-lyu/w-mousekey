# 狀態:較早之歷輪紀錄

本檔由 `sgud/state/state.md` 抽出(只搬移、未改寫),依原順序;現況以 `state.md` 與規則帳本為準,各段內「待辦」「未提交」等字樣為該輪當時之狀態.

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
- 2026-11-18(eb1,wsemi 1.9.64 V20連動):離線缺檔(`E_OFFLINE_MISSING`)之訊息只列檔名與準備方法,sha256,大小,`cachePath`,`mirrorPath`,來源網址改由`err.missing[]`讀取;`api-ensureBins`之兩個T6案改驗結構欄位(訊息只斷言含檔名且不含sha256與路徑),`src/`無包裝故未改,README〈外部執行檔〉已補`err.missing[]`範例.
