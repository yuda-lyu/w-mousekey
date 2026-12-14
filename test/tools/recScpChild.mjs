//測試用子行程: 以替身(stubRec.mjs)取代AutoHotkey錄製行程後呼叫recScp(argv[2]), 收到兩筆錄製紀錄即觸發Ctrl+C之處理(process.emit('SIGINT'));
//被測之處理以process.exit結束本行程, 其離開碼與stderr由呼叫端(unit-optValues)斷言. 不啟動AutoHotkey、不動滑鼠鍵盤;
//執行檔取得之環境變數(W_BIN_*)由呼叫端給定(本機鏡像, 不連網);
//argv[3]為'mkdir-at-stop'時, 於觸發Ctrl+C之前先在fp建立資料夾(模擬錄製期間目標被換成資料夾: 入口檢查通過後之寫檔失敗路徑, 因fp為既有資料夾者於入口即被拒絕)
import cp from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { syncBuiltinESMExports } from 'module'

let toolsDir = path.dirname(fileURLToPath(import.meta.url))
let origSpawn = cp.spawn
let stub = null
cp.spawn = () => {
    stub = origSpawn(process.execPath, [path.join(toolsDir, 'stubRec.mjs')], { windowsHide: true, stdio: 'pipe' })
    return stub
}
syncBuiltinESMExports() //recScp以具名匯入取spawn

//process.exit之攔截: 結束前印出替身行程是否已被終止(ChildProcess.killed於kill()成功送出訊號後為true), 供呼叫端斷言被測之Ctrl+C處理有終止錄製行程(父行程結束後替身不會自行消失); 其後照常結束, 並補殺替身以免殘留
let origExit = process.exit
process.exit = (code) => {
    console.log(`[child] stub-killed=${stub ? stub.killed : 'none'}`)
    if (stub && !stub.killed) {
        stub.kill()
    }
    origExit(code)
}

//看門狗: 防懸置之上限, 正常流程由被測之process.exit結束; 逾時時一併結束替身行程
setTimeout(() => {
    if (stub) {
        stub.kill()
    }
    process.exit(99)
}, 20000)

let recorded = 0
let origLog = console.log
console.log = (...a) => {
    origLog(...a)
    if (/^recorded:/.test(String(a[0]))) {
        recorded++
        if (recorded === 2) {
            if (process.argv[3] === 'mkdir-at-stop') {
                fs.mkdirSync(process.argv[2], { recursive: true })
            }
            setImmediate(() => process.emit('SIGINT'))
        }
    }
}

let recScp = (await import('../../src/recScp.mjs')).default
recScp(process.argv[2])
