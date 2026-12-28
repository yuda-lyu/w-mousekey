import assert from 'assert/strict'
import cp from 'child_process'
import fs from 'fs'
import path from 'path'
import { EventEmitter } from 'events'
import { syncBuiltinESMExports } from 'module'
import { mock } from 'node:test'
import mk from '../src/mousekey.mjs'
import sc from '../src/screen.mjs'
import { setBinEnv, toolsDir } from './tools/binEnv.mjs'
import { denyBins } from './tools/denyBins.mjs'
import { replayMouseScript } from './tools/ahkReplay.mjs'

//呼叫AutoHotkey與截圖程式: 時間上限(隨內容長度增加, 至少60秒)、失敗之固定訊息(不帶外部程式之輸出與路徑; dspec〈診斷輸出與遮罩〉D2)、滑鼠動作之引數與次序
//child_process.execFile以替身取代: 不啟動AutoHotkey與截圖exe, 不動滑鼠鍵盤; 執行檔取自本機鏡像, 不連網
describe('外部程式之呼叫(滑鼠鍵盤、截圖)', function () {
    this.timeout(60000)

    let origExecFile = cp.execFile
    let realSetTimeout = globalThis.setTimeout
    let restoreBin = null
    let restoreDeny = null
    let calls = [] //每次啟動之{ prog, args }
    let children = [] //真實子行程(不結束之node替身)
    let end = null //假行程之結束方式: (child) => void

    before(function () {
        restoreBin = setBinEnv('execBinTest')
        restoreDeny = denyBins()
    })

    after(function () {
        if (restoreDeny) restoreDeny()
        if (restoreBin) restoreBin()
    })

    beforeEach(function () {
        calls = []
        children = []
        end = (child) => child.emit('close', 0)
        cp.execFile = (prog, args) => {
            calls.push({ prog, args })
            let child = new EventEmitter()
            child.stdout = new EventEmitter()
            child.stderr = new EventEmitter()
            setImmediate(() => end(child))
            return child
        }
        syncBuiltinESMExports()
    })

    afterEach(function () {
        mock.timers.reset()
        cp.execFile = origExecFile
        syncBuiltinESMExports()
        for (let child of children) {
            child.kill()
        }
    })

    let errOf = (fn) => Promise.resolve().then(fn).then(() => null, (e) => e)

    describe('時間上限', function () {

        for (let [n, limit] of [[0, 60000], [250, 85000]]) {

            it(`sendString之內容為${n}字元者為${limit}毫秒: 未到不結束; 到達即結束該行程, 以固定訊息與code拒絕`, async function () {
                if (process.platform !== 'win32') {
                    this.skip() //只於Windows使用
                }
                cp.execFile = (prog, args, opts) => {
                    let child = origExecFile(process.execPath, [path.join(toolsDir, 'stubIdle.mjs')], opts)
                    children.push(child)
                    return child
                }
                syncBuiltinESMExports()
                mock.timers.enable({ apis: ['setTimeout'] })

                let settled = null
                let pm = mk.sendString('a'.repeat(n)).then(() => {
                    settled = 'resolved'
                }, (err) => {
                    settled = err
                })
                let started = () => children.length > 0 || settled !== null
                while (!started()) { //取得執行檔後才啟動; 未啟動即結束者由其後之斷言現形
                    await new Promise((resolve) => setImmediate(resolve))
                }
                mock.timers.tick(limit - 1)
                await new Promise((resolve) => setImmediate(resolve))
                assert.equal(settled, null)
                assert.equal(children[0].exitCode ?? children[0].signalCode, null, '未到上限時行程仍在執行')

                mock.timers.tick(1)
                let guard = null
                await Promise.race([pm, new Promise((resolve) => {
                    guard = realSetTimeout(resolve, 10000)
                })])
                clearTimeout(guard)
                assert.ok(settled instanceof Error, '到達上限後須拒絕')
                assert.equal(settled.message, 'mousekey: the input process timed out')
                assert.equal(settled.code, 'TIMEOUT')
                assert.notEqual(children[0].exitCode ?? children[0].signalCode, null, '行程須已結束')
            })
        }

        it('各動作之上限: 隨點擊次數、捲動格數、字元數增加, 至多2147483647毫秒(計時器之上限; 逾此者不得成為不限時); 拖曳、組合鍵與截圖為60秒', async function () {
            if (process.platform !== 'win32') {
                this.skip()
            }
            //只記啟動外部程式之後所設者(取得執行檔亦有自己之時限)
            let ms = []
            globalThis.setTimeout = (fn, t, ...a) => {
                if (calls.length > 0 && t >= 1000) {
                    ms.push(t)
                }
                return realSetTimeout(fn, t, ...a)
            }
            let r = {}
            try {
                for (let [name, fn] of Object.entries({
                    click: () => mk.mouseClick(1, 2),
                    click7: () => mk.mouseClick(1, 2, 'left', 7),
                    dblClick: () => mk.mouseDblClick(1, 2),
                    drag: () => mk.mouseDrag(1, 2, 3, 4),
                    scroll: () => mk.mouseScroll(1, 2, 'down'),
                    scroll50: () => mk.mouseScroll(1, 2, 'down', 50),
                    char: () => mk.sendChar('a'),
                    string: () => mk.sendString('中'.repeat(2000)),
                    number: () => mk.sendString(12345),
                    combo: () => mk.sendCombo('ctrl+shift+t'),
                    //60000+100n: 21474236字元為2147483600, 再多一個字元即逾計時器之上限
                    stringBelow: () => mk.sendString('a'.repeat(21474236)),
                    stringAbove: () => mk.sendString('a'.repeat(21474237)),
                })) {
                    calls = []
                    ms = []
                    await fn()
                    r[name] = ms
                }
                //截圖: 替身未寫出圖檔, 故於讀取時拒絕
                calls = []
                ms = []
                await assert.rejects(() => sc.screenFull(), { message: 'screen: failed to read the screenshot file' })
                r.screen = ms
            }
            finally {
                globalThis.setTimeout = realSetTimeout
            }
            assert.deepEqual(r, {
                click: [60100],
                click7: [60700],
                dblClick: [60200],
                drag: [60000],
                scroll: [60300],
                scroll50: [65000],
                char: [60100],
                string: [260000],
                number: [60500],
                combo: [60000],
                stringBelow: [2147483600],
                stringAbove: [2147483647],
                screen: [60000],
            })
        })
    })

    describe('失敗之訊息', function () {

        it('非0離開碼、無法啟動、引數無效: 皆為固定詞彙之Error, 不含外部程式之輸出與腳本路徑; 系統錯誤保留code', async function () {
            if (process.platform !== 'win32') {
                this.skip()
            }
            let out = (child) => {
                child.stdout.emit('data', Buffer.from('C:\\SECRET99\\zsend.ahk (3) : ==> SECRET99 stdout'))
                child.stderr.emit('data', Buffer.from('SECRET99 stderr'))
            }
            let ends = [
                [(child) => {
                    out(child)
                    child.emit('close', 2)
                }, 'exited with an error (code 2)', undefined],
                [(child) => {
                    child.emit('close', 3221225477)
                }, 'exited with an error (code 3221225477)', undefined],
                [(child) => {
                    child.emit('error', Object.assign(new Error('spawn C:\\SECRET99\\a.exe ENOENT'), { code: 'ENOENT', path: 'C:\\SECRET99\\a.exe' }))
                }, null, 'ENOENT'],
            ]
            for (let [name, run] of [
                ['mousekey: %the input process', () => mk.sendString('abc')],
                ['screen: %the screenshot process', () => sc.screenFull()],
            ]) {
                for (let [fn, text, code] of ends) {
                    end = fn
                    let err = await errOf(run)
                    let message = text ? `${name.replace('%', '')} ${text}` : `${name.replace('%', 'failed to start ')} (${code})`
                    assert.ok(err instanceof Error, message)
                    assert.equal(err.message, message)
                    assert.equal(err.code, code, message)
                    assert.ok(!JSON.stringify([err.stack, err]).includes('SECRET99'), message)
                }
            }

            //引數含NUL: 不啟動
            calls = []
            let err = await errOf(() => mk.sendString('SECRET99\0'))
            assert.ok(err instanceof Error)
            assert.equal(err.message, 'mousekey: failed to start the input process')
            assert.deepEqual(calls, [])
        })

        it('sendCombo之鍵名錯誤: code固定為E_ARG, 不啟動外部程式', async function () {
            for (let v of ['', '+', 'ctrl+', 'xyz+v', 'a b']) {
                await assert.rejects(() => mk.sendCombo(v), { name: 'Error', code: 'E_ARG', message: /^xdotoolToAhk: / }, JSON.stringify(v))
            }
            assert.deepEqual(calls, [])
        })
    })

    describe('滑鼠動作之次序與座標(以記錄替身執行腳本之各列)', function () {

        //run, 執行fn後取其啟動之腳本與引數, 以記錄替身執行, 回傳事件
        let run = async (fn, script) => {
            calls = []
            await fn()
            assert.equal(calls.length, 1)
            let [force, fpScript, ...args] = calls[0].args
            assert.equal(path.basename(calls[0].prog), 'AutoHotkey64.exe')
            assert.equal(force, '/force')
            assert.equal(path.basename(fpScript), script)
            return replayMouseScript(fs.readFileSync(fpScript, 'utf8'), args)
        }

        it('mouseDrag: 於起點按下、移到終點、於終點放開; 按鈕預設左鍵, 給定者採用之', async function () {
            if (process.platform !== 'win32') {
                this.skip()
            }
            let evs = await run(() => mk.mouseDrag(10, 20, 310, 420), 'zdrag.ahk')
            assert.deepEqual(evs.slice(0, 3), [['down', 'left', 10, 20], ['move', 'left', 310, 420], ['up', 'left', 310, 420]])
            //其後於終點再點一次(結束拖曳), 不於他處動作
            assert.deepEqual(evs.slice(3), [['move', 'left', 310, 420], ['down', 'left', 310, 420], ['up', 'left', 310, 420]])

            evs = await run(() => mk.mouseDrag(-5, 1.5, 0, 7, 'Right'), 'zdrag.ahk')
            assert.deepEqual(evs.slice(0, 3), [['down', 'right', -5, 1.5], ['move', 'right', 0, 7], ['up', 'right', 0, 7]])
        })

        it('mouseClick、mouseDblClick: 於該處按下放開, 次數同所給', async function () {
            if (process.platform !== 'win32') {
                this.skip()
            }
            let once = [['down', 'middle', 30, 40], ['up', 'middle', 30, 40]]
            assert.deepEqual(await run(() => mk.mouseClick(30, 40, 'middle'), 'zclick.ahk'), [['move', 'middle', 30, 40], ...once])
            assert.deepEqual(await run(() => mk.mouseDblClick(30, 40, 'middle'), 'zclick.ahk'), [['move', 'middle', 30, 40], ...once, ...once])
            assert.deepEqual(await run(() => mk.mouseClick(30, 40, 'middle', 0), 'zclick.ahk'), [['move', 'middle', 30, 40]])
        })
    })

})
