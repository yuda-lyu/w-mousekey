import assert from 'assert'
import cp from 'child_process'
import fs from 'fs'
import path from 'path'
import { mock } from 'node:test'
import mk from '../src/mousekey.mjs'
import runScp from '../src/runScp.mjs'
import { setBinEnv, toolsDir, tmpRoot } from './tools/binEnv.mjs'
import { flush } from './tools/traceRecorder.mjs'
import { rmTree } from './tools/rmTree.mjs'

//recScp對錄製行程標準輸出之解析(串流被任意切分): 錄製腳本每次點擊輸出'Click <x> <y>\'加換行(見bin/zrecord.ahk, 換行為LF或CRLF),
//一次讀取可含多段、一段亦可被切成多次讀取; 格式不符者不得記為座標0. 錄製行程以假行程(只有事件)取代, 不啟動AutoHotkey、不動滑鼠鍵盤、不連網;
//被測之Ctrl+C處理以process.exit結束行程, 故於子行程執行(tools/recScpChunksChild.mjs), 以其寫出之腳本檔、離開碼與stderr斷言
//純解析函數之逐位測試(含任意切分之窮舉)見unit-recParser.test.mjs

describe('recScp之錄製輸出解析(串流切分)', function () {
    this.timeout(60000)

    let dir = path.join(tmpRoot, 'recScpChunks')
    let restoreBin = null

    before(function () {
        rmTree(dir)
        fs.mkdirSync(dir, { recursive: true })
        restoreBin = setBinEnv('recScpChunksBin') //執行檔取自repo bin/之本機鏡像, 不連網
    })
    after(function () {
        if (restoreBin) restoreBin()
        rmTree(dir)
        try {
            fs.rmdirSync(tmpRoot)
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    //run, 以計畫(各段文字與其前之等待毫秒或虛擬時刻)跑子行程, 回傳{ r, fp, steps }(fp為寫出之腳本檔, steps為其步驟, 失敗時為null)
    let seq = 0
    let run = (plan, end = {}) => {
        seq += 1
        let fp = path.join(dir, `rec-${seq}.json`)
        let r = cp.spawnSync(process.execPath, [path.join(toolsDir, 'recScpChunksChild.mjs'), fp, JSON.stringify(plan), JSON.stringify(end)], { windowsHide: true, encoding: 'utf8', timeout: 60000 })
        let steps = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')).steps : null
        return { r, fp, steps }
    }
    let xy = (steps) => steps.map((s) => [s.x, s.y])

    it('輸出各段之間為換行(LF): 一次讀取含兩次點擊, 兩次皆記錄(原第二段開頭為換行而遺失)', function () {
        //spec: 每次點擊皆為一筆步驟, 不因段落開頭之換行而遺失
        let { r, steps } = run([{ text: 'Click 10 20\\\nClick 30 40\\\n' }])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[10, 20], [30, 40]])
        assert.strictEqual((r.stdout.match(/^recorded:/gm) || []).length, 2, r.stdout)
    })

    it('進度輸出: 各筆印出座標, 第二筆起另印與前一次點擊之間隔(點擊當下尚不知其後之間隔, 故不以delay稱之)', function () {
        let { r } = run([
            { text: 'Click 10 20\\\n', at: 3000 },
            { text: 'Click 30 -40\\\nClick 5 6\\\n', at: 3450 },
        ])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(r.stdout.split(/\r?\n/).filter((s) => /^recorded:/.test(s)), [
            'recorded: click at (10, 20)',
            'recorded: click at (30, -40), 450ms after the previous click',
            'recorded: click at (5, 6), 0ms after the previous click',
        ])
    })

    it('換行為CRLF、多螢幕之負座標、三次點擊於同一次讀取', function () {
        let { r, steps } = run([{ text: 'Click -1920 20\\\r\nClick 30 -40\\\r\nClick 0 -0\\\r\n' }])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[-1920, 20], [30, -40], [0, 0]])
    })

    it('一次點擊被切成兩次讀取(切在數字中間、結尾\\前、\\之後): 只記錄一筆且座標完整(原兩半各自被誤判)', function () {
        //spec: 不完整之尾段與其後之輸出接合再判定, 不得把半段記為座標
        let cases = [
            [['Click 10 2', '0\\\n'], [[10, 20]]],
            [['Click 10 20', '\\\n'], [[10, 20]]],
            [['Click 10 20\\', '\nClick 30 40\\\n'], [[10, 20], [30, 40]]],
            [['Cli', 'ck 10 20\\\nClick 3', '0 40\\\n'], [[10, 20], [30, 40]]],
        ]
        for (let [chunks, want] of cases) {
            let { r, steps } = run(chunks.map((text) => ({ text })))
            assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
            assert.deepStrictEqual(xy(steps), want, JSON.stringify(chunks))
            assert.ok(!/ignored/.test(r.stderr), `${JSON.stringify(chunks)}: ${r.stderr}`)
        }
    })

    it('格式不符之段不記錄(原記為座標0): 其餘照記, stderr以固定詞彙提示個數且不含內容', function () {
        let { r, steps } = run([{ text: 'Click abc SECRET99\\\nClick 5 6\\\nClick 7\\\nClick 1.5 2\\\nClick 8 9 10\\\nClicks 1 2\\\n' }])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        //spec: 只收'Click <整數> <整數>'完整格式之點擊; 其餘不是一次點擊
        assert.deepStrictEqual(xy(steps), [[5, 6]])
        assert.ok(/recScp: ignored 5 unrecognized output segment\(s\) of the recording process/.test(r.stderr), r.stderr)
        assert.ok(!/SECRET99/.test(r.stdout + r.stderr), '提示不得含輸出之內容')
    })

    it('只有一段格式不符時亦提示(個數為1), 全部合格時不提示', function () {
        let one = run([{ text: 'Click 1 2\\\nClick x 2\\\nClick 3 4\\\n' }])
        assert.strictEqual(one.r.status, 0, `${one.r.stdout}${one.r.stderr}`)
        assert.deepStrictEqual(xy(one.steps), [[1, 2], [3, 4]])
        assert.ok(/recScp: ignored 1 unrecognized output segment\(s\) of the recording process/.test(one.r.stderr), one.r.stderr)
        let none = run([{ text: 'Click 1 2\\\nClick 3 4\\\n' }])
        assert.strictEqual(none.r.status, 0, `${none.r.stdout}${none.r.stderr}`)
        assert.ok(!/ignored/.test(none.r.stderr), none.r.stderr)
    })

    it('既有格式(段之間無換行)照記: 一次讀取含兩段', function () {
        let { r, steps } = run([{ text: 'Click 10 20\\Click 30 40\\' }])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[10, 20], [30, 40]])
    })

    it('最後一次點擊於Ctrl+C前一刻才輸出(終止錄製行程後才讀到): 等其輸出收完才寫檔, 該筆不遺失', function () {
        let { r, steps } = run([{ text: 'Click 10 20\\\n' }], { late: 'Click 30 40\\\n' })
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[10, 20], [30, 40]])
    })

    it('錄製行程終止後遲遲不結束: 至多等2秒即照已收到者寫檔並結束; 其間再按Ctrl+C不重複處理', function () {
        let t0 = Date.now()
        let { r, steps } = run([{ text: 'Click 10 20\\\n' }], { late: 'Click 30 40\\\n', noClose: true, sigints: 3 })
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[10, 20], [30, 40]])
        assert.ok(Date.now() - t0 >= 1950, '未發出close者須等到上限')
        assert.strictEqual(r.stdout.match(/^stopping recording/gm).length, 1, r.stdout)
        assert.strictEqual(r.stdout.match(/^\[child\] killed/gm).length, 1, r.stdout)
    })

    it('終止錄製行程時同步拋錯: 照常等到上限後寫檔並以離開碼0結束, 不輸出該錯誤', function () {
        let { r, steps } = run([{ text: 'Click 10 20\\\n' }], { killThrow: true })
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(steps, [{ x: 10, y: 20, delay: 0 }])
        assert.strictEqual(r.stdout.match(/^\[child\] killed/gm).length, 1, r.stdout)
        assert.strictEqual(r.stderr, '')
    })

    it('錄製行程結束即寫檔, 不等到上限; 所設之上限為2000毫秒', function () {
        //holdTimer: 上限不會觸發, 故只能由錄製行程之結束接續
        let { r, steps } = run([{ text: 'Click 10 20\\\n' }], { holdTimer: true })
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[10, 20]])
        assert.deepStrictEqual(r.stdout.match(/^\[child\] timer \d+/gm), ['[child] timer 2000'])
    })

    it('錄製行程之錯誤輸出: 只以固定詞彙提示一次, 不含其內容; 錄製照常', function () {
        let { r, steps } = run([{ text: 'C:\\SECRET99\\zrecord.ahk (3) : ==> error', err: true }, { text: 'Click 10 20\\\n' }, { text: 'SECRET99 again', err: true }])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[10, 20]])
        assert.strictEqual(r.stderr.trim(), 'recScp: the recording process reported an error')
        assert.ok(!r.stdout.includes('SECRET99'), r.stdout)
    })

    it('delay為該次點擊到下一次點擊之間隔(實際時鐘): 同一次讀取之第二筆相距約0, 被切成兩次讀取者以後半到達之時刻計, 最後一筆為0', function () {
        //計畫: A(完整一筆) → 等300ms → B(半筆, 同一筆之前半) → 等300ms → C(後半) → 同一次讀取再含一筆
        let { r, steps } = run([
            { text: 'Click 1 2\\\n' },
            { text: 'Click 3', wait: 300 },
            { text: ' 4\\\nClick 5 6\\\n', wait: 300 },
        ])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(xy(steps), [[1, 2], [3, 4], [5, 6]])
        let d = steps.map((s) => s.delay)
        assert.ok(d.every((v) => Number.isSafeInteger(v) && v >= 0), JSON.stringify(d))
        //第二筆於C到達時才完整: 與第一筆(A到達)相差約600ms(兩次等待之和), 若以前半(B)到達之時刻計則僅約300ms
        assert.ok(d[0] >= 550, `第一筆到第二筆之間隔: ${d[0]}`)
        //第三筆與第二筆於同一次讀取(同一個事件迴圈輪次)內相繼處理, 間隔近0
        assert.ok(d[1] <= 50, `第二筆到第三筆之間隔: ${d[1]}`)
        assert.strictEqual(d[2], 0)
    })

    it('系統時鐘於兩次點擊之間往回調整: 該次間隔記為0(不為負), 其後之間隔照調整後之時鐘計', function () {
        let { r, steps } = run([
            { text: 'Click 1 2\\\n', at: 1000 },
            { text: 'Click 3 4\\\n', at: 800 },
            { text: 'Click 5 6\\\n', at: 1200 },
        ])
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        assert.deepStrictEqual(steps.map((s) => s.delay), [0, 400, 0])
        assert.deepStrictEqual(r.stdout.split(/\r?\n/).filter((s) => /^recorded:/.test(s)), [
            'recorded: click at (1, 2)',
            'recorded: click at (3, 4), 0ms after the previous click',
            'recorded: click at (5, 6), 400ms after the previous click',
        ])
    })

    describe('錄製之檔以runScp重播: 各次點擊之間隔同錄製時', function () {
        let origClick = mk.mouseClick
        let clicks = [] //重播之點擊: [x, y, 虛擬時刻]

        before(function () {
            mk.mouseClick = async (x, y) => {
                clicks.push([x, y, Date.now()])
            }
        })
        after(function () {
            mk.mouseClick = origClick
            mock.timers.reset()
        })

        //replay, 以假時鐘(自0起, 逐毫秒推進)執行腳本檔, 回傳{ clicks, end }, end為執行完畢之虛擬時刻
        let replay = async (fp, msMax) => {
            clicks = []
            mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
            try {
                let r = { end: null, error: null }
                runScp(fp).then(() => {
                    r.end = Date.now()
                }, (err) => {
                    r.error = err
                })
                await flush()
                for (let ms = 0; ms < msMax && r.end === null && r.error === null; ms++) {
                    mock.timers.tick(1)
                    await flush()
                }
                assert.strictEqual(r.error, null)
                return { clicks, end: r.end }
            }
            finally {
                mock.timers.reset()
            }
        }

        //各案: [名稱, 計畫(at為錄製時之虛擬時刻), 寫出之步驟, 重播時各次點擊之時刻(第一次為0)]
        let cases = [
            ['兩次點擊', [
                { text: 'Click 10 20\\\n', at: 3000 },
                { text: 'Click 30 40\\\n', at: 3450 },
            ], [[10, 20, 450], [30, 40, 0]], [0, 450]],
            ['三次點擊', [
                { text: 'Click 1 2\\\n', at: 700 },
                { text: 'Click 3 4\\\n', at: 950 },
                { text: 'Click 5 6\\\n', at: 2100 },
            ], [[1, 2, 250], [3, 4, 1150], [5, 6, 0]], [0, 250, 1400]],
            ['同一次讀取含兩次點擊, 其後再一次', [
                { text: 'Click 1 2\\\nClick 3 4\\\n', at: 500 },
                { text: 'Click 5 6\\\n', at: 900 },
            ], [[1, 2, 0], [3, 4, 400], [5, 6, 0]], [0, 0, 400]],
            ['只有一次點擊', [
                { text: 'Click 7 8\\\n', at: 1200 },
            ], [[7, 8, 0]], [0]],
            ['沒有點擊', [
                { text: '\n', at: 1200 },
            ], [], []],
        ]
        for (let [name, plan, want, times] of cases) {

            it(`${name}: 開始錄製到第一次點擊之時間不寫入, 最後一筆之delay為0; 重播之點擊時刻同錄製, 點完即結束`, async function () {
                let { r, fp, steps } = run(plan)
                assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
                assert.deepStrictEqual(steps, want.map(([x, y, delay]) => ({ x, y, delay })))

                let { clicks: got, end } = await replay(fp, 10000)
                assert.deepStrictEqual(got, want.map(([x, y], i) => [x, y, times[i]]))
                assert.strictEqual(end, times.length > 0 ? times[times.length - 1] : 0, '最後一次點擊後不再等待')
            })
        }

        it('停止前一刻才讀到之點擊(終止錄製行程後): 前一筆之delay為到該次點擊之間隔', async function () {
            let { r, fp, steps } = run([{ text: 'Click 1 2\\\n', at: 100 }], { late: 'Click 3 4\\\n', lateAt: 850 })
            assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
            assert.deepStrictEqual(steps, [{ x: 1, y: 2, delay: 750 }, { x: 3, y: 4, delay: 0 }])
            assert.deepStrictEqual(await replay(fp, 10000), { clicks: [[1, 2, 0], [3, 4, 750]], end: 750 })
        })
    })
})
