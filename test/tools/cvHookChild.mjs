//測試用子行程: 以替身取代@techstark/opencv-js(模組物件, 尚未初始化), 由本檔決定初始化完成之時刻, 印出一列JSON{ called, thrown, first, later }供呼叫端(unit-compareImage)斷言
//  argv[2]、argv[3]為目標圖與畫面圖之路徑; argv[4]為使用端先掛於模組之onRuntimeInitialized: 'ok'者正常返回, 'throw'者拋錯, 'none'者沒有掛
//  called為使用端所掛者被呼叫之次數; thrown為觸發初始化完成時向外拋出者: 'none'、'same'(即使用端所拋之同一個錯誤物件)或'other'
//  first為初始化完成前即已呼叫之2次比對、later為其後再呼叫之1次比對, 皆為'x,y'、錯誤訊息或'timeout'(看門狗5秒內未結束; 正常為數十毫秒)
//替身於初始化完成時才以真正之模組為原型, 其後比對照常執行
import { registerHooks } from 'module'
import realCv from '@techstark/opencv-js'


let [fpTar, fpScreen, mode] = process.argv.slice(2)

let limit = (pm) => Promise.race([pm, new Promise((resolve) => setTimeout(() => resolve('timeout'), 5000))])

//真正之模組先行初始化, 供替身其後使用
if (!realCv.Mat) {
    await new Promise((resolve) => {
        realCv.onRuntimeInitialized = resolve
    })
}

let called = 0
let errUser = new Error('stub hook error')
let hook = {
    ok: () => {
        called += 1
    },
    throw: () => {
        called += 1
        throw errUser
    },
}[mode]
let stub = {}
if (hook) {
    stub.onRuntimeInitialized = hook
}
globalThis.stubCv = stub
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === '@techstark/opencv-js') {
            return { url: 'data:text/javascript,export default globalThis.stubCv', format: 'module', shortCircuit: true }
        }
        return nextResolve(specifier, context)
    },
})
let compare = (await import('../../src/compare.mjs')).default

let run = () => limit(compare.calcSimilarity(fpTar, fpScreen, 1).then((r) => `${r.x},${r.y}`, (err) => err.message))
let pms = [run(), run()]

//等被測物掛上其回調(以事件迴圈輪詢, 次數為防懸置之上限)
for (let i = 0; i < 100000 && stub.onRuntimeInitialized === hook; i++) {
    await new Promise((resolve) => setImmediate(resolve))
}

Object.setPrototypeOf(stub, realCv)
let thrown = 'none'
try {
    stub.onRuntimeInitialized()
}
catch (err) {
    thrown = err === errUser ? 'same' : 'other'
}

let first = await Promise.all(pms)
let later = await run()

process.stdout.write(`${JSON.stringify({ called, thrown, first, later })}\n`, () => process.exit(0))
