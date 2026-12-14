import assert from 'assert'
import path from 'path'
import fs from 'fs'
import { mock } from 'node:test'
import mk from '../src/mousekey.mjs'
import runScp from '../src/runScp.mjs'
import { testDir } from './tools/helper.mjs'
import { makeRecorder, flush } from './tools/traceRecorder.mjs'
import { rmTree } from './tools/rmTree.mjs'

//runScp之步驟、步間延時、重複與opt.onTrace: 滑鼠(mk.mouseClick)以測試替身記錄, 腳本解析與步驟排程走真實實作;
//以onTrace事件(而非固定延時)同步, 延遲長短(腳本之delay)為規格者以假時鐘驗證; 不需桌面與執行檔
describe('runScp - onTrace', function () {
    this.timeout(30000)

    let dir = path.join(testDir, '_tmp', 'runScpTrace')
    let orig = { mouseClick: mk.mouseClick }
    let clicks = []
    let failAt = 0 //第幾次點擊(從1起)拋錯, 0為不拋
    let seq = 0

    //寫腳本檔, 回傳路徑
    let writeScript = (obj) => {
        seq++
        let fp = path.join(dir, `script${seq}.json`)
        fs.writeFileSync(fp, JSON.stringify(obj))
        return fp
    }

    before(function () {
        rmTree(dir)
        fs.mkdirSync(dir, { recursive: true })
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
            if (failAt > 0 && clicks.length === failAt) {
                throw new Error('click failed')
            }
        }
    })

    after(function () {
        mk.mouseClick = orig.mouseClick
        mock.timers.reset()
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        clicks = []
        failAt = 0
    })

    it('無延時之兩步驟: start -> step -> step -> repeat -> finish, 依序點擊座標', async function () {
        let rec = makeRecorder()
        await runScp(writeScript({ repeat: 1, steps: [{ x: 10, y: 20 }, { x: 30, y: 40 }] }), { onTrace: rec.onTrace })

        //spec: 依腳本步驟順序點擊座標, 全部執行完畢才結束
        assert.deepStrictEqual(rec.types(), ['start', 'step', 'step', 'repeat', 'finish'])
        assert.deepStrictEqual({ ...rec.events[0] }, { type: 'start', nSp: 1 })
        assert.deepStrictEqual({ ...rec.events[1] }, { type: 'step', sp: 1, rp: 1, step: 1, x: 10, y: 20 })
        assert.deepStrictEqual({ ...rec.events[2] }, { type: 'step', sp: 1, rp: 1, step: 2, x: 30, y: 40 })
        assert.deepStrictEqual({ ...rec.events[3] }, { type: 'repeat', sp: 1, rp: 1 })
        assert.deepStrictEqual(clicks, [[10, 20], [30, 40]])
    })

    it('進度輸出: 各點擊印出「sp(第幾個/共幾個) rp(...) step(...) clicking at (x, y)」, 共幾個為腳本物件數量(兩個腳本物件為2)', async function () {
        let fp = writeScript([{ steps: [{ x: 1, y: 2 }] }, { steps: [{ x: 3, y: 4 }] }])

        let lines = []
        let m = mock.method(console, 'log', (...a) => {
            lines.push(a.join(' '))
        })
        try {
            await runScp(fp)
        }
        finally {
            m.mock.restore()
        }

        //spec: 進度行以腳本物件之序號與總數定位(使用者據此判讀執行到哪一個腳本)
        assert.deepStrictEqual(lines.filter((s) => s.includes('clicking at')), [
            'sp(1/2) rp(1/1) step(1/1) clicking at (1, 2)',
            'sp(2/2) rp(1/1) step(1/1) clicking at (3, 4)',
        ])
        assert.deepStrictEqual(clicks, [[1, 2], [3, 4]])
    })

    it('步間延時: 點擊後stepWait(ms), 假時鐘推進ms-1毫秒仍不點擊下一步, 再推進1毫秒才點擊', async function () {
        let rec = makeRecorder()
        let fp = writeScript({ repeat: 1, steps: [{ x: 1, y: 2, delay: 3000 }, { x: 3, y: 4 }] })

        mock.timers.enable({ apis: ['setTimeout'] })
        try {
            let pm = runScp(fp, { onTrace: rec.onTrace })
            await rec.wait((e) => e.type === 'stepWait')
            await flush() //stepWait事件後同步排入delay計時器, 讓出一次確保已排入

            //spec: 腳本步驟之delay為點擊後等待毫秒數, 等滿才執行下一步
            assert.deepStrictEqual({ ...rec.events.find((e) => e.type === 'stepWait') }, { type: 'stepWait', sp: 1, rp: 1, step: 1, ms: 3000 })
            mock.timers.tick(2999)
            await flush()
            assert.strictEqual(rec.events.filter((e) => e.type === 'step').length, 1, '延時未滿不得執行下一步')
            assert.deepStrictEqual(clicks, [[1, 2]])

            mock.timers.tick(1)
            await pm
            assert.deepStrictEqual(clicks, [[1, 2], [3, 4]])
            assert.deepStrictEqual(rec.types(), ['start', 'step', 'stepWait', 'step', 'repeat', 'finish'])
        }
        finally {
            mock.timers.reset()
        }
    })

    it('重複與重複延時: 每次重複完成後repeatWait(ms)(含最後一次), 假時鐘推進滿才進入下一次重複', async function () {
        let rec = makeRecorder()
        let fp = writeScript({ repeat: 2, delay: 4000, steps: [{ x: 5, y: 6 }] })

        mock.timers.enable({ apis: ['setTimeout'] })
        try {
            let pm = runScp(fp, { onTrace: rec.onTrace })
            await rec.wait((e) => e.type === 'repeatWait')
            await flush()
            assert.deepStrictEqual({ ...rec.events.find((e) => e.type === 'repeatWait') }, { type: 'repeatWait', sp: 1, rp: 1, ms: 4000 })

            mock.timers.tick(3999)
            await flush()
            assert.strictEqual(rec.events.filter((e) => e.type === 'repeat').length, 0, '重複延時未滿不得完成該次重複')
            assert.deepStrictEqual(clicks, [[5, 6]])

            mock.timers.tick(1)
            await rec.wait((e) => e.type === 'repeatWait', 0, 2)
            await flush()
            mock.timers.tick(4000)
            await pm

            assert.deepStrictEqual(rec.types(), ['start', 'step', 'repeatWait', 'repeat', 'step', 'repeatWait', 'repeat', 'finish'])
            assert.deepStrictEqual(rec.events.filter((e) => e.type === 'step').map((e) => e.rp), [1, 2])
            assert.deepStrictEqual(clicks, [[5, 6], [5, 6]])
        }
        finally {
            mock.timers.reset()
        }
    })

    it('多個腳本物件: sp依序從1起算, 各自之repeat獨立', async function () {
        let rec = makeRecorder()
        await runScp(writeScript([{ steps: [{ x: 1, y: 1 }] }, { repeat: 2, steps: [{ x: 2, y: 2 }] }]), { onTrace: rec.onTrace })

        assert.deepStrictEqual({ ...rec.events[0] }, { type: 'start', nSp: 2 })
        assert.deepStrictEqual(rec.events.filter((e) => e.type === 'step').map((e) => [e.sp, e.rp, e.step]), [[1, 1, 1], [2, 1, 1], [2, 2, 1]])
        assert.deepStrictEqual(clicks, [[1, 1], [2, 2], [2, 2]])
    })

    it('腳本無內容: 空陣列只發empty不執行; 步驟為空只發start與finish', async function () {
        let rec = makeRecorder()
        await runScp(writeScript([]), { onTrace: rec.onTrace })
        assert.deepStrictEqual(rec.types(), ['empty'])
        assert.deepStrictEqual(clicks, [])

        let rec2 = makeRecorder()
        await runScp(writeScript({ steps: [] }), { onTrace: rec2.onTrace })
        assert.deepStrictEqual(rec2.types(), ['start', 'finish'])
        assert.deepStrictEqual(clicks, [])
    })

    it('腳本陣列之元素須為一般物件: [null]、[null,null]、[1]、[[]]、[\'a\']等拒絕(訊息以序號定位), 不發任何事件、不點擊; 全部檢測完才開始點擊(MK6、dspec A1)', async function () {
        //spec A1: 陣列元素依宣告之種類逐一檢測; 修前isearr把[null]當空陣列而靜默略過、[null,null]卻通過並空跑, 兩者結果不一致且皆未報錯
        for (let [label, v, message] of [
            ['[null]', [null], 'invalid script[0]: must be an object'],
            ['[null,null]', [null, null], 'invalid script[0]: must be an object'],
            ['[1]', [1], 'invalid script[0]: must be an object'],
            ['[true]', [true], 'invalid script[0]: must be an object'],
            ['[[]]', [[]], 'invalid script[0]: must be an object'],
            ['[[1]]', [[{ steps: [{ x: 1, y: 1 }] }]], 'invalid script[0]: must be an object'],
            ['[\'a\']', ['a'], 'invalid script[0]: must be an object'],
            ['[\'\']', [''], 'invalid script[0]: must be an object'],
            ['valid then null(先檢測完才點擊, 故不得點擊第1個)', [{ steps: [{ x: 1, y: 1 }] }, null], 'invalid script[1]: must be an object'],
            ['valid then array', [{ steps: [{ x: 1, y: 1 }] }, [{ x: 2, y: 2 }]], 'invalid script[1]: must be an object'],
            ['valid, valid, string', [{ steps: [{ x: 1, y: 1 }] }, { steps: [{ x: 2, y: 2 }] }, 'x'], 'invalid script[2]: must be an object'],
        ]) {
            let rec = makeRecorder()
            await assert.rejects(() => runScp(writeScript(v), { onTrace: rec.onTrace }), { message }, label)
            assert.deepStrictEqual(rec.types(), [], `${label}: 不得發start或其他事件`)
            assert.deepStrictEqual(clicks, [], `${label}: 不得點擊`)
        }
        //K9: 訊息不含給定值
        let err = await runScp(writeScript(['SECRET99'])).then(() => null, (e) => e)
        assert.ok(err instanceof Error && !err.message.includes('SECRET99'), '訊息不得含給定值')
    })

    it('腳本無內容(正向對照): 空陣列為明載之合法空腳本, 只發empty, 不拒絕、不點擊', async function () {
        //spec A1: 空陣列之結果須宣告(JSDoc: 空陣列為無內容); 頂層為陣列者仍照舊
        let rec = makeRecorder()
        await runScp(writeScript([]), { onTrace: rec.onTrace })
        assert.deepStrictEqual(rec.types(), ['empty'])
        assert.deepStrictEqual(clicks, [])
    })

    it('腳本頂層非陣列非物件(null、數字、字串、布林)拒絕, 不再印無內容而靜默返回(MK11、dspec A1、K2)', async function () {
        //spec A1: 資料陣列(此處為腳本檔之內容)須Array.isArray, 單一腳本物件為其明載之簡寫; 其餘為無效輸入, 內容錯誤(如檔案寫成42、"abc")不得與「無內容」混為一談
        for (let [label, v] of [['null', null], ['0', 0], ['42', 42], ['空字串', ''], ['字串', 'SECRET99'], ['true', true], ['false', false]]) {
            let rec = makeRecorder()
            await assert.rejects(() => runScp(writeScript(v), { onTrace: rec.onTrace }), (err) => {
                assert.strictEqual(err.message, 'invalid script: must be an object or an array of objects', label)
                assert.ok(!err.message.includes('SECRET99'), '訊息不得含給定值')
                return true
            }, label)
            assert.deepStrictEqual(rec.types(), [], `${label}: 不得發empty或其他事件`)
        }
        assert.deepStrictEqual(clicks, [])
    })

    it('steps給了而非陣列拒絕(物件、字串、數字、布林), 先於任何點擊, 訊息以序號定位(MK12、dspec K3例外、A1)', async function () {
        //spec: steps決定是否點擊與點在何處(安全相關之鍵, K3例外), 給了而無效即拒絕; 原視為空陣列而靜默略過(如把單一步驟寫成物件{x,y}, 腳本照常「完成」卻一次也沒點)
        for (let [label, v] of [['物件', { x: 1, y: 2 }], ['空物件', {}], ['字串', 'SECRET99'], ['空字串', ''], ['數字', 5], ['0', 0], ['true', true], ['false', false]]) {
            let rec = makeRecorder()
            await assert.rejects(() => runScp(writeScript({ steps: v }), { onTrace: rec.onTrace }), (err) => {
                assert.strictEqual(err.message, 'invalid script[0].steps: must be an array', label)
                assert.ok(!err.message.includes('SECRET99'), '訊息不得含給定值')
                return true
            }, label)
            assert.deepStrictEqual(rec.types(), [], `${label}: 不得發start或其他事件`)
        }
        //位置為第2個腳本物件時, 第1個之步驟亦不點擊(全部檢測完才開始)
        let rec2 = makeRecorder()
        await assert.rejects(() => runScp(writeScript([{ steps: [{ x: 1, y: 1 }] }, { steps: { x: 2, y: 2 } }]), { onTrace: rec2.onTrace }), { message: 'invalid script[1].steps: must be an array' })
        assert.deepStrictEqual(rec2.types(), [])
        assert.deepStrictEqual(clicks, [])
    })

    it('steps缺鍵、null、空陣列(正向對照): 視為無步驟, 不拒絕、不點擊(K3: 未給/null取預設)', async function () {
        for (let [label, sp] of [['缺鍵', {}], ['null', { steps: null }], ['空陣列', { steps: [] }]]) {
            let rec = makeRecorder()
            await runScp(writeScript(sp), { onTrace: rec.onTrace })
            assert.deepStrictEqual(rec.types(), ['start', 'finish'], label)
        }
        assert.deepStrictEqual(clicks, [])
    })

    it('任一步驟無效即於任何點擊前拒絕: 第2步x無效時第1步不點擊(MK13、dspec V17: 檢測先於副作用)', async function () {
        //spec V17: 全部檢測先於任何副作用; 實體點擊不可收回, 故不得「點了第1步才發現第2步無效」
        let rec = makeRecorder()
        await assert.rejects(() => runScp(writeScript({ steps: [{ x: 1, y: 2 }, { x: 'SECRET99', y: 3 }] }), { onTrace: rec.onTrace }), (err) => {
            assert.strictEqual(err.message, 'invalid script[0].steps[1].x: must be a safe integer')
            assert.ok(!err.message.includes('SECRET99'), '訊息不得含給定值')
            return true
        })
        assert.deepStrictEqual(clicks, [], '第1步不得點擊')
        assert.deepStrictEqual(rec.types(), [], '不得發start、step或error')

        //y無效、缺鍵、位置在最後一步; 第1個腳本物件之全部步驟亦不點擊
        let cases = [
            ['y無效(最後一步)', { steps: [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 1.5 }] }, 'invalid script[0].steps[2].y: must be a safe integer'],
            ['缺x', { steps: [{ x: 1, y: 1 }, { y: 2 }] }, 'invalid script[0].steps[1].x: must be a safe integer'],
            ['步驟為null', { steps: [{ x: 1, y: 1 }, null] }, 'invalid script[0].steps[1].x: must be a safe integer'],
            ['步驟為數字', { steps: [{ x: 1, y: 1 }, 7] }, 'invalid script[0].steps[1].x: must be a safe integer'],
            ['無限重複之腳本(repeat<0)亦先檢測', { repeat: -1, steps: [{ x: 1, y: 1 }, { x: null, y: 2 }] }, 'invalid script[0].steps[1].x: must be a safe integer'],
            ['repeat為0之腳本亦檢測(不點擊也須有效)', { repeat: 0, steps: [{ x: 'a', y: 2 }] }, 'invalid script[0].steps[0].x: must be a safe integer'],
        ]
        for (let [label, sp, message] of cases) {
            let rec2 = makeRecorder()
            await assert.rejects(() => runScp(writeScript(sp), { onTrace: rec2.onTrace }), { message }, label)
            assert.deepStrictEqual(clicks, [], `${label}: 不得點擊`)
            assert.deepStrictEqual(rec2.types(), [], `${label}: 不得發事件`)
        }

        //跨腳本物件: 第2個腳本物件之步驟無效時, 第1個腳本物件之步驟亦不點擊
        let rec3 = makeRecorder()
        await assert.rejects(() => runScp(writeScript([{ steps: [{ x: 1, y: 1 }] }, { steps: [{ x: 2, y: 2 }, { x: 3, y: 'q' }] }]), { onTrace: rec3.onTrace }), { message: 'invalid script[1].steps[1].y: must be a safe integer' })
        assert.deepStrictEqual(clicks, [])
        assert.deepStrictEqual(rec3.types(), [])
    })

    it('預檢與執行同一判定: 有效步驟(數字字串)取轉換值點擊, delay無效取0(不拒絕)', async function () {
        //spec K4: 預檢之值即使用之值(執行時不另行重新判定); delay非其種類者視為未給(取0), 不屬步驟無效
        let rec = makeRecorder()
        await runScp(writeScript({ steps: [{ x: '5', y: ' -6 ', delay: 'abc' }, { x: 7, y: 8, delay: -1 }] }), { onTrace: rec.onTrace })
        assert.deepStrictEqual(clicks, [[5, -6], [7, 8]])
        assert.deepStrictEqual(rec.types(), ['start', 'step', 'step', 'repeat', 'finish'])
    })

    it('腳本陣列之元素皆為物件(正向對照): 缺steps與空steps之物件不拒絕', async function () {
        let rec = makeRecorder()
        await runScp(writeScript([{}, { steps: [] }, { steps: [{ x: 5, y: 6 }] }]), { onTrace: rec.onTrace })
        assert.deepStrictEqual(rec.types(), ['start', 'step', 'repeat', 'finish'])
        assert.deepStrictEqual(clicks, [[5, 6]])
    })

    it('座標無效(x或y非整數): 拋錯, 於任何事件與點擊之前拒絕(不發start、error)', async function () {
        let rec = makeRecorder()
        //spec dspec K9、V19: 訊息以腳本與步驟之序號定位, 不回顯給定值; V17: 檢測先於副作用(原於執行到該步才拋, 先發start、error)
        await assert.rejects(() => runScp(writeScript({ steps: [{ x: 'a', y: 1 }] }), { onTrace: rec.onTrace }), { message: 'invalid script[0].steps[0].x: must be a safe integer' })
        assert.deepStrictEqual(rec.types(), [])

        let rec2 = makeRecorder()
        await assert.rejects(() => runScp(writeScript({ steps: [{ x: 1, y: 1.5 }] }), { onTrace: rec2.onTrace }), { message: 'invalid script[0].steps[0].y: must be a safe integer' })
        assert.deepStrictEqual(rec2.types(), [])
        assert.deepStrictEqual(clicks, [])
    })

    it('點擊拋錯: 原樣向外拋出, 先發error事件(帶出錯之步驟), 不發finish', async function () {
        failAt = 2
        let rec = makeRecorder()
        await assert.rejects(() => runScp(writeScript({ steps: [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }] }), { onTrace: rec.onTrace }), /click failed/)

        assert.deepStrictEqual(rec.types(), ['start', 'step', 'step', 'error'])
        assert.deepStrictEqual({ ...rec.events[3] }, { type: 'error', sp: 1, rp: 1, step: 2 })
        assert.deepStrictEqual(clicks, [[1, 1], [2, 2]], '出錯後不再執行後續步驟')
    })

    it('無限重複(repeat<0): rp持續累計直到步驟拋錯才結束', async function () {
        failAt = 3
        let rec = makeRecorder()
        await assert.rejects(() => runScp(writeScript({ repeat: -1, steps: [{ x: 7, y: 8 }] }), { onTrace: rec.onTrace }), /click failed/)

        assert.deepStrictEqual(rec.types(), ['start', 'step', 'repeat', 'step', 'repeat', 'step', 'error'])
        assert.deepStrictEqual(rec.events.filter((e) => e.type === 'step').map((e) => e.rp), [1, 2, 3])
        assert.deepStrictEqual({ ...rec.events[6] }, { type: 'error', sp: 1, rp: 3, step: 1 })
    })

    describe('未傳回調時行為不變(五種回調)', function () {
        let kinds = {
            '未傳': () => undefined,
            '紀錄器': () => makeRecorder().onTrace,
            '拋錯': () => () => {
                throw new Error('onTrace throws')
            },
            '回傳rejection': () => () => Promise.reject(new Error('onTrace rejects')),
            '非函數': () => 'not a function',
        }
        let script = { repeat: 2, delay: 1, steps: [{ x: 1, y: 2, delay: 1 }, { x: 3, y: 4 }] }

        it('五種回調之結果與點擊皆相同, 且無未處理之rejection', async function () {
            let unhandled = []
            let onUnhandled = (reason) => unhandled.push(reason)
            process.on('unhandledRejection', onUnhandled)
            let outs = {}
            try {
                for (let [k, mkTrace] of Object.entries(kinds)) {
                    clicks = []
                    let tr = mkTrace()
                    let r = await runScp(writeScript(script), tr === undefined ? {} : { onTrace: tr })
                    outs[k] = { r: r === undefined ? 'undefined' : r, clicks: JSON.stringify(clicks) }
                }
                await flush()
                await flush()
            }
            finally {
                process.off('unhandledRejection', onUnhandled)
            }

            //spec: 未傳onTrace時行為同無此功能; 回調拋錯/回傳rejection/非函數皆不影響結果
            let base = outs['未傳']
            assert.deepStrictEqual(base, { r: 'undefined', clicks: '[[1,2],[3,4],[1,2],[3,4]]' })
            for (let [k, o] of Object.entries(outs)) {
                assert.deepStrictEqual(o, base, `回調為${k}時結果須同未傳`)
            }
            assert.deepStrictEqual(unhandled, [], '不得有未處理之rejection')

            //出錯路徑亦同: 回調拋錯時仍向外拋出原錯誤(而非回調之錯誤)
            clicks = []
            failAt = 1
            let onTraceThrows = () => {
                throw new Error('onTrace throws')
            }
            await assert.rejects(() => runScp(writeScript(script), { onTrace: onTraceThrows }), /click failed/)
        })

        it('事件為凍結物件、回調不帶接收者、type固定且其餘欄位為原始值', async function () {
            let thisSeen = []
            let evs = []
            await runScp(writeScript(script), {
                onTrace: function (e) {
                    thisSeen.push(this)
                    evs.push(e)
                },
            })

            assert.ok(evs.length > 0)
            assert.ok(thisSeen.every((t) => t === undefined), '回調之this須為undefined')
            for (let e of evs) {
                assert.ok(Object.isFrozen(e), `${e.type}事件須凍結`)
                assert.ok(['empty', 'start', 'step', 'stepWait', 'repeatWait', 'repeat', 'error', 'finish'].includes(e.type), `未列舉之type: ${e.type}`)
                for (let [k, v] of Object.entries(e)) {
                    if (k !== 'type') {
                        assert.ok(['number', 'string', 'boolean'].includes(typeof v) || v === null, `${e.type}.${k}須為原始值`)
                    }
                }
            }
        })
    })
})
