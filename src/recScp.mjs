import fs from 'fs'
import { spawn } from 'child_process'
import get from 'lodash-es/get.js'
import split from 'lodash-es/split.js'
import size from 'lodash-es/size.js'
import cint from 'wsemi/src/cint.mjs'
import chkPath from 'wsemi/src/chkPath.mjs'
import fsWriteJson from 'wsemi/src/fsWriteJson.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import ensureBins from './ensureBins.mjs'


//AutoHotkey v2執行檔與錄製腳本之名稱(須同bin/manifest.json之name)
let AHK_EXE = 'AutoHotkey64.exe'
let AHK_RECORD = 'zrecord.ahk'


//isFolder, 路徑(跟進目錄連結)是否為既有之資料夾
let isFolder = (fp) => {
    try {
        return fs.statSync(fp).isDirectory()
    }
    catch (err) {
        return false
    }
}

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
 * 啟動AutoHotkey錄製滑鼠左鍵點擊之座標與間隔，直到收到Ctrl+C(SIGINT)才將已錄得之步驟寫入fp並以process.exit結束行程(寫入成功離開碼0，失敗離開碼1)，故正常流程之回傳Promise永不resolve
 *
 * fp須為可寫入之檔案路徑(非空字串且不含NUL，非根或磁碟機代號，非以路徑分隔字元結尾，最末段為單一檔名)且不得為既有之資料夾，無效即拒絕，先於取得執行檔、啟動錄製與錄製(否則錄完才失敗而錄製內容全失)；錄製行程無法啟動(執行檔不存在、無權限等)或於Ctrl+C之前即結束時，Promise以固定詞彙之錯誤reject(訊息不含原生錯誤之文字與路徑，錯誤碼、離開碼或訊號名稱附於括號內)，不寫檔
 *
 * @param {String} fp 輸入腳本檔之寫入路徑，可寫入之檔案路徑字串，必須參數，無效即拒絕
 * @returns {Promise} 回傳Promise，錄製中不resolve(Ctrl+C時行程即結束)；fp無效、錄製行程無法啟動或提前結束時reject
 */
let recScp = async (fp) => {

    //fp, 錄製結果之寫入目標: 先於取得執行檔與啟動錄製檢測(判定同fsWriteJson之入口: chkPath之file), 另既有之資料夾必於錄完後寫檔失敗
    let msgFp = chkPath(fp, 'fp', { file: true })
    if (msgFp) {
        throw new Error(msgFp)
    }
    if (isFolder(fp)) {
        throw new Error('invalid fp: must be a file path')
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

    let steps = []
    let lastTime = Date.now()

    child.stdout.on('data', (data) => {
        // console.log('data', data)
        let text = data.toString().trim()
        // console.log('text', text)
        let lines = text.split('\\')
        for (let line of lines) {
            if (line.startsWith('Click')) {
                // console.log('line', line)
                let parts = split(line, ' ')
                // console.log('parts', parts)
                if (size(parts) >= 3) {
                    let x = cint(get(parts, 1))
                    let y = cint(get(parts, 2))
                    let now = Date.now()
                    let delay = now - lastTime
                    lastTime = now
                    let step = { x, y, delay }
                    steps.push(step)
                    console.log(`recorded: click at (${x}, ${y}), delay: ${delay}ms`)
                }
            }
        }
    })

    child.stderr.on('data', (data) => {
        console.error('AHK Error:', data.toString())
    })

    //強制等待, 正常須通過process.exit停止; 錄製行程無法啟動('error')或提前結束('exit')時reject: 無此二監聽則啟動失敗之'error'事件無人處理而使行程崩潰, 提前結束則無聲掛住
    await new Promise((resolve, reject) => {

        //finished, 已終結(Ctrl+C之處理已開始, 或已判定失敗): 其後錄製行程之'error'與'exit'皆為預期(自行終止)或重複, 不再處理
        let finished = false

        //onSigint, 監聽中止(Ctrl+C)事件
        let onSigint = async () => {
            console.log('\nstopping recording...')

            finished = true

            //kill
            child.kill()

            //fsWriteJson, 寫檔失敗以非0離開
            try {
                chkFsResult(fsWriteJson(fp, { steps }, { useFormat: true }), 'recScp: failed to write the script file')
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
