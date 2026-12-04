import path from 'path'
import { fileURLToPath } from 'url'
import fsEnsureBins from 'wsemi/src/fsEnsureBins.mjs'
import isPlainObj from 'wsemi/src/isPlainObj.mjs'


//pkgRoot, 本套件根目錄(以本檔位置推得, 不依賴工作目錄; rollup打包成UMD後import.meta.url被換為pathToFileURL(__filename), dist/與src/同為套件根下一層)
let pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')


//errOpt, opt非一般物件或不可讀時之錯誤: 訊息固定、不帶值, code與step同fsEnsureBins之引數錯誤
let errOpt = () => Object.assign(new Error('invalid opt: must be a readable object'), { code: 'E_ARG', step: 'argument' })


/**
 * 取得本套件之外部執行檔(AutoHotkey64.exe、z*.ahk腳本、screenCapture_*.exe): 首次使用時下載(或自鏡像取得)並以bin/manifest.json之SHA-256與大小校驗, 之後自快取取得(亦校驗)
 *
 * 規格: 外部執行檔之存放下載校驗與離線(制式規格)§6; 實作為wsemi之fsEnsureBins, 本套件不另寫下載、快取、鏡像、校驗
 * 環境變數: W_BIN_CACHE(共用快取資料夾)、W_BIN_MIRROR(鏡像, 本地資料夾或http(s)網址)、W_BIN_OFFLINE(1為離線), 見README〈外部執行檔〉
 *
 * @param {Object} [opt={}] 輸入設定物件, 交wsemi之fsEnsureBins(names、cacheDir、mirror、offline、onProgress等), pkgRoot固定為本套件根; 須為一般物件(未給、null、undefined視為{}), 否則reject(code為E_ARG)且不取任何檔
 * @returns {Promise} 回傳Promise, resolve回傳{ [檔名]: 絕對路徑 }, reject回傳帶code之Error(E_ARG、E_OFFLINE_MISSING等)
 * @example
 *
 * import ensureBins from 'w-mousekey/src/ensureBins.mjs'
 *
 * let bins = await ensureBins({ names: ['AutoHotkey64.exe', 'zclick.ahk'] })
 * console.log(bins['AutoHotkey64.exe'])
 */
async function ensureBins(opt) {
    //非一般物件一律於此拒收: 下游只在缺pkgRoot時才拒, 自帶pkgRoot者會改用呼叫端之套件根
    if (opt !== undefined && opt !== null && !isPlainObj(opt)) {
        throw errOpt()
    }
    //floatingManifestUrl會改變清單之信任錨, 不轉傳使用者之值(主幹模式之網址由清單之repo與manifestPath決定)
    let o = null
    try {
        let { floatingManifestUrl, ...rest } = opt ?? {} // eslint-disable-line no-unused-vars
        o = rest
    }
    catch (err) {
        throw errOpt() //讀取屬性拋錯
    }
    return fsEnsureBins('bin/manifest.json', { ...o, pkgRoot })
}


export default ensureBins
