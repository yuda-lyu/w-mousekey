import assert from 'assert'
import path from 'path'
import fs from 'fs'
import cp from 'child_process'
import sharp from 'sharp'
import { mock } from 'node:test'
import sc from '../src/screen.mjs'
import mk from '../src/mousekey.mjs'
import compare from '../src/compare.mjs'
import ckPic from '../src/ckPic.mjs'
import ckPics from '../src/ckPics.mjs'
import waitPics from '../src/waitPics.mjs'
import runScp from '../src/runScp.mjs'
import { testDir, imgsDir, ensureImages } from './tools/helper.mjs'
import { setBinEnv, toolsDir } from './tools/binEnv.mjs'
import { makeRecorder, flush } from './tools/traceRecorder.mjs'
import { rmTree } from './tools/rmTree.mjs'

//數值與布林opt之檢測與轉換(主控跨套件規格dspec〈輸入參數之檢測機制〉): K3(給了而非該種類者視為未給、改用預設; 決定寫入目標之路徑opt則拒絕)、
//K4(數字字串一經判為數字即用轉換後之值)、K5(布林與數字不互轉)、V4(opt須為一般物件)、V17(檢測先於副作用)。
//螢幕截圖(sc.screenSave)與滑鼠(mk.mouseClick、mk.mouseDrag)以測試替身供給/記錄, 影像比對走真實實作; 不需桌面、瀏覽器與執行檔
describe('opt值之檢測與轉換', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'optValues')
    let picDir = path.join(dir, 'pic')
    let tmpDir = path.join(dir, 'tmp')
    let fpScreen = path.join(dir, 'screen.png')
    let orig = { screen: sc.screen, screenSave: sc.screenSave, mouseClick: mk.mouseClick, mouseDrag: mk.mouseDrag, calcSimilarityAndDraw: compare.calcSimilarityAndDraw }
    let screenPresent = null //400x240灰底, 目標圖(80x80)左上角於(120,70), 故中心為(160,110)
    let screenAbsent = null //同底, 只有另一張不同之圖
    let frames = []
    let shots = []
    let clicks = []
    let drags = []
    let nShot = 0

    let base = (more) => ({ fdTar: picDir, fdTmp: tmpDir, x: 0, y: 0, width: 400, height: 240, threshold: 0.9, ...more })

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(picDir, { recursive: true })
        fs.mkdirSync(tmpDir, { recursive: true })
        fs.copyFileSync(path.join(imgsDir, 'target.png'), path.join(picDir, 'target.png'))

        let bg = () => sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
        screenPresent = await bg().composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()
        screenAbsent = await bg().composite([{ input: path.join(imgsDir, 'btn_c.png'), left: 120, top: 70 }]).png().toBuffer()
        fs.writeFileSync(fpScreen, screenPresent)

        //替身: 依序供給frames(用盡則重複最後一張); 只寫入測試暫存夾內之路徑(修前版或變異可能指向他處, 不得寫到版控或套件根)
        sc.screenSave = async (x, y, width, height, fp) => {
            let img = frames[Math.min(nShot, frames.length - 1)]
            nShot++
            shots.push([x, y, width, height])
            if (path.resolve(fp).startsWith(path.resolve(dir) + path.sep)) {
                fs.writeFileSync(fp, img)
            }
            return img
        }
        sc.screen = async () => screenPresent //screenAndDrawCircle之截圖
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
        }
        mk.mouseDrag = async (x1, y1, x2, y2) => {
            drags.push([x1, y1, x2, y2])
        }
    })

    after(function () {
        sc.screen = orig.screen
        sc.screenSave = orig.screenSave
        mk.mouseClick = orig.mouseClick
        mk.mouseDrag = orig.mouseDrag
        compare.calcSimilarityAndDraw = orig.calcSimilarityAndDraw
        mock.timers.reset()
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        frames = [screenPresent]
        shots = []
        clicks = []
        drags = []
        nShot = 0
        compare.calcSimilarityAndDraw = orig.calcSimilarityAndDraw
    })


    describe('compare之繪製opt', function () {

        let pix = async (fp) => sharp(fp).raw().toBuffer()
        let drawn = async (name, opt) => {
            let fp = path.join(dir, `${name}.png`)
            await compare.calcSimilarityAndDraw(path.join(picDir, 'target.png'), fpScreen, 1, fp, opt)
            return pix(fp)
        }
        let circled = async (name, opt) => {
            let fp = path.join(dir, `${name}.png`)
            await compare.screenAndDrawCircle(0, 0, 400, 240, 160, 110, fp, opt)
            return pix(fp)
        }

        it('drawBorderWidth: 數字字串轉為數值後繪製, 與同值之數字完全相同(且與預設2不同)', async function () {
            let num = await drawn('bw-num', { drawBorderWidth: 5 })
            let str = await drawn('bw-str', { drawBorderWidth: '5' })
            let def = await drawn('bw-def', {})
            //鑑別力: 線寬5與預設2之像素須不同
            assert.strictEqual(num.equals(def), false, '合成圖無法分辨線寬')
            //spec K4: 數字字串經判為數字後使用轉換值
            assert.strictEqual(str.equals(num), true)
        })

        it('drawBorderWidth: 非有效整數或超出OpenCV線寬上限(32767)者取預設2, 不拋錯', async function () {
            let def = await drawn('bw-def2', {})
            //spec K3/K6: Infinity、'0x10'、非整數、非正數、布林、超出範圍皆視為未給
            for (let [i, v] of [Infinity, '0x10', 2.5, -1, 0, true, 32768, 'abc', null].entries()) {
                let r = await drawn(`bw-bad${i}`, { drawBorderWidth: v })
                assert.strictEqual(r.equals(def), true, `drawBorderWidth=${typeof v}:${String(v)}`)
            }
            //上界之內仍照給定值(不被當成超出範圍)
            let max = await drawn('bw-max', { drawBorderWidth: 32767 })
            assert.strictEqual(max.equals(def), false)
        })

        it('screenAndDrawCircle之drawCircleRadius與drawBorderWidth: 數字字串轉為數值, 非有效者取預設', async function () {
            let def = await circled('cr-def', {})
            //兩鍵各自單獨給定, 否則另一鍵之改變會掩蓋本鍵未被採用
            let rNum = await circled('cr-r-num', { drawCircleRadius: 20 })
            let wNum = await circled('cr-w-num', { drawBorderWidth: 6 })
            assert.strictEqual(rNum.equals(def), false, '合成圖無法分辨半徑')
            assert.strictEqual(wNum.equals(def), false, '合成圖無法分辨線寬')
            assert.strictEqual(rNum.equals(wNum), false)
            //spec K4
            let rStr = await circled('cr-r-str', { drawCircleRadius: '20' })
            assert.strictEqual(rStr.equals(rNum), true)
            let wStr = await circled('cr-w-str', { drawBorderWidth: '6' })
            assert.strictEqual(wStr.equals(wNum), true)
            //spec K3
            for (let [i, v] of [Infinity, 1e10, '0x10', 2.5, -1, true].entries()) {
                let r = await circled(`cr-bad${i}`, { drawCircleRadius: v })
                assert.strictEqual(r.equals(def), true, `drawCircleRadius=${typeof v}:${String(v)}`)
            }
            //spec K3: 線寬超出OpenCV上限(32767)者亦取預設
            for (let [i, v] of [Infinity, 32768, 'abc', true, 0].entries()) {
                let bw = await circled(`cr-bw-bad${i}`, { drawBorderWidth: v })
                assert.strictEqual(bw.equals(def), true, `drawBorderWidth=${String(v)}`)
            }
        })

        //quiet, 靜音console.log之期間執行fn(wsemi color.mjs於解析失敗時先console.log(err)再拋錯, 與被測物無關之雜訊)
        let quiet = async (fn) => {
            let log = console.log
            console.log = () => {}
            try {
                return await fn()
            }
            finally {
                console.log = log
            }
        }

        it('drawBorderColor: 可解析之顏色字串(名稱、#十六進位、rgb())照所給繪製, 兩個函數同一判定; 與預設(#f00)不同', async function () {
            //spec K3: 有效者採用; 鑑別力: 藍(#00f)與預設紅之像素須不同
            let def = await drawn('bc-def', {})
            let defC = await circled('bc-c-def', {})
            let blue = await drawn('bc-blue', { drawBorderColor: '#00f' })
            let blueC = await circled('bc-c-blue', { drawBorderColor: '#00f' })
            assert.strictEqual(blue.equals(def), false, '合成圖無法分辨線色(calcSimilarityAndDraw)')
            assert.strictEqual(blueC.equals(defC), false, '合成圖無法分辨線色(screenAndDrawCircle)')
            for (let [i, v] of ['blue', 'rgb(0, 0, 255)', '#0000ff', ' #00f '].entries()) {
                let r = await drawn(`bc-ok${i}`, { drawBorderColor: v })
                assert.strictEqual(r.equals(blue), true, `calcSimilarityAndDraw drawBorderColor=${v}`)
                let rc = await circled(`bc-c-ok${i}`, { drawBorderColor: v })
                assert.strictEqual(rc.equals(blueC), true, `screenAndDrawCircle drawBorderColor=${v}`)
            }
        })

        it('drawBorderColor: 非字串、空字串、無法解析者取預設\'#f00\'(原為拋invalid color), 不拋錯, 兩個函數皆然', async function () {
            //spec 〈輸入參數之檢測機制〉K3: 不影響安全之選項無效即取預設; 與合成圖之鑑別力: 預設紅須不同於藍
            let def = await drawn('bc-def2', {})
            let defC = await circled('bc-c-def2', {})
            let blue = await drawn('bc-blue2', { drawBorderColor: '#00f' })
            assert.strictEqual(blue.equals(def), false, '合成圖無法分辨線色')
            let bad = ['zzz', 'SECRET99', '#ggg', '#00f8', '', '  ', 5, true, false, null, {}, [], () => '#00f']
            for (let [i, v] of bad.entries()) {
                let label = `drawBorderColor=${typeof v}`
                let r = await quiet(() => drawn(`bc-bad${i}`, { drawBorderColor: v }))
                assert.ok(r.equals(def), `calcSimilarityAndDraw ${label}`)
                let rc = await quiet(() => circled(`bc-c-bad${i}`, { drawBorderColor: v }))
                assert.ok(rc.equals(defC), `screenAndDrawCircle ${label}`)
            }
        })

        it('drawBorderColor: 無效者於opt.debug為true時以funLog警告(同其他鍵, 每tag一次), 訊息不含所給之值; 有效者與debug未開者不警告', async function () {
            let secret = 'SECRET-COLOR-99'
            //警告之去重表為行程內共用(每個tag與key一次): debug未開(含'true'字串、其他非true之值)與有效者之檢查須先於會警告者, 否則被去重而斷言失去鑑別力
            let none = []
            let warnOrig = console.warn
            console.warn = (m) => none.push(m)
            try {
                await quiet(() => drawn('bc-dbg-off', { drawBorderColor: secret, funLog: (m) => none.push(m) }))
                await quiet(() => circled('bc-dbg-off2', { drawBorderColor: secret, debug: 'true', funLog: (m) => none.push(m) }))
                await quiet(() => drawn('bc-dbg-off3', { drawBorderColor: secret, debug: 1, funLog: (m) => none.push(m) }))
                await drawn('bc-dbg-ok', { drawBorderColor: '#00f', debug: true, funLog: (m) => none.push(m) })
                await circled('bc-dbg-ok2', { drawBorderColor: '#00f', debug: true, funLog: (m) => none.push(m) })
            }
            finally {
                console.warn = warnOrig
            }
            assert.deepStrictEqual(none, [], 'debug未開(非true)與有效者不得警告')
            let msgsA = []
            await quiet(() => drawn('bc-dbg-a', { drawBorderColor: secret, debug: true, funLog: (m, info) => msgsA.push([m, info]) }))
            assert.strictEqual(msgsA.length, 1, 'calcSimilarityAndDraw應警告一次')
            assert.strictEqual(msgsA[0][0], '[w-mousekey calcSimilarityAndDraw] invalid opt.drawBorderColor: must be a valid color string, using default \'#f00\'')
            assert.deepStrictEqual(msgsA[0][1], { fn: 'w-mousekey calcSimilarityAndDraw', reason: 'invalid', key: 'drawBorderColor' })
            assert.ok(!msgsA[0][0].includes(secret), '警告不得含所給之值')
            //再給一次無效值: 同tag同key不重複警告
            let again = []
            await quiet(() => drawn('bc-dbg-a2', { drawBorderColor: secret, debug: true, funLog: (m) => again.push(m) }))
            assert.deepStrictEqual(again, [])
            //另一個函數有自己之tag
            let msgsB = []
            await quiet(() => circled('bc-dbg-b', { drawBorderColor: secret, debug: true, funLog: (m, info) => msgsB.push([m, info]) }))
            assert.strictEqual(msgsB.length, 1, 'screenAndDrawCircle應警告一次')
            assert.strictEqual(msgsB[0][0], '[w-mousekey screenAndDrawCircle] invalid opt.drawBorderColor: must be a valid color string, using default \'#f00\'')
            assert.deepStrictEqual(msgsB[0][1], { fn: 'w-mousekey screenAndDrawCircle', reason: 'invalid', key: 'drawBorderColor' })
            assert.ok(!msgsB[0][0].includes(secret))
        })

        it('useToGray: 只收布林(B1), 字串\'true\'視為未給(取預設false)', async function () {
            //畫面無目標圖時, 灰階(相關係數)與彩色(平方差)之相似度不同, 故可分辨所採模式
            let fpOther = path.join(dir, 'screen-other.png')
            fs.writeFileSync(fpOther, screenAbsent)
            //spec K5: 布林類只收true/false
            let a = await compare.calcSimilarity(path.join(picDir, 'target.png'), fpOther, 1, { useToGray: 'true' })
            let b = await compare.calcSimilarity(path.join(picDir, 'target.png'), fpOther, 1, { useToGray: false })
            let c = await compare.calcSimilarity(path.join(picDir, 'target.png'), fpOther, 1, { useToGray: true })
            assert.deepStrictEqual(a, b)
            assert.notStrictEqual(c.similarity, b.similarity, '合成圖無法分辨灰階與彩色比對')
        })
    })


    describe('ckPic之數值opt', function () {

        it('dx、dy之數字字串轉為數值後相加, 不得字串串接', async function () {
            let r = await ckPic('target', base({ dx: '5', dy: '-5' }))
            //spec K4: 中心(160,110)加偏移(5,-5)
            assert.strictEqual(r, true)
            assert.deepStrictEqual(clicks, [[165, 105]])
        })

        it('x、y、width、height之數字字串轉為數值: 截圖區域與點擊座標皆為數值', async function () {
            await ckPic('target', base({ x: '10', y: ' 20 ', width: '400', height: '240' }))
            //spec K4: 擷取區域與點擊座標用轉換後之值(中心加區域偏移)
            assert.deepStrictEqual(shots, [[10, 20, 400, 240]])
            assert.deepStrictEqual(clicks, [[170, 130]])
        })

        it('x、y、width、height(決定位置): 給了而非有效整數或超出範圍即拒絕, 不截圖不點擊', async function () {
            //spec §11: 改用預設會使實體輸入靜默落在他處之鍵, 給了而無效即拒絕
            for (let [key, v, desc] of [['x', 1.5, 'a non-negative integer'], ['y', -1, 'a non-negative integer'], ['width', 0, 'a positive integer'], ['height', Infinity, 'a positive integer']]) {
                await assert.rejects(() => ckPic('target', base({ [key]: v })), { message: `invalid opt.${key}: must be ${desc}` }, key)
            }
            assert.deepStrictEqual([shots, clicks], [[], []])
        })

        it('dx、dy(決定位置): null取預設0; 給了而非有效數字即拒絕, 不點擊', async function () {
            await ckPic('target', base({ dx: null, dy: null }))
            //spec V5
            assert.deepStrictEqual(clicks, [[160, 110]])
            clicks = []
            shots = []
            for (let key of ['dx', 'dy']) {
                for (let v of [Infinity, true, 'abc', '0x5', '', NaN]) {
                    //spec §11
                    await assert.rejects(() => ckPic('target', base({ [key]: v })), { message: `invalid opt.${key}: must be a valid number` }, `${key}=${typeof v}:${String(v)}`)
                }
            }
            assert.deepStrictEqual([shots, clicks], [[], []])
        })

        it('withDrag之dx1、dy1、dx2、dy2: 數字字串轉為數值; 給了而非有效數字即拒絕, 不拖曳', async function () {
            await ckPic('target', base({ withClick: false, withDrag: true, dx1: '1', dy1: 2, dx2: '3', dy2: null }))
            //spec K4/V5
            assert.deepStrictEqual(drags, [[161, 112, 163, 110]])
            drags = []
            for (let key of ['dx1', 'dy1', 'dx2', 'dy2']) {
                //spec §11
                await assert.rejects(() => ckPic('target', base({ withClick: false, withDrag: true, [key]: 'abc' })), { message: `invalid opt.${key}: must be a valid number` }, key)
            }
            assert.deepStrictEqual(drags, [])
        })

        it('threshold(是否點擊之閘門): 數字字串轉為數值; null取預設0.9; 給了而非有效數字或超出-1至1即拒絕, 不截圖不點擊', async function () {
            //spec K4: '0.5'作為0.5; 目標圖在畫面上時通過
            assert.strictEqual(await ckPic('target', base({ threshold: '0.5', withClick: false })), true)
            //spec §11: 決定是否送出實體輸入之鍵, 給了而無效即拒絕
            //spec 範圍(相似度之值域為-1至1, 範圍外恆通過或恆不通過): 超出範圍者(含誤用百分比之90)拒絕
            for (let v of [Infinity, true, 'abc', '', {}, '1.5', 2, 90, -1.0000001, '-5']) {
                shots = []
                await assert.rejects(() => ckPic('target', base({ threshold: v })), { message: 'invalid opt.threshold: must be a number from -1 to 1' }, `threshold=${typeof v}:${String(v)}`)
                assert.deepStrictEqual([shots, clicks], [[], []])
            }
            //spec V5: null視為未給(不得當0): 畫面無目標圖時不通過
            frames = [screenAbsent]
            assert.strictEqual(await ckPic('target', base({ threshold: null })), false)
            assert.deepStrictEqual(clicks, [])
        })

        it('withDrag只收布林: 給了而非布林即拒絕, 不截圖不拖曳; null取預設false', async function () {
            for (let v of ['false', 'true', 1, 0, 'n', {}]) {
                //spec §11: 安全相關之鍵給了而無效即拒絕
                await assert.rejects(() => ckPic('target', base({ withClick: false, withDrag: v })), { message: 'invalid opt.withDrag: must be a boolean' }, `withDrag=${typeof v}:${String(v)}`)
            }
            assert.deepStrictEqual([shots, drags, clicks], [[], [], []])
            await ckPic('target', base({ withClick: false, withDrag: null }))
            assert.deepStrictEqual(drags, [])
            await ckPic('target', base({ withClick: false, withDrag: true }))
            assert.strictEqual(drags.length, 1)
        })

        it('withClick只收布林: 給了而非布林(含\'false\'、0)即拒絕, 不截圖不點擊; null取預設true', async function () {
            for (let v of ['false', 'true', 0, 1, '', 'abc']) {
                //spec §11: \'false\'、0不得被當成未給而點擊
                await assert.rejects(() => ckPic('target', base({ withClick: v })), { message: 'invalid opt.withClick: must be a boolean' }, `withClick=${typeof v}:${String(v)}`)
            }
            assert.deepStrictEqual([shots, clicks], [[], []])
            await ckPic('target', base({ withClick: null }))
            assert.strictEqual(clicks.length, 1)
            clicks = []
            await ckPic('target', base({ withClick: false }))
            assert.deepStrictEqual(clicks, [])
        })

        //label, 樣本之標籤(不可字串化者只取型別)
        let label = (v) => {
            try {
                return `${typeof v}:${String(v)}`
            }
            catch {
                return typeof v
            }
        }

        it('modeCompare(比對方式): \'color\'以彩色、\'gray\'與未給、null以灰階比對(正向對照)', async function () {
            let seen = []
            compare.calcSimilarityAndDraw = async (a, b, c, d, o) => {
                seen.push(o.useToGray)
                return orig.calcSimilarityAndDraw(a, b, c, d, o)
            }
            for (let v of ['color', 'gray', undefined, null]) {
                await ckPic('target', base({ withClick: false, modeCompare: v }))
            }
            //spec: 只有'color'為彩色(useToGray=false); 'gray'與未給、null(V5)為灰階
            assert.deepStrictEqual(seen, [false, true, true, true])
        })

        it('modeCompare(比對方式): 給了而非\'gray\'、\'color\'即拒絕, 不改用灰階、不截圖不點擊', async function () {
            let seen = []
            compare.calcSimilarityAndDraw = async (a, b, c, d, o) => {
                seen.push(o.useToGray)
                return orig.calcSimilarityAndDraw(a, b, c, d, o)
            }
            for (let v of ['abc', 'GRAY', 'Color', ' gray', 'gray ', '', 5, 0, true, false, {}, [], ['gray'], new String('gray')]) { // eslint-disable-line no-new-wrappers
                //spec 主控裁示(第906項): 決定比對方式之鍵給了而無效即拒絕, 不改用灰階(dspec §11 K3例外、S3); 訊息固定、不含給定值(K9、V19)
                await assert.rejects(() => ckPic('target', base({ modeCompare: v })), { message: `invalid opt.modeCompare: must be one of 'gray', 'color'` }, label(v))
            }
            assert.deepStrictEqual([seen, shots, clicks, drags], [[], [], [], []])
        })

        //以夾具內之暫存夾為工作目錄執行: 應被拒之輸入若被放行(舊版或變異), 其預設相對路徑'./_tmp'亦落在夾具內
        let inFixture = async (f) => {
            let cwd = process.cwd()
            process.chdir(tmpDir)
            try {
                await f()
            }
            finally {
                process.chdir(cwd)
            }
        }
        let assertNoAction = () => {
            assert.deepStrictEqual([shots, clicks, drags], [[], [], []])
            assert.strictEqual(fs.existsSync(path.join(tmpDir, '_tmp')), false, '不得建立任何資料夾')
        }

        it('fdTmp(寫入目標)給了而無效即拒絕, 先於任何截圖、寫入與滑鼠動作; 訊息不回顯輸入值', async function () {
            await inFixture(async () => {
                //spec dspec §11: 決定寫入目標之路徑opt給了而無效即拒絕(V19、K9、V17)
                //1146⑫/MK5: 經rd.strictPath(chkPath之單一實作), 訊息為其V19字串; 純空白(含全形空白)亦拒絕(path.resolve後成為名稱為空白之資料夾)
                let wants = [
                    [5, 'invalid opt.fdTmp: must be a non-empty string'],
                    ['', 'invalid opt.fdTmp: must be a non-empty string'],
                    [true, 'invalid opt.fdTmp: must be a non-empty string'],
                    [{}, 'invalid opt.fdTmp: must be a non-empty string'],
                    ['a\0b', 'invalid opt.fdTmp: must not contain a NUL character'],
                    ['   ', 'invalid opt.fdTmp: must be a non-blank string'],
                    ['　', 'invalid opt.fdTmp: must be a non-blank string'],
                    ['\t\n', 'invalid opt.fdTmp: must be a non-blank string'],
                ]
                for (let [v, message] of wants) {
                    await assert.rejects(() => ckPic('target', base({ fdTmp: v })), { message }, `fdTmp=${typeof v}:${JSON.stringify(v)}`)
                }
                assertNoAction()
            })
        })

        it('opt非一般物件(字串、陣列、類別實例)即拒絕: 讀寫入目標之鍵採嚴格讀取', async function () {
            await inFixture(async () => {
                //spec V4: 讀寫入目標鍵之函數自動拒非一般物件之opt
                class Opt {}
                for (let v of ['abc', [], new Opt()]) {
                    await assert.rejects(() => ckPic('target', v), { message: 'invalid opt: must be a readable object' })
                }
                assertNoAction()
            })
        })

        it('只讀opt之自有屬性: 繼承屬性不採用', async function () {
            //影像比對以替身回固定結果: 污染Object.prototype期間不得呼叫opencv(其內部以for-in走訪物件)
            compare.calcSimilarityAndDraw = async () => ({ similarity: 1, x: 120, y: 70, width: 80, height: 80 })
            //spec V4: 只讀自有屬性
            Object.prototype.dx = 5 // eslint-disable-line no-extend-native
            try {
                await ckPic('target', base({}))
            }
            finally {
                delete Object.prototype.dx
            }
            assert.deepStrictEqual(clicks, [[160, 110]])
        })

        it('fdTar(比對之目標圖所在夾): 給了而非非空字串即拒絕, 不改用預設夾、不截圖不點擊', async function () {
            let cwd = process.cwd()
            //工作目錄設為夾具根: 其下之./pic內有目標圖, 無效值若改用預設夾即會比對並點擊(修前之行為)
            process.chdir(dir)
            try {
                for (let v of [12345, '', true, {}, [], [picDir], new String(picDir)]) { // eslint-disable-line no-new-wrappers
                    //spec 主控裁示(第906項): 決定比對對象之鍵給了而無效即拒絕(dspec §11 K3例外、S1只收原始字串); 訊息固定、不含給定值(K9、V19)
                    await assert.rejects(() => ckPic('target', base({ fdTar: v })), { message: 'invalid opt.fdTar: must be a non-empty string' }, label(v))
                }
                //1146⑫/MK5: 經rd.strictPath, 純空白與含NUL亦拒絕(單一實作chkPath之訊息)
                for (let [v, message] of [['   ', 'invalid opt.fdTar: must be a non-blank string'], ['　', 'invalid opt.fdTar: must be a non-blank string'], ['a\0b', 'invalid opt.fdTar: must not contain a NUL character']]) {
                    await assert.rejects(() => ckPic('target', base({ fdTar: v })), { message }, `fdTar=${JSON.stringify(v)}`)
                }
                assert.deepStrictEqual([shots, clicks, drags], [[], [], []])
            }
            finally {
                process.chdir(cwd)
            }
        })

        it('fdTar: 有效路徑照用; 未給與null取預設\'./pic\'; 資料夾不存在之檢查照舊(正向對照)', async function () {
            let cwd = process.cwd()
            //spec: 有效之路徑照用
            assert.strictEqual(await ckPic('target', base({})), true)
            assert.deepStrictEqual(clicks, [[160, 110]])
            process.chdir(dir)
            try {
                for (let v of [undefined, null]) {
                    clicks = []
                    //spec V5: 未給與null取預設'./pic'(此工作目錄下為夾具之pic夾, 故照常比對並點擊)
                    assert.strictEqual(await ckPic('target', base({ fdTar: v })), true, label(v))
                    assert.deepStrictEqual(clicks, [[160, 110]], label(v))
                }
            }
            finally {
                process.chdir(cwd)
            }
            process.chdir(tmpDir) //此夾下無./pic
            try {
                //資料夾不存在之檢查照舊(仍拒絕), 訊息為固定詞彙(dspec K9、V19: 不回顯路徑, 見下一案)
                await assert.rejects(() => ckPic('target', { fdTmp: tmpDir }), { message: 'invalid opt.fdTar: must be an existing folder' })
            }
            finally {
                process.chdir(cwd)
            }
        })

        it('fdTar不存在、圖檔不存在: 訊息為固定詞彙且不含給定之路徑與名稱, 先於截圖與滑鼠動作(MK10、dspec K9)', async function () {
            //spec dspec K9/V20: 訊息以「哪個參數、應為何種」定位, 不回顯輸入值; 路徑與名稱皆為使用者給定之輸入, 以含特徵字串之值斷言訊息不含之
            let secretDir = path.join(dir, 'SECRETDIR99', 'nofolder')
            await assert.rejects(
                () => ckPic('target', base({ fdTar: secretDir })),
                (err) => {
                    assert.strictEqual(err.message, 'invalid opt.fdTar: must be an existing folder')
                    assert.ok(!err.message.includes('SECRETDIR99') && !err.message.includes(dir), 'fdTar之訊息不得含給定之路徑')
                    return true
                }
            )
            //fdTar為既有之檔案(非資料夾)亦同
            let fpAsDir = path.join(dir, 'SECRETFILE99.txt')
            fs.writeFileSync(fpAsDir, 'x')
            await assert.rejects(
                () => ckPic('target', base({ fdTar: fpAsDir })),
                (err) => {
                    assert.strictEqual(err.message, 'invalid opt.fdTar: must be an existing folder')
                    assert.ok(!err.message.includes('SECRETFILE99'), 'fdTar之訊息不得含給定之路徑')
                    return true
                }
            )
            //fdTar存在而圖檔不存在: 名稱與路徑皆不回顯
            await assert.rejects(
                () => ckPic('SECRETNAME99', base({})),
                (err) => {
                    assert.strictEqual(err.message, 'invalid name: must be the name of an existing png file in opt.fdTar')
                    assert.ok(!err.message.includes('SECRETNAME99') && !err.message.includes(picDir) && !err.message.includes('.png'), '圖檔之訊息不得含給定之名稱或路徑')
                    return true
                }
            )
            //先於截圖與滑鼠動作
            assert.deepStrictEqual([shots, clicks, drags], [[], [], []])
        })

        it('fdTmp: 未給與null取預設\'./_tmp\'(以工作目錄下建夾並寫入截圖與標示圖為證)', async function () {
            let cwd = process.cwd()
            let fdDefault = path.join(dir, '_tmp')
            process.chdir(dir)
            try {
                for (let v of [undefined, null]) {
                    rmTree(fdDefault)
                    clicks = []
                    //spec V5: 未給與null取預設'./_tmp'(此工作目錄下為夾具之_tmp夾, 照常比對並點擊, 產物寫入該夾)
                    assert.strictEqual(await ckPic('target', base({ fdTmp: v })), true, label(v))
                    assert.deepStrictEqual(clicks, [[160, 110]], label(v))
                    assert.ok(fs.existsSync(path.join(fdDefault, 'target.all.png')), `${label(v)}: 截圖須寫入./_tmp`)
                    assert.ok(fs.existsSync(path.join(fdDefault, 'target.det.png')), `${label(v)}: 標示圖須寫入./_tmp`)
                }
            }
            finally {
                process.chdir(cwd)
                rmTree(fdDefault)
            }
        })
    })


    //輸入矩陣(dspec §8 V24): 各數值、布林鍵「實際採用之值」以替身觀察; 影像比對以固定結果取代(不走opencv)
    describe('ckPic之opt輸入矩陣', function () {

        let useStubCompare = (similarity = 1) => {
            compare.calcSimilarityAndDraw = async () => ({ similarity, x: 120, y: 70, width: 80, height: 80 })
        }
        //數值類之無效樣本(整數與實數皆無效者)
        let badNum = ['-', 'NP', '', '  ', '0x10', null, undefined, true, 'true', NaN, Infinity, -Infinity, 'Infinity', BigInt(5), new Number(1), {}, [], [7]] // eslint-disable-line no-new-wrappers
        let tag = (v) => {
            try {
                return `${typeof v}:${String(v)}`
            }
            catch {
                return typeof v
            }
        }
        let clear = () => {
            shots = []
            clicks = []
            drags = []
        }

        it('整數鍵x、y、width、height: 有效(含數字字串)取轉換值, null與未給取預設, 其餘拒絕', async function () {
            useStubCompare()
            let defs = { x: 0, y: 0, width: 1920, height: 1080 }
            let order = ['x', 'y', 'width', 'height']
            for (let key of order) {
                for (let v of [7, '7', ' 7 ', '7e0', '7.0']) {
                    clear()
                    await ckPic('target', base({ [key]: v, withClick: false }))
                    //spec K4
                    assert.strictEqual(shots[0][order.indexOf(key)], 7, `${key}=${tag(v)}`)
                }
                for (let v of [null, undefined]) {
                    clear()
                    await ckPic('target', base({ [key]: v, withClick: false }))
                    //spec V5
                    assert.strictEqual(shots[0][order.indexOf(key)], defs[key], `${key}=${tag(v)}`)
                }
                //spec: x、y為非負整數(下限0), width、height為正整數(下限1)
                let min = (key === 'x' || key === 'y') ? 0 : 1
                for (let v of [min, String(min)]) {
                    clear()
                    await ckPic('target', base({ [key]: v, withClick: false }))
                    assert.strictEqual(shots[0][order.indexOf(key)], min, `${key}=${tag(v)}`)
                }
                //整數鍵之無效另含非整數、非安全整數、負數(width、height另含0)
                let bad = [...badNum.filter((v) => v !== null && v !== undefined), 1.5, '1.5', -1, '-1', '9007199254740993', 2 ** 60]
                if (key === 'width' || key === 'height') {
                    bad.push(0)
                }
                let desc = (key === 'x' || key === 'y') ? 'a non-negative integer' : 'a positive integer'
                clear()
                for (let v of bad) {
                    //spec §11、K6
                    await assert.rejects(() => ckPic('target', base({ [key]: v })), { message: `invalid opt.${key}: must be ${desc}` }, `${key}=${tag(v)}`)
                }
                assert.deepStrictEqual([shots, clicks], [[], []], key)
            }
        })

        it('實數鍵dx、dy、dx1、dy1、dx2、dy2: 有效(含小數、負數、數字字串)取轉換值, null與未給取預設0, 其餘拒絕', async function () {
            useStubCompare()
            //[給定值, 採用值]
            let good = [[7, 7], ['7', 7], [' -7 ', -7], ['1.5', 1.5], [-0.25, -0.25], ['+2e1', 20]]
            let obs = {
                dx: () => clicks[0][0] - 160,
                dy: () => clicks[0][1] - 110,
                dx1: () => drags[0][0] - 160,
                dy1: () => drags[0][1] - 110,
                dx2: () => drags[0][2] - 160,
                dy2: () => drags[0][3] - 110,
            }
            for (let [key, get] of Object.entries(obs)) {
                for (let [v, want] of good) {
                    clear()
                    await ckPic('target', base({ [key]: v, withDrag: true }))
                    //spec K4
                    assert.strictEqual(get(), want, `${key}=${tag(v)}`)
                }
                for (let v of [null, undefined]) {
                    clear()
                    await ckPic('target', base({ [key]: v, withDrag: true }))
                    //spec V5
                    assert.strictEqual(get(), 0, `${key}=${tag(v)}`)
                }
                clear()
                for (let v of badNum.filter((x) => x !== null && x !== undefined)) {
                    //spec §11
                    await assert.rejects(() => ckPic('target', base({ [key]: v, withDrag: true })), { message: `invalid opt.${key}: must be a valid number` }, `${key}=${tag(v)}`)
                }
                assert.deepStrictEqual([shots, clicks, drags], [[], [], []], key)
            }
        })

        it('threshold: 有效數字(含字串)取轉換值, null與未給取預設0.9, 其餘拒絕', async function () {
            //相似度固定0.5: 以是否通過分辨門檻之採用值
            useStubCompare(0.5)
            let pass = async (v) => ckPic('target', base({ threshold: v, withClick: false }))
            //範圍之界(含界值-1、1)照收: -1恆通過(相似度0.5高於-1)、1不通過
            for (let v of [0.4, '0.4', ' .4 ', -1, '-1']) {
                assert.strictEqual(await pass(v), true, `threshold=${tag(v)}`)
            }
            for (let v of [0.6, '0.6', 1, '1', '0.99']) {
                assert.strictEqual(await pass(v), false, `threshold=${tag(v)}`)
            }
            //spec 範圍: 界外一律拒絕(原'2'恆不通過、-5恆通過), 不截圖
            shots = []
            for (let v of [2, '2', 1.0000001, '1.0000001', -1.0000001, '-5', 90, '-1e3']) {
                await assert.rejects(() => pass(v), { message: 'invalid opt.threshold: must be a number from -1 to 1' }, `threshold=${tag(v)}`)
            }
            assert.deepStrictEqual(shots, [])
            //spec V5: 未給與null取預設0.9, 且門檻為嚴格大於: 以相似度略高於0.9與恰為0.9兩點釘住採用值
            for (let v of [null, undefined]) {
                useStubCompare(0.9000001)
                assert.strictEqual(await pass(v), true, `threshold=${tag(v)}`)
                useStubCompare(0.9)
                assert.strictEqual(await pass(v), false, `threshold=${tag(v)}`)
            }
            //spec §11: 其餘給定值拒絕
            useStubCompare()
            clear()
            for (let v of badNum.filter((x) => x !== null && x !== undefined)) {
                await assert.rejects(() => pass(v), { message: 'invalid opt.threshold: must be a number from -1 to 1' }, `threshold=${tag(v)}`)
            }
            assert.deepStrictEqual(shots, [])
        })

        it('布林鍵withClick、withDrag: 只收true、false; null與未給取各自預設; 其餘各鍵單獨給定即拒絕', async function () {
            useStubCompare()
            //spec V5
            for (let v of [null, undefined]) {
                clear()
                await ckPic('target', base({ withClick: v, withDrag: v }))
                assert.deepStrictEqual([clicks.length, drags.length], [1, 0], `${tag(v)}`)
            }
            //spec §11、K5
            let samples = ['true', 'false', 'TRUE', 1, 0, '1', 'y', 'n', '', {}, [], NaN]
            clear()
            for (let key of ['withClick', 'withDrag']) {
                for (let v of samples) {
                    await assert.rejects(() => ckPic('target', base({ [key]: v })), { message: `invalid opt.${key}: must be a boolean` }, `${key}=${tag(v)}`)
                }
            }
            assert.deepStrictEqual([shots, clicks, drags], [[], [], []])
            clear()
            await ckPic('target', base({ withClick: false, withDrag: true }))
            assert.deepStrictEqual([clicks.length, drags.length], [0, 1])
            clear()
            await ckPic('target', base({ withClick: true, withDrag: false }))
            assert.deepStrictEqual([clicks.length, drags.length], [1, 0])
        })

        it('opt.debug=true: ckPic之鍵皆為拒絕類, 無效即拒絕而不警告; waitPics之timeDelay改用預設時輸出警告; 皆不含給定值', async function () {
            useStubCompare()
            let msgs = []
            let err = await ckPic('target', base({ modeCompare: 'zzz-secret', debug: true, funLog: (m) => msgs.push(m) })).then(() => null, (e) => e)
            //spec 主控裁示(第906項): modeCompare給了而無效即拒絕(不改用預設, 故無「改用預設」之警告); K9訊息不含給定值
            assert.ok(err && err.message === `invalid opt.modeCompare: must be one of 'gray', 'color'`, 'modeCompare無效須拒絕')
            assert.deepStrictEqual([msgs, shots, clicks], [[], [], []])
            //spec K3(opt.debug)、K9: 非拒絕類之鍵改用預設時警告
            let r = await waitPics('target', base({ numMax: 1, timeDelay: 'zzz-secret', withClick: false, debug: true, funLog: (m) => msgs.push(m) }))
            assert.strictEqual(r, true)
            assert.deepStrictEqual(msgs, ['[w-mousekey waitPics] invalid opt.timeDelay: must be a number from 0 to 2147483647, using default 1500'])
        })
    })


    describe('waitPics之數值opt', function () {

        //首張截圖無目標圖, 之後有: 修前版之numMax=Infinity亦能於第2輪結束
        let missThenHit = () => {
            frames = [screenAbsent, screenPresent]
        }
        let opt = (more) => base({ numMax: 3, timeDelay: 1, withClick: false, ...more })

        it('numMax: 數字字串轉為數值並以之為輪數上限, 事件之numMax為number', async function () {
            frames = [screenAbsent] //一直沒有目標圖: 須恰好跑滿上限
            let rec = makeRecorder()
            let r = await waitPics('target', opt({ numMax: '2', onTrace: rec.onTrace }))
            //spec K4: 使用轉換值
            assert.strictEqual(r, false)
            assert.strictEqual(rec.events.filter((e) => e.type === 'round').length, 2)
            assert.deepStrictEqual({ ...rec.events[0] }, { type: 'round', i: 1, numMax: 2 })
        })

        it('numMax: 大整數(超過4294967295)照給定值', async function () {
            for (let v of [4294967296, Number.MAX_SAFE_INTEGER, '9007199254740991']) {
                missThenHit()
                nShot = 0
                let rec = makeRecorder()
                await waitPics('target', opt({ numMax: v, onTrace: rec.onTrace }))
                //spec: 合法之數值輸入行為不變(非負安全整數)
                assert.strictEqual(rec.events[0].numMax, Number(v), `numMax=${String(v)}`)
            }
        })

        it('numMax(是否嘗試之上限): null取預設60; 給了而非非負安全整數即拒絕, 不進行任何輪次', async function () {
            missThenHit()
            let rec = makeRecorder()
            let r = await waitPics('target', opt({ numMax: null, onTrace: rec.onTrace }))
            //spec V5
            assert.strictEqual(r, true)
            assert.strictEqual(rec.events[0].numMax, 60)
            //spec §11: 決定是否送出實體輸入之鍵, 給了而無效即拒絕
            for (let v of [Infinity, true, 2.5, -1, 2 ** 53, 'abc', '', {}]) {
                missThenHit()
                nShot = 0
                let rec2 = makeRecorder()
                await assert.rejects(() => waitPics('target', opt({ numMax: v, withClick: true, onTrace: rec2.onTrace })), { message: 'invalid opt.numMax: must be a non-negative integer' }, `numMax=${typeof v}:${String(v)}`)
                assert.deepStrictEqual([rec2.events.length, nShot, clicks], [0, 0, []])
            }
        })

        it('numMax=0: 不進行任何輪次, 回傳false(合法值照舊)', async function () {
            let rec = makeRecorder()
            let r = await waitPics('target', opt({ numMax: 0, onTrace: rec.onTrace }))
            assert.strictEqual(r, false)
            assert.strictEqual(nShot, 0)
        })

        //執行一次(首輪失敗), 以假時鐘量其等待毫秒: 回傳wait事件之timeDelay; 並確認推進ms-1毫秒不進入下一輪、再推進1毫秒才進入
        let measureDelay = async (timeDelay, ms) => {
            missThenHit()
            nShot = 0
            let rec = makeRecorder()
            mock.timers.enable({ apis: ['setTimeout'] })
            try {
                let pm = waitPics('target', opt({ timeDelay, onTrace: rec.onTrace }))
                let [w] = await rec.wait((e) => e.type === 'wait')
                await flush()
                mock.timers.tick(ms - 1)
                await flush()
                assert.strictEqual(rec.events.filter((e) => e.type === 'round').length, 1, `等待未滿${ms}ms不得進入下一輪(timeDelay=${String(timeDelay)})`)
                mock.timers.tick(1)
                await pm
                return w.timeDelay
            }
            finally {
                mock.timers.reset()
            }
        }

        it('timeDelay: 數字字串轉為數值並等滿該毫秒, 小數保留', async function () {
            //spec K4: '7'作為7毫秒
            assert.strictEqual(await measureDelay('7', 7), 7)
            //spec §7.1: 計時毫秒可帶小數
            assert.strictEqual(await measureDelay(2.5, 3), 2.5)
        })

        it('timeDelay: 非有效或超出計時上限者取預設1500毫秒', async function () {
            for (let v of ['abc', Infinity, -1, 2147483648, true, null]) {
                //spec K3: 超出範圍亦同, 視為未給
                assert.strictEqual(await measureDelay(v, 1500), 1500, `timeDelay=${typeof v}:${String(v)}`)
            }
        })

        it('opt非一般物件: 輪次取預設, ckPic拒絕之錯誤原樣向外拋出', async function () {
            await assert.rejects(() => waitPics('target', 'abc'), { message: 'invalid opt: must be a readable object' })
        })

        it('轉傳給ckPic之fdTar、modeCompare(waitPics、ckPics): 給了而無效即拒絕(訊息同ckPic), 不截圖不點擊; waitPics於第1輪之前即拒絕, 不發任何事件(numMax為0者亦拒絕)', async function () {
            let cwd = process.cwd()
            //工作目錄設為夾具根: 其下之./pic內有目標圖, 無效之fdTar若改用預設夾即會比對並點擊(修前之行為)
            process.chdir(dir)
            try {
                for (let [key, v, message] of [
                    ['modeCompare', 'Color', `invalid opt.modeCompare: must be one of 'gray', 'color'`],
                    ['fdTar', '', 'invalid opt.fdTar: must be a non-empty string'],
                ]) {
                    let rec = makeRecorder()
                    //spec: ckPic之選項於入口檢測並取快照, 不合者於第1輪之前即拒絕
                    await assert.rejects(() => waitPics('target', opt({ [key]: v, withClick: true, onTrace: rec.onTrace })), { message }, `waitPics ${key}`)
                    await assert.rejects(() => waitPics('target', opt({ [key]: v, numMax: 0, onTrace: rec.onTrace })), { message }, `waitPics ${key} numMax=0`)
                    assert.deepStrictEqual(rec.events, [], `waitPics ${key}`)
                    await assert.rejects(() => ckPics('target', base({ [key]: v })), { message }, `ckPics ${key}`)
                }
                assert.deepStrictEqual([shots, clicks, drags], [[], [], []])
            }
            finally {
                process.chdir(cwd)
            }
        })
    })


    describe('runScp腳本之數值', function () {

        let failAt = 5
        let seq = 0
        let writeScript = (text) => {
            seq++
            let fp = path.join(dir, `scp${seq}.json5`)
            fs.writeFileSync(fp, text)
            return fp
        }
        let clicksR = []
        let origClick = null

        before(function () {
            origClick = mk.mouseClick
            mk.mouseClick = async (x, y) => {
                clicksR.push([x, y])
                if (clicksR.length >= failAt) {
                    throw new Error('stop-by-test')
                }
            }
        })
        after(function () {
            mk.mouseClick = origClick
        })
        beforeEach(function () {
            clicksR = []
        })

        it('repeat(點擊次數): 缺鍵與null取預設1; 給了而非安全整數即拒絕, 不點擊', async function () {
            for (let v of ['{ steps: [{ x: 1, y: 2 }] }', '{ repeat: null, steps: [{ x: 1, y: 2 }] }']) {
                clicksR = []
                await runScp(writeScript(v))
                assert.strictEqual(clicksR.length, 1, v)
            }
            clicksR = []
            for (let v of ['Infinity', '9007199254740993', '1152921504606846976', '\'0x3\'', '2.5', 'true', 'false', '\'abc\'', '\'\'']) {
                //spec §11: 決定點擊次數之鍵給了而無效即拒絕(Infinity不代表無限)
                await assert.rejects(() => runScp(writeScript(`{ repeat: ${v}, steps: [{ x: 1, y: 2 }] }`)), { message: 'invalid script[0].repeat: must be a safe integer' }, `repeat=${v}`)
            }
            assert.deepStrictEqual(clicksR, [])
        })

        it('repeat: 全部腳本物件先檢測完才開始任何點擊', async function () {
            let rec = makeRecorder()
            //spec V17: 檢測先於副作用; 第2個物件無效時第1個物件亦不點擊
            await assert.rejects(() => runScp(writeScript('[{ repeat: 1, steps: [{ x: 1, y: 2 }] }, { repeat: \'x\', steps: [{ x: 3, y: 4 }] }]'), { onTrace: rec.onTrace }), { message: 'invalid script[1].repeat: must be a safe integer' })
            assert.deepStrictEqual(clicksR, [])
            assert.deepStrictEqual(rec.types(), [])
        })

        it('repeat: 數字字串轉為數值; 負數(含字串\'-1\')仍為無限重複', async function () {
            await runScp(writeScript('{ repeat: \'2\', steps: [{ x: 1, y: 2 }] }'))
            assert.strictEqual(clicksR.length, 2)
            for (let v of ['-1', '\'-1\'']) {
                clicksR = []
                await assert.rejects(() => runScp(writeScript(`{ repeat: ${v}, steps: [{ x: 1, y: 2 }] }`)), /stop-by-test/)
                assert.strictEqual(clicksR.length, failAt, `repeat=${v}`)
            }
        })

        it('步驟之x、y: 數字字串轉為數值後點擊與回報; Infinity、\'0x10\'拒絕', async function () {
            let rec = makeRecorder()
            await runScp(writeScript('{ steps: [{ x: \'5\', y: \' -6 \' }] }'), { onTrace: rec.onTrace })
            //spec K4
            assert.deepStrictEqual(clicksR, [[5, -6]])
            assert.deepStrictEqual({ ...rec.events.find((e) => e.type === 'step') }, { type: 'step', sp: 1, rp: 1, step: 1, x: 5, y: -6 })
            //spec K6: 非安全整數無效, x、y為必須值故拋錯
            clicksR = []
            //spec dspec K9、V19: 訊息以腳本與步驟之序號定位, 固定詞彙且不含給定值
            await assert.rejects(() => runScp(writeScript('{ steps: [{ x: Infinity, y: 2 }] }')), { message: 'invalid script[0].steps[0].x: must be a safe integer' })
            await assert.rejects(() => runScp(writeScript('{ steps: [{ x: 1, y: \'0x10\' }] }')), { message: 'invalid script[0].steps[0].y: must be a safe integer' })
            await assert.rejects(() => runScp(writeScript('{ steps: [{ x: true, y: 2 }] }')), { message: 'invalid script[0].steps[0].x: must be a safe integer' })
            //x、y皆同: 缺鍵、null、非整數、非有限、非安全整數、非十進位字串一律拒絕
            for (let key of ['x', 'y']) {
                let other = key === 'x' ? 'y' : 'x'
                await assert.rejects(() => runScp(writeScript(`{ steps: [{ ${other}: 2 }] }`)), { message: `invalid script[0].steps[0].${key}: must be a safe integer` }, `${key}缺鍵`)
                for (let v of ['null', 'NaN', '-Infinity', '1.5', '1152921504606846976', '\'abc\'', '\'\'', 'false']) {
                    await assert.rejects(() => runScp(writeScript(`{ steps: [{ ${key}: ${v}, ${other}: 2 }] }`)), { message: `invalid script[0].steps[0].${key}: must be a safe integer` }, `${key}=${v}`)
                }
            }
            assert.deepStrictEqual(clicksR, [])
        })

        it('步驟之x、y無效: 訊息帶腳本與步驟之序號(從0起), 不含給定值; 全部步驟先檢測完才開始任何點擊', async function () {
            //spec dspec K9: 位置與期望已足以定位, 不回顯值; V17: 第2個腳本之第2步驟無效時, 先前之步驟亦不點擊(原逐步檢測, 先前之步驟已依序點擊而不可收回)
            let rec = makeRecorder()
            await assert.rejects(
                () => runScp(writeScript('[{ steps: [{ x: 1, y: 2 }] }, { steps: [{ x: 3, y: 4 }, { x: \'SECRET99\', y: 5 }] }]'), { onTrace: rec.onTrace }),
                (err) => {
                    assert.strictEqual(err.message, 'invalid script[1].steps[1].x: must be a safe integer')
                    assert.ok(!err.message.includes('SECRET99'), '訊息不得回顯給定值')
                    return true
                }
            )
            assert.deepStrictEqual(clicksR, [])
            assert.deepStrictEqual(rec.types(), [])
        })

        it('步驟delay: 數字字串轉為數值; Infinity與超出計時上限視為0(不等待)', async function () {
            let rec = makeRecorder()
            await runScp(writeScript('{ steps: [{ x: 1, y: 2, delay: \'3\' }] }'), { onTrace: rec.onTrace })
            assert.deepStrictEqual({ ...rec.events.find((e) => e.type === 'stepWait') }, { type: 'stepWait', sp: 1, rp: 1, step: 1, ms: 3 })
            for (let v of ['Infinity', '2147483648', '-1', '2.5']) {
                let rec2 = makeRecorder()
                clicksR = []
                await runScp(writeScript(`{ steps: [{ x: 1, y: 2, delay: ${v} }] }`), { onTrace: rec2.onTrace })
                //spec K3: 超出範圍視為未給(預設0)
                assert.deepStrictEqual(rec2.types(), ['start', 'step', 'repeat', 'finish'], `delay=${v}`)
            }
        })

        it('重複delay: 數字字串轉為數值; Infinity與超出計時上限視為0(不等待)', async function () {
            let rec = makeRecorder()
            await runScp(writeScript('{ delay: \'3\', steps: [{ x: 1, y: 2 }] }'), { onTrace: rec.onTrace })
            //spec K4: 事件與等待皆用轉換值
            assert.deepStrictEqual({ ...rec.events.find((e) => e.type === 'repeatWait') }, { type: 'repeatWait', sp: 1, rp: 1, ms: 3 })
            for (let v of ['Infinity', '2147483648', '-1', '2.5']) {
                let rec2 = makeRecorder()
                clicksR = []
                await runScp(writeScript(`{ delay: ${v}, steps: [{ x: 1, y: 2 }] }`), { onTrace: rec2.onTrace })
                assert.deepStrictEqual(rec2.types(), ['start', 'step', 'repeat', 'finish'], `delay=${v}`)
            }
        })
    })


    //recScp: 寫腳本檔失敗須以非0離開(子行程, 錄製之AutoHotkey以替身取代)
    describe('recScp寫檔結果', function () {

        let restoreBin = null

        before(function () {
            restoreBin = setBinEnv('optValuesRec') //執行檔取自repo bin/之本機鏡像, 不連網
        })
        after(function () {
            if (restoreBin) restoreBin()
        })

        let runChild = (fp, mode) => cp.spawnSync(process.execPath, [path.join(toolsDir, 'recScpChild.mjs'), fp, ...(mode ? [mode] : [])], { windowsHide: true, encoding: 'utf8', timeout: 60000 })

        it('寫入成功: 離開碼0, 檔內為錄得之步驟', function () {
            let fp = path.join(dir, 'rec-ok.json')
            let r = runChild(fp)
            assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
            let text = fs.readFileSync(fp, 'utf8')
            let j = JSON.parse(text)
            assert.deepStrictEqual(j.steps.map((s) => [s.x, s.y]), [[10, 20], [30, 40]])
            //spec: 腳本檔供人閱讀與編修, 以縮排格式(useFormat)寫出, 非單行
            assert.ok(text.startsWith('{\n  "steps": [\n'), text)
            //spec: Ctrl+C之處理須終止錄製行程(父行程結束後替身不會自行消失, 於AutoHotkey即為殘留之常駐行程)
            assert.ok(r.stdout.includes('[child] stub-killed=true'), r.stdout)
        })

        it('寫入失敗(錄製期間目標被換成資料夾): 離開碼非0並於stderr說明, 不得無聲成功', function () {
            //入口檢查(MK3)時fp尚不存在而通過; 錄完收到Ctrl+C之前子行程於fp建立資料夾, 寫檔必失敗(既有資料夾於入口即被拒絕, 另見unit-recScpGuard)
            let fp = path.join(dir, 'rec-fail-dir')
            fs.rmSync(fp, { recursive: true, force: true })
            let r = runChild(fp, 'mkdir-at-stop')
            //spec M8: 寫檔失敗改為非0離開
            assert.strictEqual(r.status, 1, `${r.stdout}${r.stderr}`)
            assert.ok(/recScp: failed to write the script file/.test(r.stderr), r.stderr)
            //spec: 有錯誤碼時附於括號內(固定詞彙之碼, 不含原生訊息與路徑), 供判讀失敗原因
            assert.ok(/recScp: failed to write the script file \([A-Z][A-Z0-9_]+\)\r?\n$/.test(r.stderr), r.stderr)
            assert.ok(r.stdout.includes('[child] stub-killed=true'), r.stdout)
            assert.ok(fs.statSync(fp).isDirectory(), '夾具之前提: 寫檔失敗時目標為資料夾')
        })
    })
})
