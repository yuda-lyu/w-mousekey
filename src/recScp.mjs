import { spawn } from 'child_process'
import get from 'lodash-es/get.js'
import fsWriteJson from 'wsemi/src/fsWriteJson.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import ensureBins from './ensureBins.mjs'
import getFpOut from './getFpOut.mjs'
import createRecParser from './recParser.mjs'


//AutoHotkey v2執行檔與錄製腳本之名稱(須同bin/manifest.json之name)
let AHK_EXE = 'AutoHotkey64.exe'
let AHK_RECORD = 'zrecord.ahk'

//CLOSE_MAX, 收到Ctrl+C並終止錄製行程後, 等待其輸出排空('close')之上限毫秒數
let CLOSE_MAX = 2000


//toToken, 錯誤碼或訊號名稱(Node提供之固定詞彙, 如ENOENT、SIGTERM)只收大寫英數與底線, 其餘不採用(不把原生錯誤之文字與路徑帶入訊息)
let toToken = (v) => {
    if (typeof v === 'string' && /^[A-Z][A-Z0-9_]{0,31}$/.test(v)) {
        return v
    }
    return ''
}

//msgStart, 錄製行程無法啟動之固定訊息, 有錯誤碼時附於括號內
let msgStart = (err) => {
    let code = toToken(get(err, 'code'))
    return `recScp: failed to start the recording process${code ? ` (${code})` : ''}`
}

//msgExit, 錄製行程於Ctrl+C之前即結束之固定訊息, 有離開碼或訊號名稱時附於括號內
let msgExit = (code, signal) => {
    let detail = ''
    if (Number.isSafeInteger(code)) {
        detail = ` (code ${code})`
    }
    else if (toToken(signal)) {
        detail = ` (signal ${toToken(signal)})`
    }
    return `recScp: the recording process exited before the recording was stopped${detail}`
}


/**
 * 錄製滑鼠左鍵點擊並於Ctrl+C時寫成腳本檔(供runScp執行)
 *
 * 啟動AutoHotkey錄製滑鼠左鍵點擊之座標與間隔，直到收到Ctrl+C(SIGINT)才終止錄製、等錄製行程之輸出收完(至多2秒，逾時照已收到者)並將已錄得之步驟寫入fp，以process.exit結束行程(寫入成功離開碼0，失敗離開碼1)，故正常流程之回傳Promise永不resolve
 *
 * 各步驟之delay為該次點擊到下一次點擊之間隔毫秒數(意義同runScp之點擊後等待)，最後一步為0，故重播時各次點擊之間隔同錄製時；開始錄製到第一次點擊之時間不寫入
 *
 * fp須為可寫入之檔案路徑(非空字串且不含NUL，非根或磁碟機代號，非以路徑分隔字元結尾，各段皆為Windows可接受之名稱且不逾255字元，上層資料夾已存在或可建立)且不得為既有之資料夾或唯讀檔，無效即拒絕，先於取得執行檔、啟動錄製與錄製(否則錄完才失敗而錄製內容全失)；錄製行程無法啟動(執行檔不存在、無權限等)或於Ctrl+C之前即結束時，Promise以固定詞彙之錯誤reject(訊息不含原生錯誤之文字與路徑，錯誤碼、離開碼或訊號名稱附於括號內)，不寫檔
 *
 * @param {String} fp 輸入腳本檔之寫入路徑，可寫入之檔案路徑字串，必須參數，無效即拒絕
 * @returns {Promise} 回傳Promise，錄製中不resolve(Ctrl+C時行程即結束)；fp無效、錄製行程無法啟動或提前結束時reject
 */
let recScp = async (fp) => {

    //fpOut, 錄製結果之寫入目標: 先於取得執行檔與啟動錄製檢測, 否則錄完才於寫檔失敗; 上層不存在者由fsWriteJson建立
    let fpOut = getFpOut(fp, { createParent: true })

    //僅支援Windows: 先於下載與執行檢查
    if (process.platform !== 'win32') {
        throw new Error('operating system is not windows')
    }

    //首次使用時自動下載AutoHotkey與錄製腳本並驗證, 腳本以絕對路徑交給AutoHotkey
    let bins = await ensureBins({ names: [AHK_EXE, AHK_RECORD] })

    //spawn, 同步拋錯(如引數無效)亦以固定詞彙回報
    let child = null
    try {
        child = spawn(bins[AHK_EXE], ['/force', bins[AHK_RECORD]])
    }
    catch (err) {
        throw new Error(msgStart(err))
    }

    //steps, 已錄得之步驟; lastTime, 收到前一次點擊之時刻(第一次之前無: 開始錄製到第一次點擊之時間不寫入)
    let steps = []
    let lastTime = null

    //parser, 標準輸出為串流(一次讀取可含多段, 一段亦可被切成多次讀取), 交由解析器累積並只回傳完整格式之點擊
    let parser = createRecParser()

    child.stdout.on('data', (data) => {
        let { clicks, ignored } = parser.push(data.toString())

        //delay之意義同runScp: 該次點擊後之等待毫秒數, 即到下一次點擊之間隔; 收到下一次點擊時才補入, 故最後一次者為0
        for (let c of clicks) {
            let now = Date.now()
            let note = ''
            if (steps.length > 0) {
                let ms = Math.max(0, now - lastTime) //系統時鐘可能於錄製期間往回調整
                steps[steps.length - 1].delay = ms
                note = `, ${ms}ms after the previous click`
            }
            lastTime = now
            steps.push({ x: c.x, y: c.y, delay: 0 })
            console.log(`recorded: click at (${c.x}, ${c.y})${note}`)
        }

        //無法辨識之輸出不記錄(原將格式不符者記為座標0), 固定詞彙提示個數(不含內容)
        if (ignored > 0) {
            console.error(`recScp: ignored ${ignored} unrecognized output segment(s) of the recording process`)
        }
    })

    //錯誤輸出含錄製腳本之絕對路徑, 只以固定詞彙提示一次(dspec〈診斷輸出與遮罩〉D2); 仍須持續讀取, 否則管線滿時錄製行程會停住
    let warned = false
    child.stderr.on('data', () => {
        if (!warned) {
            warned = true
            console.error('recScp: the recording process reported an error')
        }
    })

    //強制等待, 正常須通過process.exit停止; 錄製行程無法啟動('error')或提前結束('exit')時reject: 無此二監聽則啟動失敗之'error'事件無人處理而使行程崩潰, 提前結束則無聲掛住
    await new Promise((resolve, reject) => {

        //finished, 已終結(Ctrl+C之處理已開始, 或已判定失敗): 其後錄製行程之'error'與'exit'皆為預期(自行終止)或重複, 不再處理
        let finished = false

        //onSigint, 監聽中止(Ctrl+C)事件
        let onSigint = async () => {

            //等待輸出排空期間再按Ctrl+C者不重複處理
            if (finished) {
                return
            }
            finished = true

            console.log('\nstopping recording...')

            //kill, 終止後等'close'(行程已結束且標準輸出皆已讀完)才寫檔: 終止前一刻之點擊可能仍在管線內; 逾上限則照已收到者寫出
            await new Promise((resolve) => {
                child.once('close', resolve)
                setTimeout(resolve, CLOSE_MAX)
                try {
                    child.kill()
                }
                catch (err) {
                    //ignore
                }
            })

            //fsWriteJson, 寫檔失敗以非0離開
            try {
                chkFsResult(fsWriteJson(fpOut, { steps }, { useFormat: true }), 'recScp: failed to write the script file')
            }
            catch (err) {
                console.error(err.code ? `${err.message} (${err.code})` : err.message)
                process.exit(1)
            }

            //exit
            process.exit(0)

        }

        //fail, 取消Ctrl+C之監聽、終止錄製行程、以固定詞彙reject(不寫檔)
        let fail = (msg) => {
            if (finished) {
                return
            }
            finished = true
            process.removeListener('SIGINT', onSigint)
            try {
                child.kill()
            }
            catch (err) {
                //ignore
            }
            reject(new Error(msg))
        }

        child.on('error', (err) => {
            fail(msgStart(err))
        })

        child.on('exit', (code, signal) => {
            fail(msgExit(code, signal))
        })

        process.on('SIGINT', onSigint)

    })

}


export default recScp
