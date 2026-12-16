import assert from 'assert'
import fs from 'fs'
import os from 'os'
import path from 'path'
import cp from 'child_process'
import sharp from 'sharp'
import JSON5 from 'json5'
import { syncBuiltinESMExports } from 'module'
import sc from '../src/screen.mjs'
import mk from '../src/mousekey.mjs'
import compare from '../src/compare.mjs'
import runScp from '../src/runScp.mjs'
import { testDir, imgsDir, ensureImages } from './tools/helper.mjs'
import { setBinEnv, toolsDir } from './tools/binEnv.mjs'
import { rmTree } from './tools/rmTree.mjs'

//檔案讀寫之失敗詞彙與暫存圖(dspec〈輸入參數之檢測機制〉K9、V19、V20: 訊息為固定詞彙, 不含路徑與檔案內容, 系統錯誤保留code; R-FS-DIAG: 原子寫入):
//  screen之暫存截圖(截圖exe以替身取代, 不截任何桌面)、screenFullSave與screenSave之存檔、compare之讀圖與存檔、runScp之讀腳本檔與解析
//  夾具中之路徑含'SECRET99'與中文, 斷言訊息不含它們; 滑鼠(mk.mouseClick)以替身記錄, 不動滑鼠鍵盤

//SECRET: 夾具路徑與腳本內容中之標記字樣, 訊息不得含之
let SECRET = 'SECRET99'

describe('檔案讀寫之失敗詞彙與暫存圖', function () {
    this.timeout(120000)

    let dir = path.join(testDir, '_tmp', 'fileIo')
    let fdSecret = path.join(dir, SECRET) //夾具資料夾, 路徑含標記字樣
    let fdCn = path.join(dir, '中文資料夾 含空白') //夾具資料夾, 路徑含中文與空白
    let fpStub = path.join(dir, 'stub.png') //截圖exe替身複製之圖(40x20)
    let stubPng = null
    let restoreBin = null
    let origExecFile = null
    let origMouseClick = null
    let stubMode = 'png'
    let execInfo = [] //每次啟動截圖exe替身之紀錄: { out, existedAtExit }
    let clicks = []
    let isWin = process.platform === 'win32'

    let noPathLeak = (msg, label) => {
        assert.ok(!msg.includes(SECRET) && !msg.includes('中文') && !msg.includes(dir) && !msg.includes(os.tmpdir()), `${label}: 訊息含路徑或標記字樣`)
    }
    //tmpShots, 系統暫存夾內本行程之暫存截圖(含修前之命名w-mousekey-shot-<pid>-<n>.png與現行之w-mousekey-shot-<pid>.<亂數>.png)
    let tmpShots = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith(`w-mousekey-shot-${process.pid}`))
    let errOf = (fn) => Promise.resolve().then(fn).then(() => null, (e) => e)

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(fdSecret, { recursive: true })
        fs.mkdirSync(fdCn, { recursive: true })
        stubPng = await sharp({ create: { width: 40, height: 20, channels: 3, background: { r: 10, g: 120, b: 230 } } }).png().toBuffer()
        fs.writeFileSync(fpStub, stubPng)
        restoreBin = setBinEnv('fileIoBin') //本機鏡像, 不連網
        origExecFile = cp.execFile
        origMouseClick = mk.mouseClick
        //替身: 記錄後改以node執行stubShot.mjs(依stubMode決定寫圖與否、離開碼), 不動桌面
        cp.execFile = (prog, args, opts, cb) => {
            let info = { out: args[0], existedAtExit: null }
            execInfo.push(info)
            let env = { ...process.env, W_STUB_MODE: stubMode, W_STUB_PNG: fpStub }
            let child = origExecFile(process.execPath, [path.join(toolsDir, 'stubShot.mjs'), ...args], { ...opts, env }, cb)
            //'exit'先於'close'與回調: 記錄替身結束當下之暫存圖是否已存在(被測物之清除發生於其後)
            child.on('exit', () => {
                info.existedAtExit = fs.existsSync(args[0])
            })
            return child
        }
        syncBuiltinESMExports()
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
        }
    })

    after(function () {
        cp.execFile = origExecFile
        syncBuiltinESMExports()
        mk.mouseClick = origMouseClick
        if (restoreBin) restoreBin()
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        stubMode = 'png'
        execInfo = []
        clicks = []
    })

    describe('screen之暫存截圖(截圖exe替身)', function () {

        before(function () {
            if (!isWin) {
                this.skip() //非Windows不經截圖exe
            }
        })

        it('截圖exe寫出圖後失敗(離開碼3): 向外拋錯, 暫存圖仍被刪除(原無finally而殘留)', async function () {
            stubMode = 'fail'
            let was = tmpShots()
            let err = await errOf(() => sc.screenFull())
            assert.ok(err, '截圖exe失敗須向外拋錯')
            //前提: 替身確實於結束時已寫出暫存圖(否則殘留檢查無鑑別力)
            assert.strictEqual(execInfo.length, 1)
            assert.strictEqual(execInfo[0].existedAtExit, true, '夾具前提: 替身結束時暫存圖已存在')
            assert.strictEqual(fs.existsSync(execInfo[0].out), false, '暫存圖須被刪除')
            assert.deepStrictEqual(tmpShots(), was)
        })

        it('截圖exe回報成功卻沒有產生圖: 讀檔失敗以固定詞彙拋錯(不含路徑, 保留code), 無殘留', async function () {
            stubMode = 'nofile'
            let was = tmpShots()
            let err = await errOf(() => sc.screenFull())
            assert.ok(err)
            assert.strictEqual(err.message, 'screen: failed to read the screenshot file')
            assert.strictEqual(err.code, 'ENOENT')
            noPathLeak(err.message, 'read')
            assert.ok(!err.message.includes('w-mousekey-shot'), '訊息不得含暫存檔名')
            assert.strictEqual(execInfo[0].existedAtExit, false, '夾具前提: 替身未寫出圖')
            assert.deepStrictEqual(tmpShots(), was)
        })

        it('讀暫存圖時拋出之值為假值(undefined、null、0、空字串)或字串: 仍以固定詞彙拋錯(不得當成讀取成功), 無系統錯誤碼, 暫存圖被刪除', async function () {
            let origRead = fs.readFileSync
            for (let thrown of [undefined, null, 0, '', 'boom']) {
                //只對本測試之暫存截圖替換讀檔(拋出指定值), 其餘照常
                fs.readFileSync = function (fp, ...args) {
                    if (typeof fp === 'string' && path.basename(fp).startsWith('w-mousekey-shot-')) {
                        throw thrown
                    }
                    return origRead.call(fs, fp, ...args)
                }
                let was = tmpShots()
                let err = null
                try {
                    err = await errOf(() => sc.screenFull())
                }
                finally {
                    fs.readFileSync = origRead
                }
                assert.ok(err, `thrown=${String(thrown)}: 須拋錯`)
                assert.strictEqual(err.message, 'screen: failed to read the screenshot file', `thrown=${String(thrown)}`)
                assert.strictEqual(err.code, undefined, `thrown=${String(thrown)}: 假值或字串無系統錯誤碼`)
                assert.strictEqual(fs.existsSync(execInfo[execInfo.length - 1].out), false, `thrown=${String(thrown)}: 暫存圖須被刪除`)
                assert.deepStrictEqual(tmpShots(), was)
            }
            assert.strictEqual(execInfo.length, 5, '夾具前提: 五次皆確實啟動截圖exe替身')
        })

        it('成功: 回傳圖之位元組, 暫存檔名為w-mousekey-shot-<pid>.<8碼>.png且位於os.tmpdir(), 每次皆不同名, 用畢即刪', async function () {
            let was = tmpShots()
            let img1 = await sc.screenFull()
            let img2 = await sc.screenFull()
            assert.ok(img1.equals(stubPng) && img2.equals(stubPng))
            assert.strictEqual(execInfo.length, 2)
            let [o1, o2] = execInfo.map((v) => v.out)
            assert.strictEqual(path.dirname(o1), os.tmpdir())
            for (let o of [o1, o2]) {
                assert.ok(new RegExp(`^w-mousekey-shot-${process.pid}\\.[A-Za-z0-9]{8}\\.png$`).test(path.basename(o)), path.basename(o))
                assert.strictEqual(fs.existsSync(o), false)
            }
            assert.notStrictEqual(o1, o2, '同行程連續兩次截圖不得撞名')
            assert.deepStrictEqual(tmpShots(), was)
        })
    })

    describe('screenFullSave與screenSave之存檔(fsWriteBufferAtomic)', function () {

        before(function () {
            if (!isWin) {
                this.skip()
            }
        })

        //saves, 兩個存檔函數(截圖範圍x,y,w,h = 5,4,10,8 時之圖為10x8)
        let saves = [
            ['screenFullSave', (fp) => sc.screenFullSave(fp), (b) => b.equals(stubPng)],
            ['screenSave', (fp) => sc.screenSave(5, 4, 10, 8, fp), async (b) => {
                let m = await sharp(b).metadata()
                return m.width === 10 && m.height === 8
            }],
        ]

        for (let [name, save, ckBytes] of saves) {

            it(`${name}: 中文與含空白之路徑可寫入, 既有檔被取代, 不留暫存檔`, async function () {
                let fp = path.join(fdCn, `${name} 截圖.png`)
                let r = await save(fp)
                assert.ok(await ckBytes(fs.readFileSync(fp)), '寫入之內容須同回傳之圖')
                assert.ok(fs.readFileSync(fp).equals(r))
                //既有檔被取代
                fs.writeFileSync(fp, 'old content')
                await save(fp)
                assert.ok(await ckBytes(fs.readFileSync(fp)), '既有檔須被取代')
                //原子寫入之暫存檔不殘留於同資料夾
                assert.deepStrictEqual(fs.readdirSync(fdCn).filter((n) => n.startsWith(`${name} 截圖`)), [`${name} 截圖.png`])
            })

            it(`${name}: 上層資料夾不存在、目標為資料夾、無效之檔案路徑皆以固定詞彙拒絕(不含路徑), 且不於未指定之位置建資料夾`, async function () {
                let fdMissing = path.join(fdSecret, 'missing', 'deeper')
                let cases = [
                    ['上層不存在', path.join(fdMissing, 'x.png')],
                    ['目標為資料夾', fdSecret],
                    ['undefined', undefined],
                    ['空字串', ''],
                    ['數字', 5],
                    ['含NUL', `${path.join(fdSecret, 'a')}\0b.png`],
                ]
                for (let [label, fp] of cases) {
                    let err = await errOf(() => save(fp))
                    assert.ok(err, label)
                    assert.strictEqual(err.message, 'screen: failed to write the image file', label)
                    noPathLeak(err.message, label)
                }
                //spec: 不建立呼叫者未指定之資料夾(同原writeFileSync)
                assert.strictEqual(fs.existsSync(path.join(fdSecret, 'missing')), false)
            })

            it(`${name}: 目標檔為唯讀(寫入被拒): 以固定詞彙拒絕並保留系統錯誤碼code, 原檔內容不變`, async function () {
                let fp = path.join(fdSecret, `${name}-ro.png`)
                fs.writeFileSync(fp, 'readonly content')
                fs.chmodSync(fp, 0o444)
                try {
                    let err = await errOf(() => save(fp))
                    assert.ok(err)
                    assert.strictEqual(err.message, 'screen: failed to write the image file')
                    noPathLeak(err.message, 'readonly')
                    //spec: 系統錯誤保留code(Windows之唯讀檔被取代為EPERM)
                    assert.ok(['EPERM', 'EACCES', 'EBUSY'].includes(err.code), String(err.code))
                    assert.strictEqual(fs.readFileSync(fp, 'utf8'), 'readonly content')
                }
                finally {
                    fs.chmodSync(fp, 0o666)
                }
                assert.deepStrictEqual(fs.readdirSync(fdSecret).filter((n) => n.startsWith(`${name}-ro`)), [`${name}-ro.png`], '暫存檔不殘留')
            })
        }
    })

    describe('compare之讀圖與存檔', function () {
        let fpTar = path.join(dir, 'target.png')
        let fpScreen = path.join(dir, 'screen.png')
        let origScreenSave = null
        let screenImg = null

        before(async function () {
            fs.copyFileSync(path.join(imgsDir, 'target.png'), fpTar)
            screenImg = await sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
                .composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()
            fs.writeFileSync(fpScreen, screenImg)
            origScreenSave = sc.screenSave
            //替身: 檔案不存在時寫入畫面(只寫入夾具資料夾內之路徑), 已存在者不動(供唯讀檔之案)
            sc.screenSave = async (x, y, width, height, fp) => {
                if (!fs.existsSync(fp)) {
                    fs.writeFileSync(fp, screenImg)
                }
                return screenImg
            }
        })
        after(function () {
            sc.screenSave = origScreenSave
        })

        it('讀圖失敗(不存在、為資料夾、無效路徑): 固定詞彙, 不含路徑, 系統錯誤保留code; 目標圖與畫面圖兩處皆是', async function () {
            let missing = path.join(fdSecret, 'no-such.png')
            let cases = [
                ['不存在', missing, 'ENOENT'],
                ['為資料夾', fdSecret, 'EISDIR'],
                ['undefined', undefined, undefined],
                ['空字串', '', undefined],
                ['含NUL', `${missing}\0.png`, undefined],
            ]
            for (let [label, bad, code] of cases) {
                for (let [where, run] of [
                    ['畫面圖', () => compare.calcSimilarity(fpTar, bad, 1, {})],
                    ['目標圖', () => compare.calcSimilarity(bad, fpScreen, 1, {})],
                    ['繪製之畫面圖', () => compare.calcSimilarityAndDraw(fpTar, bad, 1, path.join(fdCn, 'never.png'), {})],
                ]) {
                    let err = await errOf(run)
                    assert.ok(err, `${label}/${where}`)
                    assert.strictEqual(err.message, 'compare: failed to read the image file', `${label}/${where}`)
                    noPathLeak(err.message, `${label}/${where}`)
                    if (code) {
                        assert.strictEqual(err.code, code, `${label}/${where}`)
                    }
                }
            }
            assert.strictEqual(fs.existsSync(path.join(fdCn, 'never.png')), false)
        })

        it('讀圖時拋出之值為假值(undefined、null、0、空字串)或字串: 仍以固定詞彙拋錯(不得當成讀取成功), 無系統錯誤碼', async function () {
            let origRead = fs.readFileSync
            for (let thrown of [undefined, null, 0, '', 'boom']) {
                //只對目標圖替換讀檔(拋出指定值), 其餘照常
                fs.readFileSync = function (fp, ...args) {
                    if (fp === fpTar) {
                        throw thrown
                    }
                    return origRead.call(fs, fp, ...args)
                }
                let err = null
                try {
                    err = await errOf(() => compare.calcSimilarity(fpTar, fpScreen, 1, {}))
                }
                finally {
                    fs.readFileSync = origRead
                }
                assert.ok(err, `thrown=${String(thrown)}: 須拋錯`)
                assert.strictEqual(err.message, 'compare: failed to read the image file', `thrown=${String(thrown)}`)
                assert.strictEqual(err.code, undefined, `thrown=${String(thrown)}: 假值或字串無系統錯誤碼`)
            }
        })

        it('calcSimilarityAndDraw存檔: 中文路徑可寫入且為合法PNG, 既有檔被取代, 不留暫存檔', async function () {
            let fp = path.join(fdCn, '比對 結果.png')
            let r = await compare.calcSimilarityAndDraw(fpTar, fpScreen, 1, fp, {})
            assert.strictEqual(r.fp, fp)
            let m = await sharp(fp).metadata()
            assert.deepStrictEqual([m.format, m.width, m.height], ['png', 400, 240])
            fs.writeFileSync(fp, 'old content')
            await compare.calcSimilarityAndDraw(fpTar, fpScreen, 1, fp, {})
            assert.strictEqual((await sharp(fp).metadata()).format, 'png')
            assert.deepStrictEqual(fs.readdirSync(fdCn).filter((n) => n.startsWith('比對')), ['比對 結果.png'])
        })

        it('calcSimilarityAndDraw存檔失敗(上層不存在、目標為資料夾): 固定詞彙, 不含路徑, 不建立上層資料夾', async function () {
            let cases = [
                ['上層不存在', path.join(fdSecret, 'cmpMissing', 'x.png')],
                ['目標為資料夾', fdSecret],
                ['undefined', undefined],
                ['空字串', ''],
            ]
            for (let [label, fp] of cases) {
                let err = await errOf(() => compare.calcSimilarityAndDraw(fpTar, fpScreen, 1, fp, {}))
                assert.ok(err, label)
                assert.strictEqual(err.message, 'compare: failed to write the image file', label)
                noPathLeak(err.message, label)
            }
            assert.strictEqual(fs.existsSync(path.join(fdSecret, 'cmpMissing')), false)
        })

        it('screenAndDrawCircle存檔: 中文路徑可寫入且為合法PNG', async function () {
            let fp = path.join(fdCn, '圓圈 結果.png')
            await compare.screenAndDrawCircle(0, 0, 400, 240, 160, 110, fp, {})
            let m = await sharp(fp).metadata()
            assert.deepStrictEqual([m.format, m.width, m.height], ['png', 400, 240])
            assert.deepStrictEqual(fs.readdirSync(fdCn).filter((n) => n.startsWith('圓圈')), ['圓圈 結果.png'])
        })

        it('目標檔為唯讀(存檔被拒): calcSimilarityAndDraw與screenAndDrawCircle皆以固定詞彙拒絕並保留系統錯誤碼code', async function () {
            if (!isWin) {
                this.skip()
            }
            for (let [name, run] of [
                ['calcSimilarityAndDraw', (fp) => compare.calcSimilarityAndDraw(fpTar, fpScreen, 1, fp, {})],
                ['screenAndDrawCircle', (fp) => compare.screenAndDrawCircle(0, 0, 400, 240, 160, 110, fp, {})],
            ]) {
                let fp = path.join(fdSecret, `${name}-ro.png`)
                fs.writeFileSync(fp, screenImg) //可讀取之合法圖(screenAndDrawCircle之替身不覆寫既有檔)
                fs.chmodSync(fp, 0o444)
                try {
                    let err = await errOf(() => run(fp))
                    assert.ok(err, name)
                    assert.strictEqual(err.message, 'compare: failed to write the image file', name)
                    noPathLeak(err.message, name)
                    assert.ok(['EPERM', 'EACCES', 'EBUSY'].includes(err.code), `${name}: ${err.code}`)
                    assert.ok(fs.readFileSync(fp).equals(screenImg), `${name}: 原檔內容不變`)
                }
                finally {
                    fs.chmodSync(fp, 0o666)
                }
                assert.deepStrictEqual(fs.readdirSync(fdSecret).filter((n) => n.startsWith(`${name}-ro`)), [`${name}-ro.png`], `${name}: 暫存檔不殘留`)
            }
        })
    })

    describe('runScp之讀腳本檔與解析', function () {

        let writeScript = (name, text) => {
            let fp = path.join(fdSecret, name)
            fs.writeFileSync(fp, text)
            return fp
        }

        it('讀檔失敗(不存在、為資料夾): 固定詞彙, 不含路徑, 系統錯誤保留code, 不點擊', async function () {
            for (let [label, fp, code] of [['不存在', path.join(fdSecret, 'no-such.json'), 'ENOENT'], ['為資料夾', fdSecret, 'EISDIR']]) {
                let err = await errOf(() => runScp(fp))
                assert.ok(err, label)
                assert.strictEqual(err.message, 'runScp: failed to read the script file', label)
                assert.strictEqual(err.code, code, label)
                noPathLeak(err.message, label)
            }
            assert.deepStrictEqual(clicks, [])
        })

        it('輸入檔案路徑無效(undefined、null、空字串、數字、物件、含NUL): 以同一固定詞彙reject, 不拋原生TypeError', async function () {
            for (let [label, fp] of [['undefined', undefined], ['null', null], ['空字串', ''], ['數字', 5], ['物件', {}], ['含NUL', `${path.join(fdSecret, 'a')}\0b.json`]]) {
                let err = await errOf(() => runScp(fp))
                assert.ok(err, label)
                assert.strictEqual(err.message, 'runScp: failed to read the script file', label)
                assert.ok(!(err instanceof TypeError), label)
            }
            assert.deepStrictEqual(clicks, [])
        })

        it('JSON5解析失敗: 訊息為固定詞彙加行列號(數字), 不含檔案內容; 先於任何點擊', async function () {
            let texts = [
                [`{ steps: [ { x: 1, y: ${SECRET} } ] }`, /^runScp: failed to parse the script file \(line 1, column \d+\)$/],
                [`{\n  steps: [\n    { x: 1, y: ${SECRET} }\n  ]\n}`, /^runScp: failed to parse the script file \(line 3, column \d+\)$/],
                [`{ steps: [ { x: 1, y: 2 }, { x: '${SECRET}'`, /^runScp: failed to parse the script file \(line 1, column \d+\)$/], //未結束
                [`${SECRET}`, /^runScp: failed to parse the script file \(line 1, column 1\)$/],
                ['', /^runScp: failed to parse the script file \(line 1, column 1\)$/], //空檔(JSON5為無內容, 非有效JSON5)
            ]
            for (let [i, [text, re]] of texts.entries()) {
                let err = await errOf(() => runScp(writeScript(`bad${i}.json`, text)))
                assert.ok(err, text)
                assert.ok(re.test(err.message), `${i}: ${err.message}`)
                assert.ok(!err.message.includes(SECRET), `${i}: 訊息含檔案內容`)
                noPathLeak(err.message, `${i}`)
            }
            assert.deepStrictEqual(clicks, [])
        })

        it('JSON5解析錯誤只帶部分位置(只有行或只有列、非整數)或無位置: 不附位置(兩者皆為安全整數才附), 不含原訊息', async function () {
            let origParse = JSON5.parse
            let fp = writeScript('partial.json', '{ steps: [] }')
            let cases = [
                ['只有行', { lineNumber: 3 }],
                ['只有列', { columnNumber: 4 }],
                ['行為非整數', { lineNumber: 1.5, columnNumber: 2 }],
                ['列為字串', { lineNumber: 1, columnNumber: '2' }],
                ['無位置', {}],
            ]
            try {
                for (let [label, pos] of cases) {
                    JSON5.parse = () => {
                        throw Object.assign(new SyntaxError(`JSON5: invalid character '${SECRET}' at 1:2`), pos)
                    }
                    let err = await errOf(() => runScp(fp))
                    assert.ok(err, label)
                    assert.strictEqual(err.message, 'runScp: failed to parse the script file', label)
                }
                //拋出非物件之值(undefined)亦同
                let nothing
                JSON5.parse = () => {
                    throw nothing
                }
                let err = await errOf(() => runScp(fp))
                assert.ok(err)
                assert.strictEqual(err.message, 'runScp: failed to parse the script file')
                //對照: 行列皆為安全整數(含0)才附位置
                JSON5.parse = () => {
                    throw Object.assign(new SyntaxError('x'), { lineNumber: 7, columnNumber: 0 })
                }
                err = await errOf(() => runScp(fp))
                assert.strictEqual(err.message, 'runScp: failed to parse the script file (line 7, column 0)')
            }
            finally {
                JSON5.parse = origParse
            }
            assert.deepStrictEqual(clicks, [])
        })

        it('頂層單一腳本物件與物件陣列照常執行(isPlainObj), 其餘型別拒絕', async function () {
            await runScp(writeScript('one.json', '{ steps: [{ x: 1, y: 2 }] }'))
            await runScp(writeScript('arr.json', '[{ steps: [{ x: 3, y: 4 }] }, { steps: [{ x: 5, y: 6 }] }]'))
            assert.deepStrictEqual(clicks, [[1, 2], [3, 4], [5, 6]])
            //含__proto__鍵之物件仍為一般物件(JSON5以自有屬性建立)
            await runScp(writeScript('proto.json', '{ "__proto__": { "x": 9 }, steps: [{ x: 7, y: 8 }] }'))
            assert.deepStrictEqual(clicks.slice(3), [[7, 8]])
            for (let text of ['null', '5', '"str"', 'true']) {
                await assert.rejects(() => runScp(writeScript('top.json', text)), { message: 'invalid script: must be an object or an array of objects' }, text)
            }
        })
    })
})
