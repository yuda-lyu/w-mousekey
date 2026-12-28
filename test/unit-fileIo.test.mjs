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
import { denyBins } from './tools/denyBins.mjs'
import { openDirLinks } from './tools/dirLink.mjs'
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
    let restoreDeny = null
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
        restoreDeny = denyBins()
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
        if (restoreDeny) restoreDeny()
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
            //spec dspec〈診斷輸出與遮罩〉D2: 固定詞彙加離開碼, 不帶外部程式之輸出
            assert.ok(err instanceof Error)
            assert.strictEqual(err.message, 'screen: the screenshot process exited with an error (code 3)')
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

    describe('截圖之裁切與截圖來源之失敗', function () {
        let CROP = 'screen: failed to crop the screenshot'

        it('區域超出螢幕、區域無效、截圖不是圖檔: screen與screenSave皆以固定詞彙拒絕, 不含圖檔套件之原生訊息與所給之值; 不寫檔, 不留暫存圖', async function () {
            if (!isWin) {
                this.skip() //非Windows不經截圖exe之替身
            }
            let was = tmpShots()
            let fp = path.join(fdSecret, 'crop.png')
            let check = async (label, x, y, width, height) => {
                for (let [name, run] of [
                    ['screen', () => sc.screen(x, y, width, height)],
                    ['screenSave', () => sc.screenSave(x, y, width, height, fp)],
                ]) {
                    let err = await errOf(run)
                    assert.ok(err instanceof Error, `${label}/${name}`)
                    assert.strictEqual(err.message, CROP, `${label}/${name}`)
                    assert.strictEqual(err.code, undefined, `${label}/${name}`)
                    assert.ok(!JSON.stringify([err.stack, err]).includes(SECRET), `${label}/${name}`)
                }
            }
            //夾具: 替身之截圖為40x20
            await check('寬超出', 31, 0, 10, 20)
            await check('高超出', 0, 11, 40, 10)
            await check('左上角為負', -1, 0, 10, 10)
            await check('左上角非數字', SECRET, 0, 10, 10)
            await check('寬為0', 0, 0, 0, 10)
            await check('未給高', 0, 0, 10, undefined)
            fs.writeFileSync(fpStub, SECRET)
            try {
                await check('截圖不是圖檔', 0, 0, 10, 10)
            }
            finally {
                fs.writeFileSync(fpStub, stubPng)
            }
            assert.strictEqual(fs.existsSync(fp), false)
            assert.deepStrictEqual(tmpShots(), was)

            //恰等於螢幕邊界者照常(正向對照)
            let buf = await sc.screen(30, 10, 10, 10)
            let m = await sharp(buf).metadata()
            assert.deepStrictEqual([m.format, m.width, m.height], ['png', 10, 10])
        })

        it('裁切之原生錯誤帶系統錯誤碼者保留code', async function () {
            if (!isWin) {
                this.skip()
            }
            let orig = sharp.prototype.toBuffer
            sharp.prototype.toBuffer = async () => {
                throw Object.assign(new Error(SECRET), { code: 'ENOMEM' })
            }
            try {
                for (let run of [() => sc.screen(0, 0, 10, 10), () => sc.screenSave(0, 0, 10, 10, path.join(fdSecret, 'crop.png'))]) {
                    let err = await errOf(run)
                    assert.deepStrictEqual([err && err.message, err && err.code], [CROP, 'ENOMEM'])
                }
            }
            finally {
                sharp.prototype.toBuffer = orig
            }
        })

        //runChild, 於子行程以替身為截圖來源, 回傳{ r, args }(各函數之結果, 替身收到之引數)
        let runChild = (source, mode, fd) => {
            let r = cp.spawnSync(process.execPath, [path.join(toolsDir, 'screenStubChild.mjs'), source, mode, fpStub, fd], { windowsHide: true, encoding: 'utf8', timeout: 60000 })
            assert.strictEqual(r.status, 0, r.stderr)
            return JSON.parse(r.stdout.trim().split('\n').pop())
        }

        it('非Windows之截圖套件失敗: 四個截圖函數皆以固定詞彙拒絕並保留系統錯誤碼code, 不含原生訊息; 成功者為該圖', function () {
            let fd = path.join(dir, 'other')
            fs.mkdirSync(fd)
            let names = ['screenFull', 'screen', 'screenFullSave', 'screenSave']
            let bad = runChild('other', 'fail', fd)
            for (let name of names) {
                assert.deepStrictEqual(bad.r[name], { isError: true, message: 'screen: failed to take the screenshot', code: 'ENOENT', same: false }, name)
            }
            assert.deepStrictEqual(fs.readdirSync(fd), [])
            let good = runChild('other', 'png', fd)
            assert.deepStrictEqual(good.args, names.map(() => [{ format: 'png' }]))
            assert.deepStrictEqual(good.r, { screenFull: { size: [40, 20] }, screen: { size: [10, 5] }, screenFullSave: { size: [40, 20] }, screenSave: { size: [10, 5] } })
            assert.deepStrictEqual(fs.readdirSync(fd).sort(), ['full.png', 'part.png'])
        })

        it('以init注入之截圖函數拋錯: 使用端自己之錯誤原樣向外拋出', function () {
            let fd = path.join(dir, 'inject')
            fs.mkdirSync(fd)
            let { r } = runChild('inject', 'fail', fd)
            for (let [name, v] of Object.entries(r)) {
                assert.deepStrictEqual(v, { isError: true, message: 'SECRET99 native message', code: 'ENOENT', same: true }, name)
            }
            assert.strictEqual(Object.keys(r).length, 4)
            assert.deepStrictEqual(fs.readdirSync(fd), [])
        })

        it('截圖來源給出空內容(截圖套件、注入之函數皆然): 四個截圖函數皆拒絕, 不寫檔', function () {
            let fd = path.join(dir, 'empty')
            fs.mkdirSync(fd)
            fs.writeFileSync(fpStub, '')
            try {
                for (let source of ['other', 'inject']) {
                    let { r } = runChild(source, 'png', fd)
                    assert.strictEqual(Object.keys(r).length, 4)
                    for (let [name, v] of Object.entries(r)) {
                        assert.deepStrictEqual(v, { isError: true, message: 'can not get the screenshot', same: false }, `${source}/${name}`)
                    }
                }
            }
            finally {
                fs.writeFileSync(fpStub, stubPng)
            }
            assert.deepStrictEqual(fs.readdirSync(fd), [])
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

    //四個存圖函數皆走真實之sc(截圖exe以替身取代, execInfo為啟動次數): 寫入路徑於截圖與讀圖之前即檢測
    describe('存圖之路徑檢測先於截圖', function () {
        let links = null

        before(function () {
            if (!isWin) {
                this.skip()
            }
            links = openDirLinks(dir)
        })
        after(function () {
            if (links) links.close()
        })

        let NOT_READ = path.join(dir, 'no-such-image.png') //不存在之圖: 走到讀圖者以讀圖失敗之訊息現形
        let saves = [
            ['screenFullSave', (fp) => sc.screenFullSave(fp), 'screen: failed to write the image file'],
            ['screenSave', (fp) => sc.screenSave(5, 4, 10, 8, fp), 'screen: failed to write the image file'],
            ['screenAndDrawCircle', (fp) => compare.screenAndDrawCircle(0, 0, 40, 20, 10, 10, fp), 'compare: failed to write the image file'],
            ['calcSimilarityAndDraw', (fp) => compare.calcSimilarityAndDraw(NOT_READ, NOT_READ, 1, fp), 'compare: failed to write the image file'],
        ]

        for (let [name, save, message] of saves) {

            it(`${name}: 無法寫入之路徑以存圖失敗之固定訊息拒絕, 不截圖、不讀圖、不建立任何資料夾; 對應於系統錯誤者附code`, async function () {
                let fpFile = path.join(fdSecret, `${name}-file`)
                let fpRo = path.join(fdSecret, `${name}-readonly.png`)
                fs.writeFileSync(fpFile, 'x')
                fs.writeFileSync(fpRo, 'x')
                fs.chmodSync(fpRo, 0o444)
                let cases = [
                    ['undefined', undefined, undefined],
                    ['空字串', '', undefined],
                    ['含NUL', `${path.join(fdSecret, 'a')}\0.png`, undefined],
                    ['結尾為分隔字元', fdSecret + path.sep, undefined],
                    ['上層不存在', path.join(fdSecret, 'none', 'x.png'), 'ENOENT'],
                    ['上層為檔案', path.join(fpFile, 'x.png'), 'ENOTDIR'],
                    ['既有之資料夾', fdSecret, 'EISDIR'],
                    ['唯讀之檔案', fpRo, 'EPERM'],
                    ['保留裝置名', path.join(fdSecret, 'nul'), undefined],
                    ['尾端為點', path.join(fdSecret, 'x.png.'), undefined],
                    ['含不接受之字元', path.join(fdSecret, 'a<b.png'), undefined],
                    ['檔名過長', path.join(fdSecret, `${'a'.repeat(252)}.png`), undefined],
                ]
                if (links.ok) {
                    let fdReal = path.join(links.dir, `${name}-real`)
                    fs.mkdirSync(fdReal)
                    cases.push(['指向資料夾之連結', links.link(fdReal, `${name}-link`), 'EISDIR'])
                    let fdGone = path.join(links.dir, `${name}-gone`)
                    fs.mkdirSync(fdGone)
                    let fpDangling = links.link(fdGone, `${name}-dangling`)
                    fs.rmdirSync(fdGone)
                    cases.push(['指不到目標之連結', fpDangling, 'EISDIR'])
                }
                try {
                    let was = fs.readdirSync(fdSecret).sort()
                    for (let [label, fp, code] of cases) {
                        let err = await errOf(() => save(fp))
                        assert.ok(err, label)
                        assert.strictEqual(err.message, message, label)
                        assert.strictEqual(err.code, code, label)
                    }
                    //spec V17: 檢測先於副作用
                    assert.strictEqual(execInfo.length, 0, '不得啟動截圖exe')
                    assert.deepStrictEqual(fs.readdirSync(fdSecret).sort(), was, '不得留下任何檔案或資料夾')
                }
                finally {
                    fs.chmodSync(fpRo, 0o666)
                }
            })
        }

        it('可寫入之名稱不因檢測而被拒(正向對照): 長度恰255、保留裝置名加副檔名、上層為指向資料夾之連結、相對路徑', async function () {
            let fps = [path.join(fdSecret, `${'a'.repeat(251)}.png`), path.join(fdSecret, 'nul.png'), path.relative(process.cwd(), path.join(fdSecret, 'rel.png'))]
            if (links.ok) {
                let fdReal = path.join(links.dir, 'ok-real')
                fs.mkdirSync(fdReal)
                fps.push(path.join(links.link(fdReal, 'ok-link'), 'x.png'))
            }
            for (let fp of fps) {
                let r = await sc.screenFullSave(fp)
                assert.ok(fs.readFileSync(fp).equals(r), path.basename(fp).slice(0, 20))
                fs.unlinkSync(fp)
            }
        })

        it('通過檢測後上層資料夾被移除: 以存圖失敗之固定訊息拒絕, 不自行重建資料夾', async function () {
            let runs = saves.slice(0, 3)
            runs.push(['calcSimilarityAndDraw', (fp) => compare.calcSimilarityAndDraw(fpStub, fpStub, 1, fp), saves[3][2]])
            for (let [name, save, message] of runs) {
                let fd = path.join(dir, `gone-${name}`)
                fs.mkdirSync(fd)
                let pm = save(path.join(fd, 'x.png')).then(() => null, (e) => e)
                fs.rmdirSync(fd) //檢測於呼叫當下即完成, 截圖與讀圖尚在進行
                let err = await pm
                assert.strictEqual(err && err.message, message, name)
                assert.strictEqual(fs.existsSync(fd), false, name)
            }
            assert.strictEqual(execInfo.length, 3, '夾具前提: 前三者之失敗發生於截圖之後')
        })

        it('相對路徑以呼叫當下之工作目錄為準: 截圖期間工作目錄改變, 仍寫入呼叫時所指之處', async function () {
            let cwd = process.cwd()
            let fdA = path.join(dir, 'cwdA')
            let fdB = path.join(dir, 'cwdB')
            fs.mkdirSync(fdA)
            fs.mkdirSync(fdB)
            process.chdir(fdA)
            try {
                let pm = sc.screenFullSave('shot.png')
                process.chdir(fdB)
                await pm
            }
            finally {
                process.chdir(cwd)
            }
            assert.deepStrictEqual([fs.readdirSync(fdA), fs.readdirSync(fdB)], [['shot.png'], []])
        })

        it('screenAndDrawCircle: 截圖後繪製失敗者既有檔不變; 成功者只於畫完後寫入一次, 不留暫存檔', async function () {
            let fd = path.join(dir, 'circle')
            fs.mkdirSync(fd)
            let fp = path.join(fd, 'c.png')
            fs.writeFileSync(fp, 'old content')

            //圓心非數字: 截圖已完成, 於繪製時失敗
            let err = await errOf(() => compare.screenAndDrawCircle(0, 0, 40, 20, 'x', 10, fp))
            assert.ok(err)
            assert.strictEqual(execInfo.length, 1, '夾具前提: 失敗發生於截圖之後')
            assert.strictEqual(fs.readFileSync(fp, 'utf8'), 'old content')

            //成功: 記錄對fp之每次改名就位
            let origRename = fs.renameSync
            let renames = []
            fs.renameSync = function (a, b) {
                renames.push(path.basename(b))
                return origRename.call(fs, a, b)
            }
            try {
                await compare.screenAndDrawCircle(0, 0, 40, 20, 20, 10, fp, { drawCircleRadius: 5, drawBorderWidth: 1 })
            }
            finally {
                fs.renameSync = origRename
            }
            assert.deepStrictEqual(renames, ['c.png'])
            assert.deepStrictEqual(fs.readdirSync(fd), ['c.png'])
            let { data, info } = await sharp(fp).raw().toBuffer({ resolveWithObject: true })
            let at = (x, y) => Array.from(data.subarray((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3))
            assert.deepStrictEqual([info.width, info.height, at(25, 10), at(20, 10)], [40, 20, [255, 0, 0], [10, 120, 230]], '圓周為紅色, 圓心為原畫面')
        })
    })

    describe('compare之讀圖與存檔', function () {
        let fpTar = path.join(dir, 'target.png')
        let fpScreen = path.join(dir, 'screen.png')
        let origScreen = null
        let screenImg = null

        before(async function () {
            fs.copyFileSync(path.join(imgsDir, 'target.png'), fpTar)
            screenImg = await sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
                .composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()
            fs.writeFileSync(fpScreen, screenImg)
            origScreen = sc.screen
            //替身: 只回傳畫面, 不寫檔(screenAndDrawCircle於記憶體取截圖)
            sc.screen = async () => screenImg
        })
        after(function () {
            sc.screen = origScreen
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
                fs.writeFileSync(fp, screenImg)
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
