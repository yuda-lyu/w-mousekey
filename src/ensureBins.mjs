import path from 'path'
import { fileURLToPath } from 'url'
import fsEnsureBins from 'wsemi/src/fsEnsureBins.mjs'


//pkgRoot, 本套件根目錄(以本檔位置推得, 不依賴工作目錄; rollup打包成UMD後import.meta.url被換為pathToFileURL(__filename), dist/與src/同為套件根下一層)
let pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')


/**
 * 取得本套件之外部執行檔(AutoHotkey64.exe、z*.ahk腳本、screenCapture_*.exe): 首次使用時下載(或自鏡像取得)並以bin/manifest.json之SHA-256與大小校驗, 之後自快取取得(亦校驗)
 *
 * 規格: 外部執行檔之存放下載校驗與離線(制式規格)§6; 實作為wsemi之fsEnsureBins, 本套件不另寫下載、快取、鏡像、校驗
 * 環境變數: W_BIN_CACHE(共用快取資料夾)、W_BIN_MIRROR(鏡像, 本地資料夾或http(s)網址)、W_BIN_OFFLINE(1為離線), 見README〈外部執行檔〉
 *
 * @param {Object} [opt={}] 輸入設定物件，undefined或null視為未給；原樣交wsemi之fsEnsureBins之callerOpt，由其一處完成檢測與取鍵：給了須為一般物件(原型為Object.prototype或null)，非一般物件(字串、數字、陣列、函數、類別實例、Map等)或不可讀(已撤銷之Proxy、取鍵或取值之存取器拋錯)時reject帶code為E_ARG之Error(invalid opt: must be a readable object，step為argument)，先於任何下載；其自有字串鍵屬性(含存取器，以呼叫端之opt為this，每鍵只讀一次；由wsemi檢測：names、cacheDir、mirror、offline、fetch無效即E_ARG，onProgress、onTrace與maxAttempts等數值鍵無效則視為未給)視同直接給在fsEnsureBins之opt；pkgRoot、floatingManifestUrl、callerOpt、path、fs、crypto、Readable、pipeline、spawn九個鍵不讀其值、不採用(信任錨與Node內建模組之注入鍵，只由本套件決定)，pkgRoot固定為本套件根
 * @returns {Promise} 回傳Promise, resolve回傳{ [檔名]: 絕對路徑 }, reject回傳帶code之Error(E_ARG、E_OFFLINE_MISSING等)
 * @example
 *
 * import ensureBins from 'w-mousekey/src/ensureBins.mjs'
 *
 * let bins = await ensureBins({ names: ['AutoHotkey64.exe', 'zclick.ahk'] })
 * console.log(bins['AutoHotkey64.exe'])
 */
async function ensureBins(opt) {

    //opt原樣交callerOpt, 由wsemi統一檢測與取鍵(pkgRoot、floatingManifestUrl與Node內建模組之注入鍵等會改變套件根或清單信任錨者不採用)
    return fsEnsureBins('bin/manifest.json', { pkgRoot, callerOpt: opt })
}


export default ensureBins
