//測試用子行程: 以假錄製行程(只有事件, 不啟動AutoHotkey或任何外部程式)取代cp.spawn後呼叫recScp(argv[2]),
//依argv[3](JSON)之計畫逐段於假行程之標準輸出發出文字(模擬串流被任意切分), 全部發完後觸發Ctrl+C之處理(process.emit('SIGINT')),
//被測之處理寫出腳本檔並以process.exit結束本行程, 其離開碼、stderr與檔案由呼叫端(unit-recScpChunks)斷言
//計畫為[{ text, wait }]: 每項先等wait毫秒(預設0)再發出text(以Buffer, 同真實之串流資料); 執行檔取得之環境變數(W_BIN_*)由呼叫端給定(本機鏡像, 不連網)
import cp from 'child_process'
import { EventEmitter } from 'events'
import { syncBuiltinESMExports } from 'module'


let plan = JSON.parse(process.argv[3])

let sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

//play, 依計畫發出各段; 其後觸發Ctrl+C之處理
let play = async (child) => {
    for (let p of plan) {
        if (p.wait) {
            await sleep(p.wait)
        }
        child.stdout.emit('data', Buffer.from(p.text))
    }
    setImmediate(() => process.emit('SIGINT'))
}

cp.spawn = () => {
    let child = new EventEmitter()
    child.stdout = new EventEmitter()
    child.stderr = new EventEmitter()
    child.kill = () => true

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
