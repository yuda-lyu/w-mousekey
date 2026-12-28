import assert from 'assert/strict'
import path from 'path'
import fs from 'fs'
import sharp from 'sharp'
import sc from '../src/screen.mjs'
import mk from '../src/mousekey.mjs'
import ckPic from '../src/ckPic.mjs'
import ckPics from '../src/ckPics.mjs'
import waitPics from '../src/waitPics.mjs'
import { testDir, imgsDir, ensureImages } from './tools/helper.mjs'
import { makeRecorder } from './tools/traceRecorder.mjs'
import { rmTree } from './tools/rmTree.mjs'

//圖片辨識與點擊之獨立性: 同名之並行呼叫各以自己之截圖比對與點擊; waitPics與ckPics之選項於入口取一次快照; 目標圖不存在者不建立fdTmp
//螢幕截圖(sc.screenSave)與滑鼠(mk.mouseClick、mk.mouseDrag)以測試替身供給/記錄, 選項之檢測與影像比對走真實實作; 不需桌面、瀏覽器與執行檔
describe('ckPic、ckPics、waitPics - 各呼叫互不影響', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'ckPicSnapshot')
    let picDir = path.join(dir, 'pic')
    let tmpDir = path.join(dir, 'tmp')
    let orig = { screenSave: sc.screenSave, mouseClick: mk.mouseClick, mouseDrag: mk.mouseDrag }
    let imgA = null //400x240灰底, 目標圖(80x80)左上角於(120,70), 故中心為(160,110)
    let imgB = null //同底, 左上角於(20,30), 故中心為(60,70)
    let imgNone = null //同底, 不含目標圖
    let onShot = null //截圖替身: (x, y, width, height, fp) => 圖之Buffer
    let shots = []
    let acts = []

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(picDir, { recursive: true })
        fs.mkdirSync(tmpDir, { recursive: true })
        for (let name of ['target', 'change', 'delete', 'add', 'none']) {
            fs.copyFileSync(path.join(imgsDir, 'target.png'), path.join(picDir, `${name}.png`))
        }
        let bg = () => sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
        imgA = await bg().composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()
        imgB = await bg().composite([{ input: path.join(imgsDir, 'target.png'), left: 20, top: 30 }]).png().toBuffer()
        imgNone = await bg().composite([{ input: path.join(imgsDir, 'btn_c.png'), left: 120, top: 70 }]).png().toBuffer()

        //替身: 只寫入夾具夾內之路徑
        sc.screenSave = async (x, y, width, height, fp) => {
            assert.ok(path.resolve(fp).startsWith(dir + path.sep), '只得寫入夾具夾')
            shots.push({ name: path.basename(fp, '.all.png'), args: [x, y, width, height, path.dirname(fp)] })
            let img = await onShot(x, y, width, height, fp)
            fs.writeFileSync(fp, img)
            return img
        }
        mk.mouseClick = async (...a) => {
            acts.push(['click', ...a])
        }
        mk.mouseDrag = async (...a) => {
            acts.push(['drag', ...a])
        }
    })

    after(function () {
        sc.screenSave = orig.screenSave
        mk.mouseClick = orig.mouseClick
        mk.mouseDrag = orig.mouseDrag
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        onShot = async () => imgNone
        shots = []
        acts = []
    })

    //base, x以1000之倍數區分各案, 使點擊與拖曳看得出屬於何案
    let base = (more) => ({ fdTar: picDir, fdTmp: tmpDir, width: 400, height: 240, ...more })

    describe('同名之並行呼叫', function () {

        it('兩個同名而不同區域之呼叫, 截圖皆完成後才各自比對: 各自點到自己區域內之位置; all.png與det.png照舊寫出(後寫者為準)', async function () {
            //屏障: 兩次截圖皆已寫檔後才各自返回, 使後寫者已取代先寫者之{name}.all.png
            let origSave = sc.screenSave
            let nWritten = 0
            let release = null
            let bothWritten = new Promise((resolve) => {
                release = resolve
            })
            onShot = async (x) => x === 1000 ? imgA : imgB
            sc.screenSave = async (...a) => {
                let img = await origSave(...a)
                nWritten += 1
                if (nWritten === 2) {
                    release()
                }
                await bothWritten
                return img
            }
            try {
                let rs = await Promise.all([ckPic('target', base({ x: 1000 })), ckPic('target', base({ x: 2000, y: 500 }))])
                assert.deepEqual(rs, [true, true])
            }
            finally {
                sc.screenSave = origSave
            }
            assert.deepEqual(acts.sort((a, b) => a[1] - b[1]), [['click', 1160, 110], ['click', 2060, 570]])
            let all = fs.readFileSync(path.join(tmpDir, 'target.all.png'))
            assert.ok(all.equals(imgA) || all.equals(imgB), 'all.png為其中一次之截圖')
            let meta = await sharp(path.join(tmpDir, 'target.det.png')).metadata()
            assert.deepEqual([meta.width, meta.height], [400, 240], 'det.png為標示圖')
        })

        it('單獨呼叫: all.png為本次截圖之內容, det.png於找到之處標示紅框', async function () {
            onShot = async () => imgA
            assert.equal(await ckPic('target', base({ withClick: false })), true)
            assert.ok(fs.readFileSync(path.join(tmpDir, 'target.all.png')).equals(imgA))
            let { data, info } = await sharp(path.join(tmpDir, 'target.det.png')).raw().toBuffer({ resolveWithObject: true })
            let i = (70 * info.width + 150) * info.channels
            assert.deepEqual(Array.from(data.subarray(i, i + 3)), [255, 0, 0], '框之上緣')
        })
    })

    describe('選項於入口取一次快照', function () {
        let fdOther = path.join(dir, 'tmp-other')

        //三種改動: 各以一個圖名執行, 改動前之選項、改動、預期之區域與動作
        let cases = [
            {
                name: 'change',
                opt: () => base({ x: 1000, y: 10, dx: 3, threshold: 0.9, withClick: true, withDrag: false, modeCompare: 'color' }),
                change: (o) => {
                    Object.assign(o, { x: 5000, y: 5000, width: 200, height: 200, dx: 500, threshold: 1, withClick: false, withDrag: true, modeCompare: 'gray', fdTmp: fdOther, fdTar: fdOther })
                },
                args: [1000, 10, 400, 240, tmpDir],
                acts: [['click', 1163, 120]],
            },
            {
                name: 'delete',
                opt: () => base({ x: 2000, y: 20, dx: 4, withClick: false, withDrag: true, dx2: 30, dy2: 40 }),
                change: (o) => {
                    for (let k of ['x', 'y', 'width', 'height', 'dx', 'withClick', 'withDrag', 'dx2', 'dy2']) {
                        delete o[k]
                    }
                },
                args: [2000, 20, 400, 240, tmpDir],
                acts: [['drag', 2160, 130, 2190, 170]],
            },
            {
                name: 'add',
                opt: () => base({ x: 3000 }),
                change: (o) => {
                    Object.assign(o, { y: 7000, dx: 700, dy: 700, threshold: 1, withClick: false, withDrag: true, dx1: 9, dy1: 9, dx2: 9, dy2: 9 })
                },
                args: [3000, 0, 400, 240, tmpDir],
                acts: [['click', 3160, 110]],
            },
        ]

        let argsOf = (name) => shots.filter((s) => s.name === name).map((s) => s.args)
        let actsOf = (x) => acts.filter((a) => a[1] >= x && a[1] < x + 1000)

        it('waitPics: 第1輪之等待期間改值、刪鍵、補上原本沒有之鍵, 第2輪之區域、門檻、位置、動作與資料夾皆同呼叫時; 改動onTrace亦不影響', async function () {
            let seen = {}
            onShot = async (x, y, width, height, fp) => {
                let name = path.basename(fp, '.all.png')
                seen[name] = (seen[name] || 0) + 1
                return seen[name] === 1 ? imgNone : imgA
            }
            for (let c of cases) {
                let opt = { ...c.opt(), numMax: 2, timeDelay: 1 }
                let rec = makeRecorder()
                let late = makeRecorder()
                opt.onTrace = (e) => {
                    if (e.type === 'wait') {
                        c.change(opt)
                        opt.numMax = 1
                        opt.onTrace = late.onTrace
                    }
                    rec.onTrace(e)
                }
                assert.equal(await waitPics(c.name, opt), true, c.name)
                assert.deepEqual(rec.types(), ['round', 'check', 'wait', 'round', 'check', 'found'], c.name)
                assert.deepEqual(late.events, [], c.name)
                assert.deepEqual(argsOf(c.name), [c.args, c.args], c.name)
                assert.deepEqual(actsOf(c.args[0]), c.acts, c.name)
            }
            assert.equal(acts.length, 3)
            assert.equal(fs.existsSync(fdOther), false)
        })

        it('ckPics: 第1張圖之截圖期間改值、刪鍵、補上原本沒有之鍵, 第2張圖之區域、門檻、位置、動作與資料夾皆同呼叫時', async function () {
            let opts = {}
            onShot = async (x, y, width, height, fp) => {
                let name = path.basename(fp, '.all.png')
                if (name === 'none') {
                    let c = cases.find((c) => c.args[0] === x)
                    c.change(opts[c.name])
                    return imgNone
                }
                return imgA
            }
            //三種改動並行執行(ckPics每張圖後固定等待1.5秒)
            await Promise.all(cases.map(async (c) => {
                opts[c.name] = c.opt()
                assert.equal(await ckPics(['none', c.name], opts[c.name]), true, c.name)
            }))
            for (let c of cases) {
                assert.deepEqual(argsOf(c.name), [c.args], c.name)
                assert.deepEqual(actsOf(c.args[0]), c.acts, c.name)
            }
            assert.equal(acts.length, 3)
            assert.equal(fs.existsSync(fdOther), false)
        })
    })

    describe('相對之fdTar、fdTmp', function () {
        let fdCwd = path.join(dir, 'cwd-other')
        let cwd = process.cwd()

        before(function () {
            fs.mkdirSync(fdCwd, { recursive: true })
        })

        afterEach(function () {
            process.chdir(cwd)
        })

        it('以呼叫當下之工作目錄解析一次: 輪詢、逐張比對、截圖期間工作目錄改變者, 其後仍讀寫呼叫當下所指之資料夾', async function () {
            let rel = () => base({ fdTar: path.relative(cwd, picDir), fdTmp: path.relative(cwd, tmpDir), withClick: false })
            let dirsOf = () => shots.map((s) => s.args[4])

            //waitPics: 第1輪之等待期間改變工作目錄
            let n = 0
            onShot = async () => {
                n += 1
                return n === 1 ? imgNone : imgA
            }
            assert.equal(await waitPics('target', {
                ...rel(),
                numMax: 2,
                timeDelay: 1,
                onTrace: (e) => {
                    if (e.type === 'wait') {
                        process.chdir(fdCwd)
                    }
                },
            }), true)
            assert.deepEqual(dirsOf(), [tmpDir, tmpDir], 'waitPics')
            process.chdir(cwd)

            //ckPics: 第1張圖之截圖期間改變工作目錄
            shots = []
            onShot = async (x, y, width, height, fp) => {
                process.chdir(fdCwd)
                return path.basename(fp) === 'none.all.png' ? imgNone : imgA
            }
            assert.equal(await ckPics(['none', 'target'], rel()), true)
            assert.deepEqual(dirsOf(), [tmpDir, tmpDir], 'ckPics')
            process.chdir(cwd)

            //ckPic: 截圖期間改變工作目錄, 標示圖仍寫入呼叫當下所指之資料夾
            shots = []
            let fpDet = path.join(tmpDir, 'target.det.png')
            fs.rmSync(fpDet, { force: true })
            assert.equal(await ckPic('target', rel()), true)
            assert.deepEqual(dirsOf(), [tmpDir], 'ckPic')
            assert.equal(fs.existsSync(fpDet), true, 'det.png')

            assert.deepEqual(fs.readdirSync(fdCwd), [], '改變後之工作目錄下不得有任何寫入')
        })
    })

    describe('目標圖不存在', function () {

        it('ckPic、ckPics、waitPics: 於建立fdTmp與截圖之前即拒絕, 不留下資料夾; 目標圖存在者照舊建立(正向對照)', async function () {
            let fdNew = path.join(dir, 'tmp-new', 'deep')
            for (let [label, fn] of [
                ['ckPic', (o) => ckPic('no-such', o)],
                ['ckPics', (o) => ckPics('no-such', o)],
                ['waitPics', (o) => waitPics('no-such', { ...o, numMax: 1, timeDelay: 1 })],
            ]) {
                await assert.rejects(() => fn(base({ fdTmp: fdNew })), { message: 'invalid name: must be the name of an existing png file in opt.fdTar' }, label)
                await assert.rejects(() => fn(base({ fdTmp: fdNew, fdTar: path.join(dir, 'no-such-dir') })), { message: 'invalid opt.fdTar: must be an existing folder' }, label)
                assert.equal(fs.existsSync(path.dirname(fdNew)), false, label)
            }
            assert.deepEqual(shots, [])

            onShot = async () => imgA
            assert.equal(await ckPic('target', base({ fdTmp: fdNew, withClick: false })), true)
            assert.deepEqual(fs.readdirSync(fdNew).sort(), ['target.all.png', 'target.det.png'])
        })
    })

})
