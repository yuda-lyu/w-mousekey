//測試用子行程: 以假錄製行程(只有事件, 不啟動AutoHotkey或任何外部程式)取代cp.spawn後呼叫recScp(argv[2]),
//依argv[3](JSON)之計畫逐段於假行程之標準輸出發出文字(模擬串流被任意切分), 全部發完後觸發Ctrl+C之處理(process.emit('SIGINT')),
//被測之處理寫出腳本檔並以process.exit結束本行程, 其離開碼、stderr與檔案由呼叫端(unit-recScpChunks)斷言
//計畫為[{ text, wait, at, err }]: 每項先等wait毫秒(預設0)再發出text(以Buffer, 同真實之串流資料), err為true者改由標準錯誤輸出發出; 執行檔取得之環境變數(W_BIN_*)由呼叫端給定(本機鏡像, 不連網)
//計畫任一項給at(毫秒)者改用虛擬時刻: 錄製行程啟動時為0, 發出該項時Date.now()前進到at(不實際等待), 供斷言間隔之確切值
//argv[4](JSON, 可不給)為被終止(kill)後之行為{ late, lateAt, noClose, sigints, holdTimer, killThrow }: killThrow為true者, 終止時同步拋錯而不發出任何事件; late為終止後才送達之文字(管線內尚未讀出者; lateAt為其虛擬時刻), 其後發出'close'; noClose為true者不發出'close'; sigints為連續觸發Ctrl+C之次數(預設1); holdTimer為true者, 被測物其後所設1秒以上之計時不觸發, 只印出其毫秒數
import cp from 'child_process'
import { EventEmitter } from 'events'
import { syncBuiltinESMExports } from 'module'


let plan = JSON.parse(process.argv[3])
let end = JSON.parse(process.argv[4] || '{}')

let sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

//clock, 虛擬時刻(毫秒), 錄製行程啟動時為0; 只在計畫有at時採用
let clock = 0
let useClock = plan.some((p) => Number.isFinite(p.at))

//play, 依計畫發出各段; 其後觸發Ctrl+C之處理
let play = async (child) => {
    for (let p of plan) {
        if (p.wait) {
            await sleep(p.wait)
        }
        if (Number.isFinite(p.at)) {
            clock = p.at
        }
        ;(p.err ? child.stderr : child.stdout).emit('data', Buffer.from(p.text))
    }
    for (let i = 0; i < (end.sigints || 1); i++) {
        setImmediate(() => process.emit('SIGINT'))
    }
}

cp.spawn = () => {
    if (useClock) {
        let base = Date.now()
        Date.now = () => base + clock
    }
    if (end.holdTimer) {
        let real = globalThis.setTimeout
        globalThis.setTimeout = (fn, ms, ...a) => {
            if (!(ms >= 1000)) {
                return real(fn, ms, ...a)
            }
            console.log(`[child] timer ${ms}`)
            return null
        }
    }
    let child = new EventEmitter()
    child.stdout = new EventEmitter()
    child.stderr = new EventEmitter()
    child.kill = () => {
        console.log('[child] killed')
        if (end.killThrow) {
            throw new Error('stub kill error SECRET99')
        }
        setImmediate(() => {
            if (end.late) {
                clock = Number.isFinite(end.lateAt) ? end.lateAt : clock
                child.stdout.emit('data', Buffer.from(end.late))
            }
            if (!end.noClose) {
                child.emit('close', null, 'SIGTERM')
            }
        })
        return true
    }

    //recScp於spawn回傳後同步登記stdout與SIGINT之監聽, 故於下一輪事件迴圈才發出
    setImmediate(() => {
        play(child)
    })
    return child
}
syncBuiltinESMExports() //recScp以具名匯入取spawn

//看門狗: 防懸置之上限, 正常流程由被測之process.exit結束
setTimeout(() => {
    process.exit(99)
}, 20000)

let recScp = (await import('../../src/recScp.mjs')).default
recScp(process.argv[2])
