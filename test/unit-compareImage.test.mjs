import assert from 'assert/strict'
import cp from 'child_process'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import cvModule from '@techstark/opencv-js'
import sc from '../src/screen.mjs'
import compare from '../src/compare.mjs'
import { testDir, imgsDir, ensureImages } from './tools/helper.mjs'
import { toolsDir } from './tools/binEnv.mjs'
import { rmTree } from './tools/rmTree.mjs'

//compare之讀圖、OpenCV初始化與影像記憶體:
//  各種圖檔(灰階、調色盤、16位元、CMYK、含透明)一律以8位元三通道之RGB比對; 冷啟動之並行呼叫皆須完成; cv.Mat不論成敗皆釋放(WASM之記憶體不由垃圾回收處理); 選項於呼叫當下取值
//螢幕截圖(sc.screen)以替身供給, 不需桌面、瀏覽器與執行檔
describe('compare - 讀圖、初始化與影像記憶體', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'compareImage')
    let W = 60
    let H = 40
    let TX = 20 //目標圖(12x10)於畫面圖之位置
    let TY = 15
    let TW = 12
    let TH = 10
    let errOf = (fn) => Promise.resolve().then(fn).then(() => null, (e) => e)

    //makeRgb, 以fn(x,y)之[r,g,b]填W*H之原始影像
    let makeRgb = (fn) => {
        let b = Buffer.alloc(W * H * 3)
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                b.set(fn(x, y), (y * W + x) * 3)
            }
        }
        return b
    }

    //不重複之圖樣: 彩色只用8色(調色盤可無失真), 灰階為連續值
    let hash = (x, y) => ((x * 7 + y * 13 + x * y * 3) % 251)
    let COLORS = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [0, 255, 255], [255, 0, 255], [40, 90, 160], [230, 200, 180]]
    let rgbColor = makeRgb((x, y) => COLORS[hash(x, y) % 8])
    let rgbGray = makeRgb((x, y) => {
        let v = hash(x, y)
        return [v, v, v]
    })
    let raw = (b, channels) => sharp(b, { raw: { width: W, height: H, channels } })
    let png = (rgb) => raw(rgb, 3).png().toBuffer()
    //crop, 自原始影像取目標圖之PNG
    let crop = (rgb) => raw(rgb, 3).extract({ left: TX, top: TY, width: TW, height: TH }).png().toBuffer()
    //save, 將圖檔內容寫入夾具夾, 回傳路徑
    let save = async (name, pm) => {
        let fp = path.join(dir, name)
        fs.writeFileSync(fp, await pm)
        return fp
    }
    //channel, 只取第一通道(灰階)
    let channel = (rgb) => Buffer.from(Array.from({ length: W * H }, (_, i) => rgb[i * 3]))
    //withAlpha, 於各像素之後加透明度
    let withAlpha = (b, n) => {
        let r = Buffer.alloc(W * H * (n + 1))
        for (let i = 0; i < W * H; i++) {
            b.copy(r, i * (n + 1), i * n, i * n + n)
            r[i * (n + 1) + n] = (i * 5) % 256
        }
        return r
    }

    let origScreen = null
    let shot = null

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(dir, { recursive: true })
        origScreen = sc.screen
        sc.screen = async () => shot
        shot = await png(rgbColor)
    })

    after(function () {
        sc.screen = origScreen
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    describe('冷啟動', function () {

        it('OpenCV尚未初始化時並行呼叫5次: 全部完成且結果正確, 共用同一次等待; 使用端先掛上之onRuntimeInitialized照舊被呼叫一次', async function () {
            let fpScreen = path.join(dir, 'cold-screen.png')
            fs.writeFileSync(fpScreen, await sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
                .composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer())
            let r = cp.spawnSync(process.execPath, [path.join(toolsDir, 'cvColdChild.mjs'), path.join(imgsDir, 'target.png'), fpScreen, '5'], { windowsHide: true, encoding: 'utf8', timeout: 50000 })
            assert.equal(r.status, 0, r.stderr)
            assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), { cold: true, prev: 1, hooks: 1, state: 'all', done: 5, errs: [] })
        })

        //以替身取代OpenCV之模組物件: [使用端先掛者, 被呼叫次數, 初始化完成時向外拋出者]
        for (let [name, mode, called, thrown] of [
            ['正常返回', 'ok', 1, 'none'],
            ['拋錯(同一錯誤原樣向外拋出)', 'throw', 1, 'same'],
            ['沒有掛', 'none', 0, 'none'],
        ]) {

            it(`使用端先掛之onRuntimeInitialized${name}: 等候中之比對與其後之比對皆正確完成`, function () {
                let fpScreen = path.join(dir, 'cold-screen.png')
                assert.ok(fs.existsSync(fpScreen), '夾具前提: 上一案之畫面圖')
                let r = cp.spawnSync(process.execPath, [path.join(toolsDir, 'cvHookChild.mjs'), path.join(imgsDir, 'target.png'), fpScreen, mode], { windowsHide: true, encoding: 'utf8', timeout: 50000 })
                assert.equal(r.status, 0, r.stderr)
                assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), { called, thrown, first: ['120,70', '120,70'], later: '120,70' })
            })
        }
    })

    describe('圖檔之色彩模式', function () {

        //各圖型: [名稱, 內容之原始影像, 產生圖檔, 夾具前提(檔案之通道數與位元深度)]
        let kinds = [
            ['PNG RGB(對照)', rgbColor, () => png(rgbColor), [3, 'uchar']],
            ['PNG RGBA(透明度不計)', rgbColor, () => raw(withAlpha(rgbColor, 3), 4).png().toBuffer(), [4, 'uchar']],
            ['PNG 調色盤', rgbColor, () => raw(rgbColor, 3).png({ palette: true, colours: 16, dither: 0 }).toBuffer(), [3, 'uchar']],
            ['PNG 16位元', rgbColor, () => raw(rgbColor, 3).toColourspace('rgb16').png().toBuffer(), [3, 'ushort']],
            ['PNG 灰階', rgbGray, () => raw(channel(rgbGray), 1).toColourspace('b-w').png().toBuffer(), [1, 'uchar']],
            ['PNG 灰階加透明', rgbGray, () => raw(withAlpha(channel(rgbGray), 1), 2).toColourspace('b-w').png().toBuffer(), [2, 'uchar']],
            ['PNG 灰階16位元', rgbGray, () => raw(channel(rgbGray), 1).toColourspace('grey16').png().toBuffer(), [1, 'ushort']],
        ]

        for (let [name, rgb, build, [channels, depth]] of kinds) {

            it(`${name}: 讀得之影像同原圖(各像素), 相似處與相似度正確; 作為目標圖或畫面圖皆然`, async function () {
                let img = await save('kind-img.bin', build())
                let meta = await sharp(fs.readFileSync(img)).metadata()
                assert.deepEqual([meta.channels, meta.depth], [channels, depth], '夾具前提')
                let tar = await save('kind-tar.png', crop(rgb))

                //作為畫面圖: 標示圖於框線以外之像素即為讀得之影像
                let fp = path.join(dir, 'kind.png')
                let r = await compare.calcSimilarityAndDraw(tar, img, 1, fp, { drawBorderWidth: 1 })
                assert.deepEqual([r.x, r.y, r.width, r.height], [TX, TY, TW, TH])
                assert.ok(r.similarity > 0.9999, `similarity=${r.similarity}`)
                let out = await sharp(fp).raw().toBuffer({ resolveWithObject: true })
                assert.deepEqual([out.info.width, out.info.height, out.info.channels], [W, H, 3])
                let bad = 0
                for (let y = 0; y < H; y++) {
                    for (let x = 0; x < W; x++) {
                        let inBox = x >= TX && x <= TX + TW && y >= TY && y <= TY + TH
                        let i = (y * W + x) * 3
                        if (!inBox && !out.data.subarray(i, i + 3).equals(rgb.subarray(i, i + 3))) {
                            bad += 1
                        }
                    }
                }
                assert.equal(bad, 0, '框線外之像素與原圖不同之個數')

                //作為目標圖: 整張與自身比對
                let r2 = await compare.calcSimilarity(img, await save('kind-full.png', png(rgb)), 1)
                assert.deepEqual([r2.x, r2.y, r2.width, r2.height], [0, 0, W, H])
                assert.ok(r2.similarity > 0.9999, `similarity=${r2.similarity}`)
            })
        }

        it('JPEG CMYK: 轉為RGB後比對, 位置正確', async function () {
            //壓縮與色域使像素不逐一相同, 以色塊(8x8)供定位
            let blocks = makeRgb((x, y) => COLORS[hash(x >> 3, y >> 3) % 8])
            let img = await raw(blocks, 3).toColourspace('cmyk').jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toBuffer()
            assert.equal((await sharp(img).metadata()).channels, 4, '夾具前提')
            let tar = await save('cmyk-tar.png', sharp(img).toColourspace('srgb').extract({ left: 13, top: 9, width: 30, height: 20 }).png().toBuffer())
            let r = await compare.calcSimilarity(tar, await save('cmyk.jpg', img), 1)
            assert.deepEqual([r.x, r.y], [13, 9])
            assert.ok(r.similarity > 0.99, `similarity=${r.similarity}`)
        })

        it('目標圖與畫面圖可給圖檔內容(Buffer、Uint8Array): 結果同給路徑', async function () {
            let tar = await crop(rgbColor)
            let img = await png(rgbColor)
            let r = await compare.calcSimilarity(await save('buf-tar.png', tar), await save('buf-img.png', img), 1)
            assert.deepEqual(await compare.calcSimilarity(tar, img, 1), r)
            assert.deepEqual(await compare.calcSimilarity(new Uint8Array(tar), new Uint8Array(img), 1), r)
        })

        it('解出之資料長度不等於寬*高*3者以固定訊息拒絕(不以錯置之影像比對), 且不建立影像', async function () {
            let tar = await save('len-tar.png', crop(rgbColor))
            let img = await save('len-img.png', png(rgbColor))
            await compare.calcSimilarity(tar, img, 1) //使OpenCV已初始化(countMats須見得到cv.Mat)
            let orig = sharp.prototype.toBuffer
            for (let [label, change] of [
                ['少一個位元組', (d) => d.subarray(0, d.length - 1)],
                ['單通道', (d) => d.subarray(0, d.length / 3)],
                ['四通道', (d) => Buffer.concat([d, d.subarray(0, d.length / 3)])],
            ]) {
                let counter = countMats()
                let err = null
                sharp.prototype.toBuffer = async function (...a) {
                    let r = await orig.apply(this, a)
                    return { ...r, data: change(r.data) }
                }
                try {
                    err = await errOf(() => compare.calcSimilarity(tar, img, 1))
                }
                finally {
                    sharp.prototype.toBuffer = orig
                    counter.restore()
                }
                assert.ok(err, label)
                assert.equal(err.message, 'compare: failed to decode the image as 8-bit RGB', label)
                assert.equal(counter.made, 0, label)
            }
        })
    })

    describe('目標圖縮放後之尺寸界限', function () {

        //size, 指定寬高之純色圖
        let size = (w, h) => save(`size-${w}x${h}.png`, sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 10, b: 30 } } }).png().toBuffer())

        it('邊長恰為5、恰等於畫面圖者可比對; 縮放後之寬高為無條件捨去', async function () {
            let screen = await size(20, 12)
            for (let [w, h, scale, want] of [
                [5, 5, 1, [5, 5]],
                [20, 12, 1, [20, 12]],
                [5, 12, 1, [5, 12]],
                [20, 5, 1, [20, 5]],
                [11, 21, 0.5, [5, 10]],
            ]) {
                let r = await compare.calcSimilarity(await size(w, h), screen, scale)
                assert.deepEqual([r.width, r.height, r.scale], [...want, scale], `${w}x${h}`)
            }
        })

        it('只有一邊不合亦拒絕, 訊息載明寬與高', async function () {
            let screen = await size(20, 12)
            for (let [w, h, message] of [
                [4, 9, '縮放後檢測尺寸過小: [imgTarResize:4x9]'],
                [9, 4, '縮放後檢測尺寸過小: [imgTarResize:9x4]'],
                [21, 11, '縮放後檢測>截圖尺寸: [imgScreen:20x12] > [imgTarResize:21x11]'],
                [19, 13, '縮放後檢測>截圖尺寸: [imgScreen:20x12] > [imgTarResize:19x13]'],
            ]) {
                let fp = await size(w, h)
                let err = await errOf(() => compare.calcSimilarity(fp, screen, 1))
                assert.equal(err?.message, message)
            }
        })
    })

    //countMats, 以計數替身包住cv.Mat: made為建立數, freed為釋放數(同一個重複釋放者另計於twice)
    let countMats = () => {
        let c = { made: 0, freed: 0, twice: 0 }
        let Mat = cvModule.Mat
        cvModule.Mat = new Proxy(Mat, {
            construct(target, args) {
                let mat = Reflect.construct(target, args)
                c.made += 1
                let del = mat.delete
                let gone = false
                mat.delete = function () {
                    if (gone) {
                        c.twice += 1
                        return
                    }
                    gone = true
                    c.freed += 1
                    return del.call(this)
                }
                return mat
            },
        })
        c.restore = () => {
            cvModule.Mat = Mat
        }
        return c
    }

    describe('影像記憶體之釋放: 建立數等於釋放數', function () {
        let tar = null
        let img = null
        let fpOut = path.join(dir, 'mem.png')

        before(async function () {
            tar = await save('mem-tar.png', crop(rgbColor))
            img = await save('mem-img.png', png(rgbColor))
            fs.writeFileSync(path.join(dir, 'mem-bad.png'), 'abc')
            await compare.calcSimilarity(tar, img, 1) //使OpenCV已初始化(countMats須見得到cv.Mat)
        })

        //各函數成功時建立之影像數(讀圖2、縮放1、結果1; 灰階另2; 畫圓只讀1張)
        let calls = {
            color: () => compare.calcSimilarity(tar, img, 1),
            gray: () => compare.calcSimilarity(tar, img, 1, { useToGray: true }),
            draw: () => compare.calcSimilarityAndDraw(tar, img, 1, fpOut, { useToGray: true }),
            circle: () => compare.screenAndDrawCircle(0, 0, W, H, 10, 10, fpOut),
        }
        let full = { color: 4, gray: 6, draw: 6, circle: 1 }

        for (let k of Object.keys(calls)) {
            it(`成功: ${k}`, async function () {
                let c = countMats()
                try {
                    await calls[k]()
                }
                finally {
                    c.restore()
                }
                assert.deepEqual([c.made, c.freed, c.twice], [full[k], full[k], 0])
            })
        }

        //fail, 執行run(須拒絕, 訊息符合message)並驗已建立made個且全數釋放
        let fail = async (label, run, message, made) => {
            let c = countMats()
            let err = null
            try {
                err = await errOf(run)
            }
            finally {
                c.restore()
            }
            assert.ok(err, `${label}: 須拒絕`)
            assert.match(String(err.message), message, label)
            assert.deepEqual([c.made, c.freed, c.twice], [made, made, 0], label)
        }

        it('讀第二張圖失敗、尺寸不合', async function () {
            let none = path.join(dir, 'none.png')
            for (let [k, fn] of [['calcSimilarity', (...a) => compare.calcSimilarity(...a)], ['calcSimilarityAndDraw', (t, s, n) => compare.calcSimilarityAndDraw(t, s, n, fpOut)]]) {
                await fail(`${k}: 目標圖不存在`, () => fn(none, img, 1), /^compare: failed to read the image file$/, 1)
                await fail(`${k}: 目標圖不是圖檔`, () => fn(path.join(dir, 'mem-bad.png'), img, 1), /^compare: failed to decode the image as 8-bit RGB$/, 1)
                await fail(`${k}: 縮放後過小`, () => fn(tar, img, 0.3), /檢測尺寸過小/, 3)
                await fail(`${k}: 縮放後大於畫面圖`, () => fn(tar, img, 10), />截圖尺寸/, 3)
            }
        })

        it('核心運算、繪製與存檔拋錯', async function () {
            let MATCH = /^compare: failed to match the images$/
            let DRAW = /^compare: failed to draw on the image$/
            for (let [op, k, made, message] of [
                ['resize', 'gray', 3, MATCH],
                ['cvtColor', 'gray', 4, MATCH],
                ['matchTemplate', 'gray', 6, MATCH],
                ['matchTemplate', 'color', 4, MATCH],
                ['minMaxLoc', 'draw', 6, MATCH],
                ['rectangle', 'draw', 6, DRAW],
                ['circle', 'circle', 1, DRAW],
            ]) {
                let orig = cvModule[op]
                cvModule[op] = () => {
                    throw new Error(`stub ${op}`)
                }
                try {
                    await fail(`${k}: ${op}`, calls[k], message, made)
                }
                finally {
                    cvModule[op] = orig
                }
            }

            //存檔失敗: 改名就位時拋錯
            let origRename = fs.renameSync
            fs.renameSync = () => {
                throw Object.assign(new Error('stub'), { code: 'ENOSPC' })
            }
            try {
                await fail('draw: 存檔', calls.draw, /^compare: failed to write the image file$/, 6)
                await fail('circle: 存檔', calls.circle, /^compare: failed to write the image file$/, 1)
            }
            finally {
                fs.renameSync = origRename
            }
            assert.deepEqual(fs.readdirSync(dir).filter((n) => n.includes('.tmp')), [], '不留暫存檔')
        })
    })

    describe('選項於呼叫當下取值', function () {

        it('useToGray無效而opt.debug為true: 以funLog警告並取預設false, 訊息不含所給之值', async function () {
            let msgs = []
            await compare.calcSimilarity(await crop(rgbColor), await png(rgbColor), 1, { useToGray: 'SECRET99', debug: true, funLog: (m) => msgs.push(m) })
            assert.deepEqual(msgs, ['[w-mousekey calcSimilarity] invalid opt.useToGray: must be a boolean, using default false'])
        })

        it('calcSimilarityAndDraw之useToGray無效: 警告只一則, 以該函數為前綴(同其餘各鍵; 不以內部之讀取處為名)', async function () {
            //同一函數同一鍵之警告於整個行程只發一次, 故各案各用一個他處未用之函數與鍵
            let msgs = []
            await compare.calcSimilarityAndDraw(await crop(rgbColor), await png(rgbColor), 1, path.join(dir, 'opt-warn.png'), { useToGray: 'SECRET99', debug: true, funLog: (...a) => msgs.push(a) })
            assert.deepEqual(msgs, [[
                '[w-mousekey calcSimilarityAndDraw] invalid opt.useToGray: must be a boolean, using default false',
                { fn: 'w-mousekey calcSimilarityAndDraw', reason: 'invalid', key: 'useToGray' },
            ]])
        })

        it('各函數之鍵依序各讀一次, 其後才讀debug與funLog', async function () {
            let tar = await crop(rgbColor)
            let img = await png(rgbColor)
            let fp = path.join(dir, 'opt-order.png')
            for (let [name, keys, run] of [
                ['calcSimilarity', ['useToGray'], (opt) => compare.calcSimilarity(tar, img, 1, opt)],
                ['calcSimilarityAndDraw', ['drawBorderWidth', 'drawBorderColor', 'useToGray'], (opt) => compare.calcSimilarityAndDraw(tar, img, 1, fp, opt)],
                ['screenAndDrawCircle', ['drawCircleRadius', 'drawBorderWidth', 'drawBorderColor'], (opt) => compare.screenAndDrawCircle(0, 0, W, H, 10, 10, fp, opt)],
            ]) {
                let order = []
                let spy = (o) => new Proxy(o, {
                    getOwnPropertyDescriptor(t, k) {
                        order.push(k)
                        return Reflect.getOwnPropertyDescriptor(t, k)
                    },
                })
                //spec V11: 每鍵只讀一次(檢測之值即使用之值), debug與funLog於全部業務鍵之後
                await run(spy({}))
                assert.deepEqual(order, [...keys, 'debug'], name)
                order = []
                await run(spy({ drawBorderWidth: 1, drawBorderColor: '#0f0', drawCircleRadius: 3, useToGray: true, debug: true, funLog: () => {} }))
                assert.deepEqual(order, [...keys, 'debug', 'funLog'], name)
            }
        })

        it('呼叫後立即改動opt(改值、刪鍵、補鍵)不影響本次: useToGray、drawBorderWidth、drawBorderColor、drawCircleRadius', async function () {
            let tar = await save('opt-tar.png', crop(rgbColor))
            let img = await save('opt-img.png', png(rgbColor))
            let other = await save('opt-other.png', png(rgbGray))
            let useToGrayOf = async (opt, change) => {
                let pm = compare.calcSimilarity(tar, other, 1, opt)
                change(opt)
                return (await pm).similarity
            }
            //彩色與灰階之相似度不同, 故可由結果得知採用何者
            let simColor = await useToGrayOf({ useToGray: false }, () => {})
            let simGray = await useToGrayOf({ useToGray: true }, () => {})
            assert.notEqual(simColor, simGray, '夾具前提')
            assert.equal(await useToGrayOf({ useToGray: true }, (o) => {
                o.useToGray = false
            }), simGray, '改值')
            assert.equal(await useToGrayOf({ useToGray: true }, (o) => {
                delete o.useToGray
            }), simGray, '刪鍵')
            assert.equal(await useToGrayOf({}, (o) => {
                o.useToGray = true
            }), simColor, '補鍵')

            //標示圖: 以未改動者之輸出為對照
            for (let [name, run] of [
                ['calcSimilarityAndDraw', (fp, opt) => compare.calcSimilarityAndDraw(tar, img, 1, fp, opt)],
                ['screenAndDrawCircle', (fp, opt) => compare.screenAndDrawCircle(0, 0, W, H, 30, 20, fp, opt)],
            ]) {
                let make = () => ({ drawBorderWidth: 3, drawBorderColor: '#0f0', drawCircleRadius: 8 })
                let fpA = path.join(dir, `${name}-a.png`)
                let fpB = path.join(dir, `${name}-b.png`)
                await run(fpA, make())
                let opt = make()
                let pm = run(fpB, opt)
                opt.drawBorderWidth = 1
                opt.drawBorderColor = '#00f'
                delete opt.drawCircleRadius
                await pm
                assert.ok(fs.readFileSync(fpA).equals(fs.readFileSync(fpB)), name)
            }
        })

        it('框線與圓之像素即為drawBorderColor之紅、綠、藍(三者相異且皆非0), 未給者為紅色; 框線與圓以外之像素不變', async function () {
            let tar = await crop(rgbColor)
            let img = await png(rgbColor)
            let fp = path.join(dir, 'opt-color.png')
            //pixel, 輸出圖於(x,y)之[r,g,b]
            let pixel = async (x, y) => {
                let { data, info } = await sharp(fs.readFileSync(fp)).raw().toBuffer({ resolveWithObject: true })
                assert.deepEqual([info.width, info.height, info.channels], [W, H, 3])
                let i = (y * W + x) * 3
                return [...data.subarray(i, i + 3)]
            }
            let orig = (x, y) => [...rgbColor.subarray((y * W + x) * 3, (y * W + x) * 3 + 3)]
            for (let [opt, want] of [
                [{ drawBorderColor: 'rgb(10, 120, 230)' }, [10, 120, 230]],
                [{}, [255, 0, 0]],
            ]) {
                opt = { ...opt, drawBorderWidth: 1, drawCircleRadius: 8 }
                await compare.calcSimilarityAndDraw(tar, img, 1, fp, opt)
                assert.deepEqual([await pixel(TX, TY), await pixel(TX + TW, TY + TH)], [want, want], '框線之兩角')
                assert.deepEqual(await pixel(TX + 3, TY + 3), orig(TX + 3, TY + 3), '框內')
                await compare.screenAndDrawCircle(0, 0, W, H, 30, 20, fp, opt)
                assert.deepEqual([await pixel(38, 20), await pixel(30, 12)], [want, want], '圓之右端與上端')
                assert.deepEqual(await pixel(30, 20), orig(30, 20), '圓心')
            }
        })
    })

    describe('圖檔之相對路徑', function () {

        it('以呼叫當下之工作目錄為準: 呼叫後工作目錄即改變, 仍讀呼叫時所指之圖(改變後之工作目錄有同名而不同內容之圖、或沒有該圖); 目標圖與畫面圖皆然', async function () {
            let cwd = process.cwd()
            let fds = ['relA', 'relB', 'relC'].map((name) => path.join(dir, name))
            for (let fd of fds) {
                fs.mkdirSync(fd)
            }
            let [fdA, fdB, fdC] = fds
            let cut = (left) => raw(rgbColor, 3).extract({ left, top: 3, width: TW, height: TH }).png().toBuffer()
            fs.writeFileSync(path.join(fdA, 'tar.png'), await cut(8))
            fs.writeFileSync(path.join(fdA, 'img.png'), await png(rgbColor))
            fs.writeFileSync(path.join(fdB, 'tar.png'), await cut(30))
            fs.writeFileSync(path.join(fdB, 'img.png'), await raw(rgbColor, 3).flop().png().toBuffer())

            let abs = (fd) => compare.calcSimilarity(path.join(fd, 'tar.png'), path.join(fd, 'img.png'), 1)
            let want = await abs(fdA)
            let other = await abs(fdB)
            assert.deepEqual([want.x, want.y], [8, 3], '夾具前提')
            assert.notDeepEqual([other.x, other.y], [8, 3], '夾具前提')

            let fpOut = path.join(dir, 'rel-out.png')
            try {
                for (let [name, run] of [
                    ['calcSimilarity', (t, s) => compare.calcSimilarity(t, s, 1)],
                    ['calcSimilarityAndDraw', async (t, s) => {
                        let { fp, ...r } = await compare.calcSimilarityAndDraw(t, s, 1, fpOut)
                        assert.equal(fp, fpOut)
                        return r
                    }],
                ]) {
                    for (let fd of [fdB, fdC]) {
                        for (let [t, s] of [['tar.png', 'img.png'], ['./tar.png', path.join(fdA, 'img.png')], [path.join(fdA, 'tar.png'), '../relA/img.png']]) {
                            process.chdir(fdA)
                            let pm = run(t, s)
                            process.chdir(fd)
                            assert.deepEqual(await pm, want, `${name}: ${path.basename(fd)}, ${path.isAbsolute(t) ? '' : t} ${path.isAbsolute(s) ? '' : s}`)
                        }
                    }
                }
            }
            finally {
                process.chdir(cwd)
            }
        })
    })

    describe('失敗之訊息為固定詞彙: 不含圖檔套件與OpenCV之原生訊息、所給之值與路徑', function () {
        let tar = null
        let img = null
        let fpOut = path.join(dir, 'msg-out.png')
        let DECODE = 'compare: failed to decode the image as 8-bit RGB'
        let MATCH = 'compare: failed to match the images'
        let DRAW = 'compare: failed to draw on the image'
        let WRITE = 'compare: failed to write the image file'

        before(async function () {
            tar = await crop(rgbColor)
            img = await png(rgbColor)
        })

        //check, run須以固定訊息之Error拒絕, code同所給
        let check = async (label, run, message, code = undefined) => {
            let err = await errOf(run)
            assert.ok(err instanceof Error, `${label}: 須以Error拒絕`)
            assert.deepEqual([err.message, err.code], [message, code], label)
            assert.ok(!JSON.stringify([err.stack, err]).includes('SECRET99'), label)
        }

        it('圖檔無法解碼(不是圖檔、空檔、只有前半): 路徑與內容、目標圖與畫面圖皆然', async function () {
            for (let [label, b] of [['不是圖檔', Buffer.from('SECRET99')], ['空檔', Buffer.alloc(0)], ['只有前半', img.subarray(0, Math.floor(img.length / 2))]]) {
                let fp = await save('SECRET99.png', b)
                for (let bad of [fp, b]) {
                    await check(`${label}: 目標圖`, () => compare.calcSimilarity(bad, img, 1), DECODE)
                    await check(`${label}: 畫面圖`, () => compare.calcSimilarityAndDraw(tar, bad, 1, fpOut), DECODE)
                }
            }
            let shot0 = shot
            shot = Buffer.from('SECRET99')
            try {
                await check('截圖', () => compare.screenAndDrawCircle(0, 0, W, H, 10, 10, fpOut), DECODE)
            }
            finally {
                shot = shot0
            }
            assert.equal(fs.existsSync(fpOut), false)
        })

        it('縮放比例無效者以比對失敗拒絕, 圓心無效者以繪製失敗拒絕; 不寫檔', async function () {
            for (let scale of [NaN, 'SECRET99', -1, undefined]) {
                await check(`scale=${scale}`, () => compare.calcSimilarity(tar, img, scale), MATCH)
                await check(`scale=${scale}`, () => compare.calcSimilarityAndDraw(tar, img, scale, fpOut), MATCH)
            }
            for (let v of ['SECRET99', {}]) {
                await check(`px=${typeof v}`, () => compare.screenAndDrawCircle(0, 0, W, H, v, 10, fpOut), DRAW)
                await check(`py=${typeof v}`, () => compare.screenAndDrawCircle(0, 0, W, H, 10, v, fpOut), DRAW)
            }
            assert.equal(fs.existsSync(fpOut), false)
        })

        it('原生錯誤帶系統錯誤碼者保留code, 其餘(含以數字、假值拋出者)無code; 編碼失敗同存檔失敗', async function () {
            let orig = sharp.prototype.toBuffer
            let run = () => compare.calcSimilarityAndDraw(tar, img, 1, fpOut)
            for (let [thrown, code] of [
                [Object.assign(new Error('SECRET99'), { code: 'ENOMEM' }), 'ENOMEM'],
                [new Error('SECRET99'), undefined],
                [undefined, undefined],
                [0, undefined],
                ['SECRET99', undefined],
            ]) {
                for (let [n, message] of [[1, DECODE], [3, WRITE]]) { //第1、2次為解碼兩張圖, 第3次為編碼
                    let i = 0
                    sharp.prototype.toBuffer = async function (...a) {
                        i += 1
                        if (i === n) {
                            throw thrown
                        }
                        return orig.apply(this, a)
                    }
                    try {
                        await check(`第${n}次, ${typeof thrown}`, run, message, code)
                    }
                    finally {
                        sharp.prototype.toBuffer = orig
                    }
                }
            }
            for (let [op, message] of [['resize', MATCH], ['matchTemplate', MATCH], ['minMaxLoc', MATCH], ['rectangle', DRAW]]) {
                for (let thrown of [5243544, 0, new Error('SECRET99')]) {
                    let origOp = cvModule[op]
                    cvModule[op] = () => {
                        throw thrown
                    }
                    try {
                        await check(`${op}, ${typeof thrown}`, run, message)
                    }
                    finally {
                        cvModule[op] = origOp
                    }
                }
            }
        })
    })

})
