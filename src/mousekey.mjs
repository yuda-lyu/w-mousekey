import execProcess from 'wsemi/src/execProcess.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import cint from 'wsemi/src/cint.mjs'
import ensureBins from './ensureBins.mjs'
import ks from './keySyntax.mjs'


//AutoHotkey v2執行檔名稱(須同bin/manifest.json之name)
let AHK_EXE = 'AutoHotkey64.exe'

let _initialized = false
let _moukeyExternal = null


/**
 * @param {Object} opt
 * @param {Function} opt.moukey - async (action, args) => void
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
    let fn = opt.moukey //只讀一次: 檢測之值即儲存之值
    if (isfun(fn)) {
        _moukeyExternal = fn
        _initialized = true
    }
}


//按鈕名稱正規化
let VALID_BTNS = new Set(['left', 'right', 'middle'])
function normalizeBtn(btn) {
    let s = String(btn).toLowerCase()
    if (!VALID_BTNS.has(s)) {
        throw new Error(`unknown button: ${btn}`)
    }
    return s
}

//滾輪方向正規化
let VALID_DIRS = new Set(['up', 'down', 'left', 'right'])
function normalizeDir(dir) {
    let s = String(dir).toLowerCase()
    if (!VALID_DIRS.has(s)) {
        throw new Error(`unknown direction: ${dir}`)
    }
    return s
}


async function moukeyAhk(action, args = []) {
    let scriptName = null
    let scriptArgs = args
    switch (action) {
    case 'click':
        scriptName = 'zclick.ahk'
        break
    case 'drag':
        scriptName = 'zdrag.ahk'
        break
    case 'scroll':
        scriptName = 'zwheel.ahk'
        break
    case 'sendChar':
    case 'sendString':
        scriptName = 'zsend.ahk'
        break
    case 'sendCombo':
        scriptName = 'zsendcombo.ahk'
        //中性語法翻譯為AHK Send語法
        scriptArgs = [ks.xdotoolToAhk(args[0])]
        break
    default:
        throw new Error(`unknown action: ${action}`)
    }

    //首次使用時自動下載AutoHotkey與該動作之腳本並驗證, 各檔位於不同之內容定址資料夾, 腳本以絕對路徑交給AutoHotkey
    let bins = await ensureBins({ names: [AHK_EXE, scriptName] })

    //execFile要求args為string
    let argsStr = scriptArgs.map((a) => String(a))

    //execProcess以execFile模式執行AHK, 非0結束碼或啟動失敗時reject (stderr不視為錯誤)
    return execProcess(bins[AHK_EXE], ['/force', bins[scriptName], ...argsStr], { mode: 'execFile' })
}


function getMoukey() {
    if (_initialized && _moukeyExternal) {
        return _moukeyExternal
    }
    return moukeyAhk
}


//toTimes, 決定送出幾次實體輸入之參數(count、amount): 未給(undefined、null)取預設, 數字字串轉為數值, 給了而非非負整數即拒絕(不取預設)
function toTimes(v, def, name) {
    if (v === undefined || v === null) {
        return def
    }
    if (!iseint(v, { min: 0 })) {
        throw new Error(`invalid ${name}: must be a non-negative integer`)
    }
    return cint(v)
}


async function mouseClick(x, y, button = 'left', count = 1) {
    let n = toTimes(count, 1, 'count')
    let mkc = getMoukey()
    let btn = normalizeBtn(button)
    await mkc('click', [x, y, btn, n])
}

async function mouseDblClick(x, y, button = 'left') {
    let mkc = getMoukey()
    let btn = normalizeBtn(button)
    await mkc('click', [x, y, btn, 2])
}

async function mouseDrag(x1, y1, x2, y2, button = 'left') {
    let mkc = getMoukey()
    let btn = normalizeBtn(button)
    await mkc('drag', [x1, y1, x2, y2, btn])
}

async function mouseScroll(x, y, direction, amount = 3) {
    let n = toTimes(amount, 3, 'amount')
    let mkc = getMoukey()
    let dir = normalizeDir(direction)
    await mkc('scroll', [x, y, dir, n])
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


async function sendChar(char) {
    let s = toContent(char, 'char')
    let mkc = getMoukey()
    await mkc('sendChar', [s])
}

async function sendString(str) {
    let s = toContent(str, 'str')
    let mkc = getMoukey()
    await mkc('sendString', [s])
}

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
