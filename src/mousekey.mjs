import isfun from 'wsemi/src/isfun.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import cint from 'wsemi/src/cint.mjs'
import ensureBins from './ensureBins.mjs'
import execBin from './execBin.mjs'
import ks from './keySyntax.mjs'


//AutoHotkey v2執行檔名稱(須同bin/manifest.json之name)
let AHK_EXE = 'AutoHotkey64.exe'

let _initialized = false
let _moukeyExternal = null


/**
 * 注入外部之滑鼠鍵盤動作函數，取代內建之AutoHotkey實體輸入
 *
 * 未給(undefined、null)opt、未給或null之moukey視為未注入(不改變現況)；moukey給了而非函數即拒絕(不靜默忽略：忽略會使本應由替身接手之動作落到真實之滑鼠鍵盤)；moukey只讀一次(檢測之值即儲存之值)，讀取範圍不收窄(繼承屬性與類別實例上之函數照舊採用)；注入後無法還原
 *
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Function} [opt.moukey] 輸入動作函數 async (action, args) => void，未給取內建之AutoHotkey實作
 *   action: 'click' | 'drag' | 'scroll' | 'sendChar' | 'sendString' | 'sendCombo'
 *   args: 依action而定
 *     click:      [x, y, btn?, count?]      btn: 'left'|'right'|'middle' (default 'left'), count: int (default 1)
 *     drag:       [x1, y1, x2, y2, btn?]    btn: 同click (default 'left')
 *     scroll:     [x, y, dir, amount?]      dir: 'up'|'down'|'left'|'right', amount: int (default 3)
 *     sendChar:   [char]                    純文字單字元 (SendText)
 *     sendString: [str]                     純文字字串 (SendText)
 *     sendCombo:  [combo]                   xdotool風格組合鍵字串 (如 'ctrl+v', 'F5')
 */
function init(opt = {}) {

    //opt為null(預設值只擋undefined)視為未給
    if (opt === null) {
        return
    }

    let fn = opt.moukey //只讀一次: 檢測之值即儲存之值
    if (fn === undefined || fn === null) {
        return
    }
    if (!isfun(fn)) {
        throw new Error('invalid opt.moukey: must be a function')
    }

    _moukeyExternal = fn
    _initialized = true
}


//按鈕名稱正規化: 未給(undefined、null)取預設'left'(null視為未給, dspec K2; 參數預設值只擋undefined, 與count、amount一致), 其餘只收原始字串(不分大小寫), 訊息為固定詞彙且不含給定值(dspec K9)
let VALID_BTNS = new Set(['left', 'right', 'middle'])
function normalizeBtn(btn) {
    if (btn === undefined || btn === null) {
        return 'left'
    }
    let s = typeof btn === 'string' ? btn.toLowerCase() : ''
    if (!VALID_BTNS.has(s)) {
        throw new Error(`invalid button: must be one of 'left', 'right', 'middle'`)
    }
    return s
}

//滾輪方向正規化: 只收原始字串(不分大小寫), 訊息為固定詞彙且不含給定值(dspec K9)
let VALID_DIRS = new Set(['up', 'down', 'left', 'right'])
function normalizeDir(dir) {
    let s = typeof dir === 'string' ? dir.toLowerCase() : ''
    if (!VALID_DIRS.has(s)) {
        throw new Error(`invalid direction: must be one of 'up', 'down', 'left', 'right'`)
    }
    return s
}


async function moukeyAhk(action, args = []) {
    let scriptName = null
    let scriptArgs = args
    let n = 0 //內容之單位數(點擊次數、捲動格數、字元數), 執行時限隨之增加
    switch (action) {
    case 'click':
        scriptName = 'zclick.ahk'
        n = args[3]
        break
    case 'drag':
        scriptName = 'zdrag.ahk'
        break
    case 'scroll':
        scriptName = 'zwheel.ahk'
        n = args[3]
        break
    case 'sendChar':
    case 'sendString':
        scriptName = 'zsend.ahk'
        n = args[0].length
        break
    case 'sendCombo':
        scriptName = 'zsendcombo.ahk'
        //中性語法翻譯為AHK Send語法
        scriptArgs = [ks.xdotoolToAhk(args[0])]
        break
    default:
        throw new Error(`unknown action: ${action}`)
    }

    //僅支援Windows: 先於下載與執行檢查, 否則於其他作業系統會先下載Windows執行檔再以系統錯誤失敗
    if (process.platform !== 'win32') {
        throw new Error('operating system is not windows')
    }

    //首次使用時自動下載AutoHotkey與該動作之腳本並驗證, 各檔位於不同之內容定址資料夾, 腳本以絕對路徑交給AutoHotkey
    let bins = await ensureBins({ names: [AHK_EXE, scriptName] })

    //execFile要求args為string
    let argsStr = scriptArgs.map((a) => String(a))

    //execBin, 非0結束碼、啟動失敗或逾時時reject
    await execBin('mousekey', 'input process', bins[AHK_EXE], ['/force', bins[scriptName], ...argsStr], n)
}


function getMoukey() {
    if (_initialized && _moukeyExternal) {
        return _moukeyExternal
    }
    return moukeyAhk
}


//TIMES_MAX, 一次呼叫送出之點擊次數(count)與捲動格數(amount)之上限: 每次點擊或捲動約佔數十毫秒且期間滑鼠為腳本所控, 過大之值(最大可至9.0e15)等同無限期霸占使用者之滑鼠, 超過此上限者請分次呼叫; 1000次約需數十秒, 遠大於連點(最多數次)與捲動(數十格)之實際需要
let TIMES_MAX = 1000

//toTimes, 決定送出幾次實體輸入之參數(count、amount): 未給(undefined、null)取預設, 數字字串轉為數值, 給了而非0至TIMES_MAX之整數即拒絕(不取預設)
function toTimes(v, def, name) {
    if (v === undefined || v === null) {
        return def
    }
    if (!iseint(v, { min: 0, max: TIMES_MAX })) {
        throw new Error(`invalid ${name}: must be an integer from 0 to ${TIMES_MAX}`)
    }
    return cint(v)
}


//toCoord, 螢幕座標(必須之位置參數): 有效數字(含數字字串、小數、負數)取轉換後之數值; 其餘(含undefined、null、''、NaN、±Infinity、布林、BigInt)拒絕, 免得AutoHotkey把空值當成未給而於目前游標處動作
function toCoord(v, name) {
    if (!isenum(v)) {
        throw new Error(`invalid ${name}: must be a valid number`)
    }
    return Number(v)
}


/**
 * 於螢幕座標(x, y)點擊滑鼠
 *
 * @param {Number|String} x 輸入螢幕X座標，有效數字(收數字字串、小數與負數，使用轉換後之數值)，必須參數，無效即拒絕
 * @param {Number|String} y 輸入螢幕Y座標，同x
 * @param {String} [button='left'] 輸入按鈕字串，'left'、'right'或'middle'(不分大小寫)，預設'left'，未給或null取預設，其餘拒絕
 * @param {Integer|String} [count=1] 輸入點擊次數，0至1000之整數(收數字字串；上限避免單次呼叫長時間霸占滑鼠，更多次請分次呼叫)，預設1，未給或null取預設，給了而無效或超出範圍即拒絕
 * @returns {Promise} 回傳Promise，resolve代表動作已送出；座標、按鈕或次數無效時reject，先於任何滑鼠動作(訊息不含給定值)
 */
async function mouseClick(x, y, button = 'left', count = 1) {
    let px = toCoord(x, 'x')
    let py = toCoord(y, 'y')
    let n = toTimes(count, 1, 'count')
    let mkc = getMoukey()
    let btn = normalizeBtn(button)
    await mkc('click', [px, py, btn, n])
}

/**
 * 於螢幕座標(x, y)雙擊滑鼠
 *
 * @param {Number|String} x 輸入螢幕X座標，有效數字(收數字字串、小數與負數，使用轉換後之數值)，必須參數，無效即拒絕
 * @param {Number|String} y 輸入螢幕Y座標，同x
 * @param {String} [button='left'] 輸入按鈕字串，'left'、'right'或'middle'(不分大小寫)，預設'left'，未給或null取預設，其餘拒絕
 * @returns {Promise} 回傳Promise，resolve代表動作已送出；座標或按鈕無效時reject，先於任何滑鼠動作(座標之訊息不含給定值)
 */
async function mouseDblClick(x, y, button = 'left') {
    let px = toCoord(x, 'x')
    let py = toCoord(y, 'y')
    let mkc = getMoukey()
    let btn = normalizeBtn(button)
    await mkc('click', [px, py, btn, 2])
}

/**
 * 自螢幕座標(x1, y1)拖曳至(x2, y2)
 *
 * @param {Number|String} x1 輸入起點X座標，有效數字(收數字字串、小數與負數，使用轉換後之數值)，必須參數，無效即拒絕
 * @param {Number|String} y1 輸入起點Y座標，同x1
 * @param {Number|String} x2 輸入終點X座標，同x1
 * @param {Number|String} y2 輸入終點Y座標，同x1
 * @param {String} [button='left'] 輸入按鈕字串，'left'、'right'或'middle'(不分大小寫)，預設'left'，未給或null取預設，其餘拒絕
 * @returns {Promise} 回傳Promise，resolve代表動作已送出；座標或按鈕無效時reject，先於任何滑鼠動作(座標之訊息不含給定值)
 */
async function mouseDrag(x1, y1, x2, y2, button = 'left') {
    let px1 = toCoord(x1, 'x1')
    let py1 = toCoord(y1, 'y1')
    let px2 = toCoord(x2, 'x2')
    let py2 = toCoord(y2, 'y2')
    let mkc = getMoukey()
    let btn = normalizeBtn(button)
    await mkc('drag', [px1, py1, px2, py2, btn])
}

/**
 * 於螢幕座標(x, y)捲動滾輪
 *
 * @param {Number|String} x 輸入螢幕X座標，有效數字(收數字字串、小數與負數，使用轉換後之數值)，必須參數，無效即拒絕
 * @param {Number|String} y 輸入螢幕Y座標，同x
 * @param {String} direction 輸入方向字串，'up'、'down'、'left'或'right'(不分大小寫)，必須參數，其餘拒絕
 * @param {Integer|String} [amount=3] 輸入捲動格數，0至1000之整數(收數字字串；上限同mouseClick之count)，預設3，未給或null取預設，給了而無效或超出範圍即拒絕
 * @returns {Promise} 回傳Promise，resolve代表動作已送出；座標、方向或格數無效時reject，先於任何滑鼠動作(訊息不含給定值)
 */
async function mouseScroll(x, y, direction, amount = 3) {
    let px = toCoord(x, 'x')
    let py = toCoord(y, 'y')
    let n = toTimes(amount, 3, 'amount')
    let mkc = getMoukey()
    let dir = normalizeDir(direction)
    await mkc('scroll', [px, py, dir, n])
}

//toContent, 送出之鍵盤內容: 字串原樣, 有限數字字串化; 其餘(含undefined、null)拒絕, 免得把'undefined'、'[object Object]'等字樣鍵入
function toContent(v, name) {
    if (isstr(v)) {
        return v
    }
    if (typeof v === 'number' && Number.isFinite(v)) {
        return `${v}`
    }
    throw new Error(`invalid ${name}: must be a string or a finite number`)
}


/**
 * 送出單一字元之純文字(SendText)
 *
 * @param {String|Number} char 輸入字元，字串或有限數字(數字字串化後送出)，必須參數，其餘(含undefined、null)拒絕
 * @returns {Promise} 回傳Promise，resolve代表已送出；內容無效時reject，先於任何鍵盤動作
 */
async function sendChar(char) {
    let s = toContent(char, 'char')
    let mkc = getMoukey()
    await mkc('sendChar', [s])
}

/**
 * 送出純文字字串(SendText)
 *
 * @param {String|Number} str 輸入字串，字串或有限數字(數字字串化後送出)，必須參數，其餘(含undefined、null)拒絕
 * @returns {Promise} 回傳Promise，resolve代表已送出；內容無效時reject，先於任何鍵盤動作
 */
async function sendString(str) {
    let s = toContent(str, 'str')
    let mkc = getMoukey()
    await mkc('sendString', [s])
}

/**
 * 送出組合鍵
 *
 * @param {String|Number} combo 輸入xdotool風格之組合鍵字串(如'ctrl+v'、'F5')，字串或有限數字，必須參數，其餘(含undefined、null)拒絕
 * @returns {Promise} 回傳Promise，resolve代表已送出；內容無效時reject，先於任何鍵盤動作
 */
async function sendCombo(combo) {
    let s = toContent(combo, 'combo')
    let mkc = getMoukey()
    await mkc('sendCombo', [s])
}


let obj = {
    init,
    mouseClick,
    mouseDblClick,
    mouseDrag,
    mouseScroll,
    sendChar,
    sendString,
    sendCombo,
}


export default obj
