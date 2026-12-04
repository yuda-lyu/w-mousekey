//測試用子行程: 以假替身檢驗mousekey、screen之init與count、amount之檢測(init只增不減、無法還原, 故不得在mocha行程內做);
//先攔下child_process之execFile與spawn(一律拋錯並記錄), 即使替身未被採用、落到真實路徑, 亦不啟動AutoHotkey或截圖exe、不動滑鼠鍵盤;
//結果以最後一行JSON輸出, 由呼叫端(unit-inputGuard)斷言
import cp from 'child_process'
import path from 'path'
import { syncBuiltinESMExports } from 'module'

let real = []
for (let name of ['execFile', 'spawn']) {
    cp[name] = (prog) => {
        real.push(path.basename(String(prog)))
        throw new Error('inputChild: real process blocked')
    }
}
syncBuiltinESMExports()

let mk = (await import('../../src/mousekey.mjs')).default
let sc = (await import('../../src/screen.mjs')).default

let calls = []
let rec = (tag) => async (action, args) => {
    calls.push([tag, action, args.map((v) => `${typeof v}:${String(v)}`)])
}
let take = () => calls.splice(0)
let errOf = async (f) => {
    try {
        await f()
        return null
    }
    catch (err) {
        return err.message
    }
}
let out = {}

//mk.init之讀取範圍: 繼承屬性與類別原型方法上之替身照舊採用
mk.init(Object.create({ moukey: rec('inherited') }))
await errOf(() => mk.mouseClick(1, 2))
out.mkInherited = take().map((c) => c[0])

class Double {
    moukey(action) {
        calls.push(['proto', action, []])
        return Promise.resolve()
    }
}
mk.init(new Double())
await errOf(() => mk.mouseClick(1, 2))
out.mkProto = take().map((c) => c[0])

//mk.init每鍵只讀一次: 第2次讀取回傳非函數之getter
let nMk = 0
mk.init({
    get moukey() {
        nMk++
        return nMk === 1 ? rec('first') : 'not-a-function'
    },
})
let errMk = await errOf(() => mk.mouseClick(3, 4))
out.mkOnce = { reads: nMk, calls: take().map((c) => c[0]), error: errMk }

//count、amount
mk.init({ moukey: rec('c') })
let values = {
    'undef': undefined,
    'null': null,
    '2': 2,
    '0': 0,
    '\'3\'': '3',
    '\' 4 \'': ' 4 ',
    '\'abc\'': 'abc',
    '\'\'': '',
    'inf': Infinity,
    'nan': NaN,
    '1.5': 1.5,
    '\'1.5\'': '1.5',
    '-1': -1,
    '\'-1\'': '-1',
    'true': true,
    'false': false,
    '\'0x2\'': '0x2',
    '{}': {},
    '2**53': 2 ** 53,
}
out.click = {}
out.scroll = {}
for (let [label, v] of Object.entries(values)) {
    let e1 = await errOf(() => mk.mouseClick(10, 20, 'left', v))
    out.click[label] = { error: e1, args: take().map((c) => c[2]) }
    let e2 = await errOf(() => mk.mouseScroll(10, 20, 'up', v))
    out.scroll[label] = { error: e2, args: take().map((c) => c[2]) }
}
await errOf(() => mk.mouseDblClick(5, 6))
out.dbl = take().map((c) => c[2])

//送出內容: sendChar、sendString、sendCombo
let contents = {
    '\'ab\'': 'ab',
    '\'\'': '',
    '\' \'': ' ',
    '\'undefined\'': 'undefined',
    '5': 5,
    '0': 0,
    '-0': -0,
    '-1.5': -1.5,
    'undef': undefined,
    'null': null,
    'nan': NaN,
    'inf': Infinity,
    'true': true,
    'false': false,
    '{}': {},
    '[]': [],
    '[\'a\']': ['a'],
    'new String': new String('a'), // eslint-disable-line no-new-wrappers
    'bigint': BigInt(1),
    'function': () => 'a',
    'symbol': Symbol('a'),
}
for (let fn of ['sendChar', 'sendString', 'sendCombo']) {
    out[fn] = {}
    for (let [label, v] of Object.entries(contents)) {
        let e = await errOf(() => mk[fn](v))
        out[fn][label] = { error: e, args: take().map((c) => c[2]) }
    }
}

//screen.init: 讀取範圍不變、每鍵只讀一次
let shot = async () => {
    try {
        return String(await sc.screenFull())
    }
    catch (err) {
        return `error: ${err.message}`
    }
}
sc.init(Object.create({ screenshot: async () => Buffer.from('inherited') }))
out.scInherited = await shot()
let nSc = 0
sc.init({
    get screenshot() {
        nSc++
        return nSc === 1 ? async () => Buffer.from('first') : 'not-a-function'
    },
})
out.scOnce = { reads: nSc, shot: await shot() }

out.real = real
process.stdout.write(`\n${JSON.stringify(out)}\n`)
process.exit(0)
