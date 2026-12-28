//測試用子行程: OpenCV尚未初始化(冷啟動)時並行呼叫compare之比對數次, 印出一列JSON{ cold, prev, hooks, state, done, errs }供呼叫端(unit-compareImage)斷言
//  argv[2]、argv[3]為目標圖與畫面圖之路徑, argv[4]為並行數
//  cold為呼叫前確實尚未初始化(夾具前提); prev為使用端先掛於模組之onRuntimeInitialized被呼叫之次數; hooks為其後onRuntimeInitialized被改掛之次數(各呼叫共用同一次等待者為1)
//  state為'all'(全部結束)或'timeout'(看門狗15秒內未全部結束; 正常約1秒內完成)
import cvModule from '@techstark/opencv-js'
import compare from '../../src/compare.mjs'


let [fpTar, fpScreen, num] = process.argv.slice(2)

let cold = !(cvModule instanceof Promise) && !cvModule.Mat
let prev = 0
let hook = () => {
    prev += 1
}
let hooks = 0
Object.defineProperty(cvModule, 'onRuntimeInitialized', {
    configurable: true,
    enumerable: true,
    get: () => hook,
    set: (f) => {
        hooks += 1
        hook = f
    },
})

let done = 0
let errs = []
let pms = []
for (let i = 0; i < Number(num); i++) {
    pms.push(compare.calcSimilarity(fpTar, fpScreen, 1).then((r) => {
        if (r.x === 120 && r.y === 70) {
            done += 1
        }
    }, (err) => {
        errs.push(err.message)
    }))
}

let state = await Promise.race([
    Promise.all(pms).then(() => 'all'),
    new Promise((resolve) => setTimeout(() => resolve('timeout'), 15000)),
])

process.stdout.write(`${JSON.stringify({ cold, prev, hooks, state, done, errs })}\n`, () => process.exit(0))
