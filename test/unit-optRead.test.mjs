import assert from 'assert'
import path from 'path'
import fs from 'fs'
import sharp from 'sharp'
import { mock } from 'node:test'
import sc from '../src/screen.mjs'
import mk from '../src/mousekey.mjs'
import ckPic from '../src/ckPic.mjs'
import ckPics from '../src/ckPics.mjs'
import waitPics from '../src/waitPics.mjs'
import runScp from '../src/runScp.mjs'
import { testDir, imgsDir, ensureImages } from './tools/helper.mjs'
import { makeRecorder, flush } from './tools/traceRecorder.mjs'
import { rmTree } from './tools/rmTree.mjs'

//waitPics與runScp之opt讀取(主控跨套件規格dspec〈輸入參數之檢測機制〉V4: 只讀一般物件之自有屬性、V11: 每鍵只讀一次且debug與funLog於全部業務鍵之後讀、
//K3: 計時毫秒非預期之輸入取預設): onTrace只收opt自有之鍵(不讀繼承之鍵)且於numMax、timeDelay之後讀, 讀取拋錯之opt或鍵視為未給而非拋原生錯誤;
//螢幕截圖(sc.screenSave)與滑鼠(mk.mouseClick)以測試替身供給/記錄, 影像比對走真實實作; 不需桌面、瀏覽器與執行檔

describe('waitPics與runScp之opt讀取', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'optRead')
    let picDir = path.join(dir, 'pic')
    let tmpDir = path.join(dir, 'tmp')
    let orig = { screenSave: sc.screenSave, mouseClick: mk.mouseClick }
    let screenAbsent = null //不含目標圖
    let nShot = 0
    let clicks = []

    let optBase = (more) => ({ fdTar: picDir, fdTmp: tmpDir, x: 0, y: 0, width: 400, height: 240, threshold: 0.9, numMax: 1, withClick: false, timeDelay: 1, ...more })
    let errOf = (fn) => Promise.resolve().then(fn).then(() => null, (e) => e)
    let revoked = () => {
        let r = Proxy.revocable({}, {})
        r.revoke()
        return r.proxy
    }
    //withGetter, 以存取器給定一個鍵之opt(取值時呼叫fn)
    let withGetter = (more, key, fn) => {
        let o = optBase(more)
        Object.defineProperty(o, key, { get: fn, enumerable: true, configurable: true })
        return o
    }
    //withProtoOnTrace, 於Object.prototype暫時加上onTrace(模擬繼承而來之鍵), 執行fn後移除
    let withProtoOnTrace = async (cb, fn) => {
        // eslint-disable-next-line no-extend-native
        Object.defineProperty(Object.prototype, 'onTrace', { value: cb, writable: true, configurable: true, enumerable: false })
        try {
            return await fn()
        }
        finally {
            delete Object.prototype.onTrace
        }
    }

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(picDir, { recursive: true })
        fs.mkdirSync(tmpDir, { recursive: true })
        fs.copyFileSync(path.join(imgsDir, 'target.png'), path.join(picDir, 'target.png'))
        screenAbsent = await sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
            .composite([{ input: path.join(imgsDir, 'btn_c.png'), left: 120, top: 70 }]).png().toBuffer()
        sc.screenSave = async (x, y, width, height, fp) => {
            nShot++
            fs.writeFileSync(fp, screenAbsent)
            return screenAbsent
        }
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
        }
        //確認影像比對(opencv)已載入, 假時鐘期間不得首次載入
        await waitPics('target', optBase())
    })

    after(function () {
        sc.screenSave = orig.screenSave
        mk.mouseClick = orig.mouseClick
        mock.timers.reset()
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        nShot = 0
        clicks = []
    })

    describe('waitPics', function () {

        //waitDelay, 以假時鐘跑兩輪皆失敗之waitPics, 回傳兩輪之間實際用於等待之timeDelay(由'wait'事件取得)
        let waitDelay = async (v) => {
            let rec = makeRecorder()
            mock.timers.enable({ apis: ['setTimeout'] })
            try {
                let pm = waitPics('target', optBase({ numMax: 2, timeDelay: v, onTrace: rec.onTrace }))
                await rec.wait((e) => e.type === 'wait')
                await flush()
                mock.timers.runAll()
                assert.strictEqual(await pm, false)
                return rec.events.find((e) => e.type === 'wait').timeDelay
            }
            finally {
                mock.timers.reset()
            }
        }

        it('timeDelay: 有效數字(0~2147483647, 數字字串可帶空白與小數)取轉換後之值, -0取0; 非預期之輸入(含未給、null)取預設1500, 不拋錯', async function () {
            //spec K3、K4: 給了而非其種類者視為未給(取預設); 一經判為數字即用轉換後之值
            let good = [[7, 7], ['7', 7], [' 7 ', 7], [0, 0], [-0, 0], ['-0', 0], [0.5, 0.5], ['0.5', 0.5], ['+5', 5], ['.5', 0.5], [1e3, 1000], ['1e3', 1000], [2147483647, 2147483647]]
            for (let [v, want] of good) {
                let got = await waitDelay(v)
                assert.ok(Object.is(got, want), `timeDelay=${Object.is(v, -0) ? '-0' : String(v)}: got ${Object.is(got, -0) ? '-0' : got}`)
            }
            //K3: 2147483648(超出setTimeout上限)、負數、Infinity、非數字字串、布林、物件、陣列、BigInt、函數、十六進位字串、空白字串皆視為未給
            // eslint-disable-next-line no-new-wrappers
            let bad = [undefined, null, '', ' ', 'abc', 'Infinity', Infinity, -Infinity, NaN, -1, '-1', 2147483648, true, false, {}, [], [5], 10n, () => 5, '0x10', new Number(5)]
            for (let v of bad) {
                let got = await waitDelay(v)
                assert.strictEqual(got, 1500, `timeDelay=${typeof v}:${typeof v === 'bigint' || typeof v === 'function' ? typeof v : String(v)}`)
            }
        })

        it('opt為已撤銷之Proxy: 以固定詞彙拒絕(原為原生TypeError), 先於任何截圖; names無效時仍以names之訊息先拒絕', async function () {
            //spec V4: 判型即拋錯之opt視為不可讀, 嚴格鍵(numMax)拒絕'invalid opt: must be a readable object'; 先names後opt之順序不變
            let err = await errOf(() => waitPics('target', revoked()))
            assert.ok(err)
            assert.strictEqual(err.message, 'invalid opt: must be a readable object')
            assert.ok(!(err instanceof TypeError))
            let err2 = await errOf(() => waitPics('', revoked()))
            assert.strictEqual(err2 && err2.message, 'invalid names[0]: must be a non-empty string')
            assert.strictEqual(nShot, 0)
        })

        it('非一般物件之opt(字串、數字、陣列、函數、Map、類別實例): 先names後opt之拒絕順序不變, 先於任何截圖', async function () {
            class Carry {
                constructor() {
                    this.numMax = 1
                    this.onTrace = () => {}
                }
            }
            for (let [label, v] of [['string', 'abc'], ['number', 5], ['array', []], ['function', () => {}], ['map', new Map()], ['class instance', new Carry()], ['proto plain', Object.create({ numMax: 1 })]]) {
                let e1 = await errOf(() => waitPics('target', v))
                assert.strictEqual(e1 && e1.message, 'invalid opt: must be a readable object', label)
                let e2 = await errOf(() => waitPics(['a/b'], v))
                assert.ok(e2 && /^invalid names\[0\]/.test(e2.message), `${label}: ${e2 && e2.message}`)
            }
            assert.strictEqual(nShot, 0)
        })

        it('onTrace之存取器拋錯: 視為未給(不拋原生錯誤, 不呼叫回調), 輪詢照常; timeDelay之存取器拋錯取預設', async function () {
            let hit = 0
            let r = await waitPics('target', withGetter({}, 'onTrace', () => {
                hit++
                throw new Error('getter onTrace')
            }))
            assert.strictEqual(r, false)
            assert.strictEqual(hit, 1, '存取器只被讀取一次')
            assert.strictEqual(nShot, 1)
            //timeDelay之存取器拋錯 → 預設1500(以'wait'事件確認)
            let rec = makeRecorder()
            mock.timers.enable({ apis: ['setTimeout'] })
            try {
                let pm = waitPics('target', withGetter({ numMax: 2, onTrace: rec.onTrace }, 'timeDelay', () => {
                    throw new Error('getter timeDelay')
                }))
                await rec.wait((e) => e.type === 'wait')
                await flush()
                mock.timers.runAll()
                assert.strictEqual(await pm, false)
                assert.strictEqual(rec.events.find((e) => e.type === 'wait').timeDelay, 1500)
            }
            finally {
                mock.timers.reset()
            }
        })

        it('onTrace只收opt自有之鍵: Object.prototype上之onTrace不被呼叫(原getTrace讀整個opt而讀到繼承之鍵); 自有者照常', async function () {
            let inherited = makeRecorder()
            let r = await withProtoOnTrace(inherited.onTrace, () => waitPics('target', optBase()))
            assert.strictEqual(r, false)
            assert.deepStrictEqual(inherited.events, [], '繼承之onTrace不得被呼叫')
            //自有者照常(前提: 回調確實會收到事件)
            let own = makeRecorder()
            await withProtoOnTrace(inherited.onTrace, () => waitPics('target', optBase({ onTrace: own.onTrace })))
            assert.deepStrictEqual(own.types(), ['round', 'check', 'giveUp'])
            assert.deepStrictEqual(inherited.events, [], '自有者存在時繼承者亦不被呼叫')
        })

        it('鍵之讀取順序(V11): numMax、timeDelay、ckPic之各鍵、onTrace依序各讀一次, 其後才讀debug(funLog僅debug為true時才讀); 輪詢期間不再讀取', async function () {
            let order = []
            let opt = new Proxy(optBase(), {
                getOwnPropertyDescriptor(t, k) {
                    order.push(k)
                    return Reflect.getOwnPropertyDescriptor(t, k)
                },
            })
            assert.strictEqual(await waitPics('target', opt), false)
            //spec: 選項於入口取一次快照, 各輪不再讀呼叫端之opt; 故全程之讀取即為入口之一次
            assert.deepStrictEqual(order, [
                'numMax', 'timeDelay',
                'threshold', 'withClick', 'withDrag', 'fdTmp', 'fdTar', 'modeCompare', 'x', 'y', 'width', 'height', 'dx', 'dy', 'dx1', 'dy1', 'dx2', 'dy2',
                'onTrace', 'debug',
            ])
        })
    })

    describe('ckPic、ckPics', function () {

        it('鍵之讀取順序(V11): ckPic之各鍵依序各讀一次, 其後才讀debug; ckPics於入口讀一次, 其後各張圖不再讀取', async function () {
            let keys = ['threshold', 'withClick', 'withDrag', 'fdTmp', 'fdTar', 'modeCompare', 'x', 'y', 'width', 'height', 'dx', 'dy', 'dx1', 'dy1', 'dx2', 'dy2', 'debug']
            for (let fn of [(opt) => ckPic('target', opt), (opt) => ckPics(['target', 'target'], opt)]) {
                let order = []
                let opt = new Proxy(optBase(), {
                    getOwnPropertyDescriptor(t, k) {
                        order.push(k)
                        return Reflect.getOwnPropertyDescriptor(t, k)
                    },
                })
                assert.strictEqual(await fn(opt), false)
                assert.deepStrictEqual(order, keys)
            }
        })
    })

    describe('runScp', function () {

        let writeScript = (text) => {
            let fp = path.join(dir, 'script.json')
            fs.writeFileSync(fp, text)
            return fp
        }

        it('onTrace只收opt自有之一般物件之鍵: 類別實例(自有或原型上之onTrace)、Object.prototype上之onTrace不被呼叫; 自有者照常', async function () {
            let fp = writeScript('{ steps: [{ x: 1, y: 2 }] }')
            //自有(一般物件): 照常
            let own = makeRecorder()
            await runScp(fp, { onTrace: own.onTrace })
            assert.deepStrictEqual(own.types(), ['start', 'step', 'repeat', 'finish'])
            //spec V4: 非一般物件(類別實例)之鍵視為未給, 不論其onTrace在自身或在原型; 本入口無嚴格鍵, 不拒絕, 腳本照常執行
            let rec = makeRecorder()
            class Own {
                constructor() {
                    this.onTrace = rec.onTrace
                }
            }
            class Proto {
                onTrace(e) {
                    rec.onTrace(e)
                }
            }
            for (let opt of [new Own(), new Proto()]) {
                clicks = []
                await runScp(fp, opt)
                assert.deepStrictEqual(clicks, [[1, 2]], '腳本照常執行')
            }
            assert.deepStrictEqual(rec.events, [], '類別實例之onTrace不得被呼叫')
            //Object.prototype上之onTrace(繼承之鍵)不被呼叫
            let inherited = makeRecorder()
            clicks = []
            await withProtoOnTrace(inherited.onTrace, () => runScp(fp, {}))
            assert.deepStrictEqual(clicks, [[1, 2]])
            assert.deepStrictEqual(inherited.events, [])
        })

        it('onTrace之存取器拋錯、opt為已撤銷之Proxy: 視為未給(不拋原生錯誤), 腳本照常執行; 存取器只被讀取一次', async function () {
            let fp = writeScript('{ steps: [{ x: 3, y: 4 }] }')
            let hit = 0
            let opt = {}
            Object.defineProperty(opt, 'onTrace', {
                get() {
                    hit++
                    throw new Error('getter onTrace')
                },
                enumerable: true,
                configurable: true,
            })
            await runScp(fp, opt)
            assert.strictEqual(hit, 1)
            assert.deepStrictEqual(clicks, [[3, 4]])
            //spec V4: 已撤銷之Proxy為不可讀之opt, 一般之鍵視為未給
            clicks = []
            let err = await errOf(() => runScp(fp, revoked()))
            assert.strictEqual(err, null, err && err.message)
            assert.deepStrictEqual(clicks, [[3, 4]])
        })

        it('鍵之讀取順序(V11): onTrace讀一次, 其後才讀debug', async function () {
            let fp = writeScript('{ steps: [] }')
            let order = []
            let opt = new Proxy({}, {
                getOwnPropertyDescriptor(t, k) {
                    order.push(k)
                    return Reflect.getOwnPropertyDescriptor(t, k)
                },
            })
            await runScp(fp, opt)
            assert.deepStrictEqual(order, ['onTrace', 'debug'])
        })

        it('未給、null、非物件之opt: 不拋錯, 腳本照常執行(本入口無嚴格鍵)', async function () {
            let fp = writeScript('{ steps: [{ x: 5, y: 6 }] }')
            for (let v of [undefined, null, 'abc', 5, [], () => {}, new Map()]) {
                clicks = []
                await runScp(fp, v)
                assert.deepStrictEqual(clicks, [[5, 6]], String(typeof v))
            }
        })
    })
})
