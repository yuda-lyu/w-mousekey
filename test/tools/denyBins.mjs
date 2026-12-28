import cp from 'child_process'
import { syncBuiltinESMExports } from 'module'
import { AHK_EXE, SCREEN_EXE } from './binEnv.mjs'


//測試以替身取代child_process.execFile者併用: 被測物之啟動方式若改為spawn或exec, 該替身即失效而啟動真正之AutoHotkey(於使用者之桌面打字、點擊)或截圖exe;
//使此二者遇到該二執行檔時拋錯而不啟動, 其餘程式照舊(如結束行程所用者); 回傳還原函數
export function denyBins() {
    let { spawn, exec } = cp
    let names = [AHK_EXE, SCREEN_EXE].map((name) => name.toLowerCase())
    let guard = (fn) => function (prog, ...args) {
        if (names.some((name) => String(prog).toLowerCase().includes(name))) {
            throw new Error('denyBins: the program must not be started by the tests')
        }
        return fn.call(this, prog, ...args)
    }
    cp.spawn = guard(spawn)
    cp.exec = guard(exec)
    syncBuiltinESMExports()

    return function restore() {
        cp.spawn = spawn
        cp.exec = exec
        syncBuiltinESMExports()
    }
}
