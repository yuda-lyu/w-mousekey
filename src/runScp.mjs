import fs from 'fs'
import JSON5 from 'json5'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import isobj from 'wsemi/src/isobj.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isarr1 from 'wsemi/src/isarr1.mjs'
import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import cint from 'wsemi/src/cint.mjs'
import delay from 'wsemi/src/delay.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import getTrace from 'wsemi/src/getTrace.mjs'
import mk from './mousekey.mjs'


let loadScript = async (fp) => {

    let j = fs.readFileSync(fp, 'utf8')
    let data = JSON5.parse(j)

    if (isobj(data)) {
        data = [data]
    }

    //非陣列或空陣列為無內容(isearr把[null]、['']當空陣列而靜默略過, [null,null]卻通過, 不得作為資料陣列之判定, dspec A1), 元素之檢測見getRepeat
    if (!isarr1(data)) {
        return []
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

let runSps = async (sps, repeats, trace) => {

    let n = size(sps)
    for (let ii = 0; ii < sps.length; ii++) {

        let sp = sps[ii]
        // console.log('sp', sp)

        let repeat = repeats[ii]

        let inf = repeat < 0

        let steps = get(sp, 'steps', [])
        if (!isarr(steps)) {
            steps = []
        }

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

                    //x、y, 訊息以位置定位且不含給定值(dspec K9)
                    let x = get(st, 'x')
                    if (!iseint(x)) {
                        throw new Error(`invalid script[${ii}].steps[${j}].x: must be a safe integer`)
                    }
                    x = cint(x)

                    let y = get(st, 'y')
                    if (!iseint(y)) {
                        throw new Error(`invalid script[${ii}].steps[${j}].y: must be a safe integer`)
                    }
                    y = cint(y)

                    let timeDelaySt = get(st, 'delay')
                    if (!iseint(timeDelaySt, { use: 'timer' })) {
                        timeDelaySt = 0
                    }
                    timeDelaySt = cint(timeDelaySt)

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

            let timeDelay = get(sp, 'delay', 0)
            if (!iseint(timeDelay, { use: 'timer' })) {
                timeDelay = 0
            }
            timeDelay = cint(timeDelay)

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
 * 腳本檔為JSON5，內容為單一腳本物件或腳本物件陣列(空陣列為無內容；陣列之元素須皆為物件，否則拒絕)，腳本物件含repeat(重複次數，安全整數，負數為無限重複，預設1；給了而非安全整數即拒絕，全部腳本物件檢測完才開始點擊)、delay(每次重複完成後等待毫秒數，0~2147483647之整數，預設0)與steps(步驟陣列)，步驟含x、y(螢幕座標，須為安全整數，否則拋錯；訊息以腳本與步驟之序號定位，不含給定值)與delay(點擊後等待毫秒數，0~2147483647之整數，預設0)；各數值收數字字串並使用轉換後之值，delay非其種類者(含Infinity)取預設
 *
 * @param {String} inputFile 輸入腳本檔路徑
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Function} [opt.onTrace=null] 輸入觀察回調函數，於內部事件發生當下同步呼叫，傳入一個凍結之事件物件{ type, ... }，供測試以事件(而非等待時間)同步與診斷；sp為腳本物件序號、rp為重複次序、step為步驟序號，皆從1起算；type為'empty'時為腳本無內容而即將返回，'start'時為即將開始執行(含nSp為腳本物件數量)，'step'時為即將點擊(含sp、rp、step、x、y)，'stepWait'時為點擊後即將等待步驟延遲(含sp、rp、step、ms，僅ms大於0時)，'repeatWait'時為該次重複之步驟皆完成而即將等待重複延遲(含sp、rp、ms，僅ms大於0時)，'repeat'時為該次重複(含其延遲)完成(含sp、rp)，'error'時為步驟拋錯而即將向外拋出(含sp、rp、step)，'finish'時為全部執行完畢而即將返回；回調不帶接收者呼叫，其拋錯與回傳值皆忽略，不影響執行與結果，預設null
 * @returns {Promise} 回傳Promise，resolve代表執行完畢(repeat為負數時永不resolve)
 */
let runScp = async (inputFile, opt = {}) => {

    //trace, 觀察回調(opt.onTrace), 未給時為null
    let trace = getTrace(opt)

    let sps = await loadScript(inputFile)

    if (!isarr1(sps)) {
        console.log('no content found or empty script.')
        if (trace) {
            trace('empty', {})
        }
        return
    }

    //全部腳本物件之repeat先檢測完, 才開始任何點擊
    let repeats = sps.map(getRepeat)

    console.log(`running...(Press Ctrl+C to abort.)`)
    if (trace) {
        trace('start', { nSp: size(sps) })
    }
    await runSps(sps, repeats, trace)

    console.log('finish')
    if (trace) {
        trace('finish', {})
    }
}


export default runScp
