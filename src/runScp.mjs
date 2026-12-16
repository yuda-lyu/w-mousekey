import JSON5 from 'json5'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import isarr from 'wsemi/src/isarr.mjs'
import isarr1 from 'wsemi/src/isarr1.mjs'
import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import cint from 'wsemi/src/cint.mjs'
import delay from 'wsemi/src/delay.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import fsReadText from 'wsemi/src/fsReadText.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import getTrace from 'wsemi/src/getTrace.mjs'
import mk from './mousekey.mjs'


//parseScript, 解析JSON5文字: 失敗時拋固定詞彙之錯誤, 不含檔案內容(JSON5之原訊息帶出無效字元), 只附行列號(數字)
let parseScript = (j) => {
    try {
        return JSON5.parse(j)
    }
    catch (err) {
        let ln = err ? err.lineNumber : undefined
        let col = err ? err.columnNumber : undefined
        let pos = (Number.isSafeInteger(ln) && Number.isSafeInteger(col)) ? ` (line ${ln}, column ${col})` : ''
        throw new Error(`runScp: failed to parse the script file${pos}`)
    }
}

let loadScript = async (fp) => {

    //讀檔失敗改拋固定詞彙之錯誤: 原生錯誤之訊息帶出路徑, 此處不含路徑, 保留系統錯誤碼code
    let j = chkFsResult(fsReadText(fp), 'runScp: failed to read the script file')
    let data = parseScript(j)

    //單一腳本物件視為只有一個腳本物件之陣列
    if (isPlainObj(data)) {
        data = [data]
    }

    //頂層須為物件或陣列(dspec A1、K2), 其餘(null、數字、字串、布林)為無效之腳本內容, 不與無內容混為一談(原只印無內容而靜默返回); 空陣列為明載之無內容(isarr1為假)
    //不用isearr(把[null]、['']當空陣列而靜默略過, [null,null]卻通過, 不得作為資料陣列之判定, dspec A1), 元素之檢測見getScript
    if (!isarr(data)) {
        throw new Error('invalid script: must be an object or an array of objects')
    }

    return data
}

//getRepeat, repeat決定點擊次數(0即不點擊): 缺鍵、null取1, 給了而非安全整數即拒絕(不取預設)
//腳本物件(陣列之元素)須為一般物件, 否則拒絕(dspec A1: 元素依宣告之種類逐一檢測, 如[null]、[1]、[[]])
let getRepeat = (sp, ii) => {
    if (!isPlainObj(sp)) {
        throw new Error(`invalid script[${ii}]: must be an object`)
    }
    let repeat = get(sp, 'repeat')
    if (repeat === undefined || repeat === null) {
        return 1
    }
    if (!iseint(repeat)) {
        throw new Error(`invalid script[${ii}].repeat: must be a safe integer`)
    }
    return cint(repeat)
}

//getDelay, 等待毫秒數: 非0~2147483647之整數(含Infinity、未給)取0(dspec K3: 非預期之輸入視為未給, 不決定是否或何處點擊)
let getDelay = (v) => {
    if (!iseint(v, { use: 'timer' })) {
        return 0
    }
    return cint(v)
}

//getStep, 單一步驟之檢測與解讀, 回傳步驟之快照{ x, y, delay }: 預檢(動作前)與執行共用此判定, 執行時使用預檢所得之值而不再讀取或重新判定(dspec K4、V11)
//x、y須為安全整數(收數字字串), 訊息以腳本與步驟之序號定位且不含給定值(dspec K9)
let getStep = (st, ii, j) => {
    let x = get(st, 'x')
    if (!iseint(x)) {
        throw new Error(`invalid script[${ii}].steps[${j}].x: must be a safe integer`)
    }

    let y = get(st, 'y')
    if (!iseint(y)) {
        throw new Error(`invalid script[${ii}].steps[${j}].y: must be a safe integer`)
    }

    return {
        x: cint(x),
        y: cint(y),
        delay: getDelay(get(st, 'delay')),
    }
}

//getScript, 單一腳本物件之檢測與解讀, 回傳腳本之快照{ repeat, delay, steps }
//steps決定是否點擊與點在何處: 缺鍵、null取空陣列(無步驟), 給了而非陣列即拒絕(dspec K3之例外、A1; 原視為空而靜默略過, 如把單一步驟誤寫成物件{x,y}, 腳本照常完成卻一次也沒點擊)
let getScript = (sp, ii) => {
    let repeat = getRepeat(sp, ii)

    let steps = get(sp, 'steps')
    if (steps === undefined || steps === null) {
        steps = []
    }
    if (!isarr(steps)) {
        throw new Error(`invalid script[${ii}].steps: must be an array`)
    }

    //每個步驟逐一檢測(含空洞, 視為undefined而無效)
    let sts = []
    for (let j = 0; j < steps.length; j++) {
        sts.push(getStep(steps[j], ii, j))
    }

    return {
        repeat,
        delay: getDelay(get(sp, 'delay')),
        steps: sts,
    }
}

//runSps, 依序執行腳本之快照: 全部腳本與步驟已於動作前檢測完(getScript), 此處不再判定輸入之有效性, 只執行
let runSps = async (scripts, trace) => {

    let n = size(scripts)
    for (let ii = 0; ii < scripts.length; ii++) {

        let sp = scripts[ii]
        // console.log('sp', sp)

        let repeat = sp.repeat

        let inf = repeat < 0

        let steps = sp.steps

        if (steps.length === 0) {
            continue
        }

        let i = 0
        while (inf || i < repeat) {

            //執行steps
            let j = 0
            let nj = size(steps)
            await pmSeries(steps, async(st) => {

                try {

                    let x = st.x
                    let y = st.y
                    let timeDelaySt = st.delay

                    console.log(`sp(${ii + 1}/${n}) rp(${i + 1}/${inf ? 'inf' : repeat}) step(${j + 1}/${nj}) clicking at (${x}, ${y})`)
                    if (trace) {
                        trace('step', { sp: ii + 1, rp: i + 1, step: j + 1, x, y })
                    }
                    await mk.mouseClick(x, y)

                    //執行delay
                    if (timeDelaySt > 0) {
                        console.log(`sp(${ii + 1}/${n}) rp(${i + 1}/${inf ? 'inf' : repeat}) step(${j + 1}/${nj}) waiting ${timeDelaySt}ms`)
                        if (trace) {
                            trace('stepWait', { sp: ii + 1, rp: i + 1, step: j + 1, ms: timeDelaySt })
                        }
                        await delay(timeDelaySt)
                    }

                }
                catch (err) {
                    if (trace) {
                        trace('error', { sp: ii + 1, rp: i + 1, step: j + 1 })
                    }
                    throw err
                }

                j++
            })

            let timeDelay = sp.delay

            //執行delay
            if (timeDelay > 0) {
                console.log(`sp(${ii + 1}/${n}) rp(${i + 1}/${inf ? 'inf' : repeat}) waiting ${timeDelay}ms`)
                if (trace) {
                    trace('repeatWait', { sp: ii + 1, rp: i + 1, ms: timeDelay })
                }
                await delay(timeDelay)
            }

            if (trace) {
                trace('repeat', { sp: ii + 1, rp: i + 1 })
            }

            i++

        }

    }
}

/**
 * 讀取腳本檔並依序執行滑鼠點擊步驟
 *
 * 腳本檔為JSON5，內容為單一腳本物件或腳本物件陣列(空陣列為無內容；頂層為其他型別(null、數字、字串、布林)或陣列之元素不為物件，皆拒絕)，腳本物件含repeat(重複次數，安全整數，負數為無限重複，預設1；給了而非安全整數即拒絕)、delay(每次重複完成後等待毫秒數，0~2147483647之整數，預設0)與steps(步驟陣列，缺鍵或null為無步驟，給了而非陣列即拒絕)，步驟含x、y(螢幕座標，須為安全整數，否則拒絕)與delay(點擊後等待毫秒數，0~2147483647之整數，預設0)；全部腳本物件與步驟皆檢測完才開始任何點擊(實體點擊不可收回)，訊息以腳本與步驟之序號(從0起)定位，不含給定值；各數值收數字字串並使用轉換後之值，delay非其種類者(含Infinity)取預設
 *
 * @param {String} inputFile 輸入腳本檔路徑
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Function} [opt.onTrace=null] 輸入觀察回調函數，只收opt自有之函數(opt須為一般物件，類別實例與繼承而來者、讀取拋錯者視為未給，不拋錯)，於內部事件發生當下同步呼叫，傳入一個凍結之事件物件{ type, ... }，供測試以事件(而非等待時間)同步與診斷；sp為腳本物件序號、rp為重複次序、step為步驟序號，皆從1起算；type為'empty'時為腳本無內容而即將返回，'start'時為即將開始執行(含nSp為腳本物件數量)，'step'時為即將點擊(含sp、rp、step、x、y)，'stepWait'時為點擊後即將等待步驟延遲(含sp、rp、step、ms，僅ms大於0時)，'repeatWait'時為該次重複之步驟皆完成而即將等待重複延遲(含sp、rp、ms，僅ms大於0時)，'repeat'時為該次重複(含其延遲)完成(含sp、rp)，'error'時為步驟之點擊拋錯而即將向外拋出(含sp、rp、step；腳本內容之檢測先於任何事件，無效時直接拒絕而不發事件)，'finish'時為全部執行完畢而即將返回；回調不帶接收者呼叫，其拋錯與回傳值皆忽略，不影響執行與結果，預設null
 * @returns {Promise} 回傳Promise，resolve代表執行完畢(repeat為負數時永不resolve)；腳本檔無法讀取或解析、腳本內容無效時reject，先於任何點擊；讀取失敗之訊息為固定詞彙'runScp: failed to read the script file'(附系統之code，不含路徑)，解析失敗為'runScp: failed to parse the script file'(可附' (line L, column C)'之行列號，不含檔案內容)
 */
let runScp = async (inputFile, opt = {}) => {

    //trace, 觀察回調(opt.onTrace), 未給時為null: 只收opt自有之onTrace(dspec V4、V11), 不讓getTrace讀整個opt(會讀到繼承之鍵)
    let rd = getOptReader('w-mousekey runScp', opt, { keys: ['onTrace'] })
    let trace = getTrace({ onTrace: rd.read('onTrace') })

    let sps = await loadScript(inputFile)

    if (!isarr1(sps)) {
        console.log('no content found or empty script.')
        if (trace) {
            trace('empty', {})
        }
        return
    }

    //全部腳本物件與步驟先檢測完, 才開始任何點擊
    let scripts = sps.map(getScript)

    console.log(`running...(Press Ctrl+C to abort.)`)
    if (trace) {
        trace('start', { nSp: size(scripts) })
    }
    await runSps(scripts, trace)

    console.log('finish')
    if (trace) {
        trace('finish', {})
    }
}


export default runScp
