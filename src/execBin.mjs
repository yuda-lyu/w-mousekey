import execProcess from 'wsemi/src/execProcess.mjs'


//TIMEOUT_MIN, 執行時限之下限毫秒數; TIMEOUT_PER, 每單位內容(一個字元、一次點擊、一格捲動)所增加之毫秒數: 皆遠大於實際所需(每單位約數十毫秒), 只用於不使外部程式停滯時永遠等待
let TIMEOUT_MIN = 60000
let TIMEOUT_PER = 100

//TIMEOUT_MAX, 執行時限之上限毫秒數(計時器所能接受之最大值): 逾此值者execProcess視為未給而不限時, 內容極長時反而可永遠等待
let TIMEOUT_MAX = 2147483647

//執行外部執行檔(AutoHotkey、截圖exe)並等待結束: 內部使用, 不對外匯出
//
//逾時者結束該行程(含其子行程)並拒絕; 失敗之訊息為固定詞彙, 只附離開碼或系統錯誤碼(dspec〈診斷輸出與遮罩〉D2): 外部程式之輸出含腳本之絕對路徑, 不帶出
//逾時之code為'TIMEOUT', 無法啟動者為系統錯誤碼(如ENOENT)
//pkg與name為訊息所用之模組名與行程名(程式常數), n為內容之單位數
let execBin = async (pkg, name, fpExe, args, n = 0) => {
    try {
        //execProcess以execFile模式執行(以完整路徑, 不經shell, 不閃出視窗), 非0離開碼、啟動失敗或逾時則reject(stderr不視為錯誤)
        await execProcess(fpExe, args, { mode: 'execFile', timeout: Math.min(TIMEOUT_MIN + n * TIMEOUT_PER, TIMEOUT_MAX) })
    }
    catch (err) {

        //execProcess之拒絕值為字串'timeout[毫秒]:'、'code[離開碼]:'、'spawn[錯誤碼]:'起首, 其後為外部程式之輸出, 只取起首
        let m = /^(timeout|code|spawn)\[([A-Z0-9_-]*)/i.exec(String(err))
        let kind = m ? m[1] : ''
        if (kind === 'timeout') {
            throw Object.assign(new Error(`${pkg}: the ${name} timed out`), { code: 'TIMEOUT' })
        }
        if (kind === 'code') {
            throw new Error(`${pkg}: the ${name} exited with an error (code ${m[2]})`)
        }
        if (kind === 'spawn') {
            throw Object.assign(new Error(`${pkg}: failed to start the ${name} (${m[2]})`), { code: m[2] })
        }
        throw new Error(`${pkg}: failed to start the ${name}`)

    }
}


export default execBin
