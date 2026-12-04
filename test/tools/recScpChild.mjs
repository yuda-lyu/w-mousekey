//測試用子行程: 以替身(stubRec.mjs)取代AutoHotkey錄製行程後呼叫recScp(argv[2]), 收到兩筆錄製紀錄即觸發Ctrl+C之處理(process.emit('SIGINT'));
//被測之處理以process.exit結束本行程, 其離開碼與stderr由呼叫端(unit-optValues)斷言. 不啟動AutoHotkey、不動滑鼠鍵盤;
//執行檔取得之環境變數(W_BIN_*)由呼叫端給定(本機鏡像, 不連網)
import cp from 'child_process'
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
            setImmediate(() => process.emit('SIGINT'))
        }
    }
}

let recScp = (await import('../../src/recScp.mjs')).default
recScp(process.argv[2])
