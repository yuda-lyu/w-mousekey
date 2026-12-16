import assert from 'assert'
import path from 'path'
import fs from 'fs'
import cp from 'child_process'
import sharp from 'sharp'
import sc from '../src/screen.mjs'
import mk from '../src/mousekey.mjs'
import ckPic from '../src/ckPic.mjs'
import ensureBins from '../src/ensureBins.mjs'
import { testDir, imgsDir, ensureImages } from './tools/helper.mjs'
import { setBinEnv, toolsDir, repoDir } from './tools/binEnv.mjs'
import { openDirLinks } from './tools/dirLink.mjs'
import { rmTree } from './tools/rmTree.mjs'

//實體輸入之守門: 決定送出幾次實體輸入之參數無效即拒絕(dspec〈輸入參數之檢測機制〉§11安全相關鍵、K2帶預設值之位置參數視同opt鍵、V5 null視為未給)、
//init之函數每鍵只讀一次(V11)且讀取範圍不變、薄包裝ensureBins拒收非一般物件之opt(V4)、寫入目標夾建立失敗即中止於截圖之前(V17).
//滑鼠鍵盤與截圖一律以替身, 不啟動AutoHotkey與截圖exe

describe('mousekey與screen之init、count、amount', function () {
    this.timeout(60000)

    let restoreBin = null
    let out = null

    before(function () {
        restoreBin = setBinEnv('inputGuardChild') //子行程若落到真實路徑, 執行檔取自本機鏡像(不連網), 而啟動本身被子行程攔下
        let r = cp.spawnSync(process.execPath, [path.join(toolsDir, 'inputChild.mjs')], { windowsHide: true, encoding: 'utf8', timeout: 60000 })
        assert.strictEqual(r.status, 0, `${r.stdout}${r.stderr}`)
        out = JSON.parse(r.stdout.trim().split('\n').pop())
    })
    after(function () {
        if (restoreBin) restoreBin()
    })

    //expectTimes, 由給定值之標籤推得應有之結果
    let expectTimes = (name, head, def) => {
        let ok = (n) => ({ error: null, args: [[...head, `number:${n}`]] })
        //訊息固定且帶上限(K9、V19、MK8): 0至1000之整數
        let bad = { error: `invalid ${name}: must be an integer from 0 to 1000`, args: [] }
        let r = { 'undef': ok(def), 'null': ok(def), '2': ok(2), '0': ok(0), '\'3\'': ok(3), '\' 4 \'': ok(4), '1000': ok(1000), '\'1000\'': ok(1000) }
        //界外: 1001與以上(含逼近2**53之值, 修前可無限期霸占滑鼠)
        for (let label of ['\'abc\'', '\'\'', 'inf', 'nan', '1.5', '\'1.5\'', '-1', '\'-1\'', 'true', 'false', '\'0x2\'', '{}', '2**53', '1001', '\'1001\'', '1e9', '9e15']) {
            r[label] = bad
        }
        return r
    }

    it('mouseClick之count: 未給與null取1, 數字字串轉為數值; 給了而非0至1000之整數即拒絕, 不送出任何輸入', function () {
        //spec §11、K2、K4、V5; MK8: count上限1000(界值1000照收、1001拒絕)
        assert.deepStrictEqual(out.click, expectTimes('count', ['number:10', 'number:20', 'string:left'], 1))
    })

    it('mouseScroll之amount: 未給與null取3, 數字字串轉為數值; 給了而非0至1000之整數即拒絕, 不送出任何輸入', function () {
        //spec §11、K2、K4、V5; MK8: amount上限1000(界值1000照收、1001拒絕)
        assert.deepStrictEqual(out.scroll, expectTimes('amount', ['number:10', 'number:20', 'string:up'], 3))
    })

    //expectContent, 由給定值之標籤推得應有之結果: 字串原樣、有限數字字串化, 其餘拒絕且不送出
    let expectContent = (name) => {
        let ok = (s) => ({ error: null, args: [[`string:${s}`]] })
        let bad = { error: `invalid ${name}: must be a string or a finite number`, args: [] }
        let r = { '\'ab\'': ok('ab'), '\'\'': ok(''), '\' \'': ok(' '), '\'undefined\'': ok('undefined'), '5': ok('5'), '0': ok('0'), '-0': ok('0'), '-1.5': ok('-1.5') }
        for (let label of ['undef', 'null', 'nan', 'inf', 'true', 'false', '{}', '[]', '[\'a\']', 'new String', 'bigint', 'function', 'symbol']) {
            r[label] = bad
        }
        return r
    }

    for (let [fn, name] of [['sendChar', 'char'], ['sendString', 'str'], ['sendCombo', 'combo']]) {
        it(`${fn}: 只送字串與有限數字; undefined、null與其他值拒絕, 不鍵入任何字樣`, function () {
            //spec: 不得把undefined、null、物件等字串化後送出
            assert.deepStrictEqual(out[fn], expectContent(name))
        })
    }

    it('mouseDblClick: 點擊次數2', function () {
        assert.deepStrictEqual(out.dbl, [['number:5', 'number:6', 'string:left', 'number:2']])
    })

    it('button: 只收\'left\'、\'right\'、\'middle\'之原始字串(不分大小寫, 未給與null取\'left\'); 其餘拒絕(固定訊息、不含給定值), 不送出任何輸入', function () {
        //spec MK7、K9、V19: 訊息固定; 只收原始字串(陣列、包裝物件、自訂toString之物件於修前經String()轉換而放行)
        //spec K2、V5: 帶預設值之位置參數視同opt鍵, null視為未給而取預設(與count、amount一致; 原null被拒絕, 預設值只擋undefined)
        let msg = `invalid button: must be one of 'left', 'right', 'middle'`
        let good = { '\'left\'': 'left', '\'LEFT\'': 'left', '\'Right\'': 'right', '\'middle\'': 'middle', 'undef': 'left', 'null': 'left' }
        let bad = ['\'\'', '\'x\'', '\'SECRET99\'', '\' left\'', '5', 'true', '{}', '[\'left\']', 'new String', 'toString object', 'symbol']
        let tails = {
            mouseClick: (b) => ['number:10', 'number:20', `string:${b}`, 'number:1'],
            mouseDblClick: (b) => ['number:10', 'number:20', `string:${b}`, 'number:2'],
            mouseDrag: (b) => ['number:10', 'number:20', 'number:30', 'number:40', `string:${b}`],
        }
        for (let fn of Object.keys(tails)) {
            let want = {}
            for (let [label, b] of Object.entries(good)) {
                want[label] = { error: null, args: [tails[fn](b)] }
            }
            for (let label of bad) {
                want[label] = { error: msg, args: [] }
            }
            assert.deepStrictEqual(out.btn[fn], want, fn)
        }
    })

    it('direction: 只收\'up\'、\'down\'、\'left\'、\'right\'之原始字串(不分大小寫, 必須參數); 其餘拒絕(固定訊息、不含給定值), 不送出任何輸入', function () {
        let msg = `invalid direction: must be one of 'up', 'down', 'left', 'right'`
        let want = {}
        for (let [label, d] of Object.entries({ '\'up\'': 'up', '\'DOWN\'': 'down', '\'Left\'': 'left', '\'right\'': 'right' })) {
            want[label] = { error: null, args: [['number:10', 'number:20', `string:${d}`, 'number:3']] }
        }
        for (let label of ['undef', 'null', '\'\'', '\'x\'', '\'SECRET99\'', '\' up\'', '5', 'true', '{}', '[\'up\']', 'new String', 'toString object', 'symbol']) {
            want[label] = { error: msg, args: [] }
        }
        assert.deepStrictEqual(out.dir, want)
    })

    //座標之有效數值(標籤 → 應送出之數值): 整數、小數、負數、0照原值送出(修前修後相同之正向對照)
    let coordNum = { '7': 7, '1.5': 1.5, '-3': -3, '0': 0, '-0': 0 }
    //座標之數字字串(標籤 → 應送出之數值): 以轉換後之數值送出(K4)
    let coordStr = { '\'7\'': 7, '\' 7 \'': 7, '\'1.5\'': 1.5, '\'-3\'': -3, '\'-0.5\'': -0.5, '\'1e2\'': 100, '\'+5\'': 5, '\'.5\'': 0.5 }
    //座標之無效樣本: 未給(undefined)、null、空字串與空白、非數字字串、十六進位與千分位、溢位、NaN、±Infinity、布林(K5)、BigInt(K6)、物件、陣列、包裝物件、Symbol
    let coordBad = ['undef', 'null', '\'\'', '\'  \'', '\'abc\'', '\'0x10\'', '\'1,234\'', '\'1e400\'', 'nan', 'inf', '-inf', '\'Infinity\'', 'true', 'false', 'bigint', '{}', '[]', '[7]', 'new Number', 'symbol']
    let coordCases = [
        ['mouseClick', ['x', 'y'], [10, 20], ['string:left', 'number:1']],
        ['mouseDblClick', ['x', 'y'], [10, 20], ['string:left', 'number:2']],
        ['mouseDrag', ['x1', 'y1', 'x2', 'y2'], [10, 20, 30, 40], ['string:left']],
        ['mouseScroll', ['x', 'y'], [10, 20], ['string:up', 'number:3']],
    ]

    //pickCoords, 自子行程之結果取指定標籤之各案
    let pickCoords = (fn, names, labels) => {
        let r = {}
        for (let name of names) {
            r[name] = {}
            for (let label of labels) {
                r[name][label] = out.coords[fn][name][label]
            }
        }
        return r
    }

    //expectSent, 各位置代入有效樣本時之應有結果: 只送出一次, 該位置為應送出之數值, 其餘座標照原值
    let expectSent = (names, base, tail, good) => {
        let r = {}
        for (let [i, name] of names.entries()) {
            r[name] = {}
            for (let [label, n] of Object.entries(good)) {
                let args = base.map((b) => `number:${b}`)
                args[i] = `number:${n}`
                r[name][label] = { error: null, args: [[...args, ...tail]] }
            }
        }
        return r
    }

    it('座標之有效數值(整數、小數、負數、0): 照原值送出一次(正向對照)', function () {
        for (let [fn, names, base, tail] of coordCases) {
            //spec 主控裁示(第906項): 收小數、負數(多螢幕之座標可為負); 有效輸入之行為不變
            assert.deepStrictEqual(pickCoords(fn, names, Object.keys(coordNum)), expectSent(names, base, tail, coordNum), fn)
        }
    })

    it('座標之數字字串(含頭尾空白、科學記號、正號): 以轉換後之數值送出', function () {
        for (let [fn, names, base, tail] of coordCases) {
            //spec 主控裁示(第906項)、dspec K4: 數字字串一經判定即使用轉換後之數值
            assert.deepStrictEqual(pickCoords(fn, names, Object.keys(coordStr)), expectSent(names, base, tail, coordStr), fn)
        }
    })

    for (let [fn, names] of coordCases) {
        it(`${fn}之座標: undefined、null、空字串、非數字字串、NaN、Infinity、布林、BigInt等拒絕, 不送出任何輸入`, function () {
            let want = {}
            for (let name of names) {
                want[name] = {}
                for (let label of coordBad) {
                    want[name][label] = { error: `invalid ${name}: must be a valid number`, args: [] }
                }
            }
            //spec 主控裁示(第906項): 座標為一般參數(dspec K2, 必給), 須為有效數字(N2), 否則拒絕; 布林不當數字(K5); BigInt無效(K6); 訊息固定、不含給定值(K9、V19)
            assert.deepStrictEqual(pickCoords(fn, names, coordBad), want)
        })
    }

    it('座標之樣本全集皆已分類(有效數值、數字字串、無效)', function () {
        //測試自身之前提: 子行程所代入之樣本與上列三類一一對應, 免得新增樣本未被斷言
        let all = [...Object.keys(coordNum), ...Object.keys(coordStr), ...coordBad].sort()
        for (let [fn, names] of coordCases) {
            for (let name of names) {
                assert.deepStrictEqual(Object.keys(out.coords[fn][name]).sort(), all, `${fn}.${name}`)
            }
        }
    })

    it('座標無效之失敗通道: 回傳之Promise reject, 不同步拋錯', function () {
        //spec dspec §5.1: 回傳Promise者reject
        assert.strictEqual(out.coordChannel, 'rejected')
    })

    it('init讀取範圍不變: 繼承屬性與類別原型方法上之替身照舊採用', function () {
        //spec 主控裁示: 只改為每鍵讀一次, 不改讀取範圍(類別實例上之替身被忽略會改用真實滑鼠鍵盤)
        assert.deepStrictEqual(out.mkInherited, ['inherited'])
        assert.deepStrictEqual(out.mkProto, ['proto'])
        assert.strictEqual(out.scInherited, 'inherited')
    })

    it('init每鍵只讀一次: 檢測之值即儲存之值', function () {
        //spec V11
        assert.deepStrictEqual(out.mkOnce, { reads: 1, calls: ['first'], error: null })
        assert.deepStrictEqual(out.scOnce, { reads: 1, shot: 'first' })
    })

    it('init之opt為null、未給、{}、moukey為null或undefined: 視為未注入, 不拋錯(修前init(null)為TypeError), 已注入者不變', function () {
        //spec V5(null視為未給)、K2; MK8: init(null)不得拋TypeError
        let none = { nullOpt: null, noOpt: null, emptyOpt: null, moukeyNull: null, moukeyUndef: null }
        assert.deepStrictEqual({ ...out.mkInit, bad: undefined, kept: undefined }, { ...none, bad: undefined, kept: undefined })
        assert.deepStrictEqual(out.mkInit.kept, ['first'])
    })

    it('init之moukey給了而非函數即拒絕(固定訊息), 已注入者不變', function () {
        //spec 輸入參數之檢測機制 K3例外(決定實體輸入落點之鍵): 忽略會使本應由替身接手之動作落到真實之滑鼠鍵盤; V19訊息不帶值
        let want = {}
        for (let label of ['\'abc\'', '\'\'', '5', '0', 'true', 'false', '{}', '[]', 'symbol']) {
            want[label] = 'Error: invalid opt.moukey: must be a function'
        }
        assert.deepStrictEqual(out.mkInit.bad, want)
        assert.deepStrictEqual(out.mkInit.kept, ['first'])
    })

    it('screen.init之opt為null、未給、{}、screenshot為null或undefined: 視為未注入, 不拋錯, 已注入者不變', function () {
        let none = { nullOpt: null, noOpt: null, emptyOpt: null, screenshotNull: null, screenshotUndef: null }
        assert.deepStrictEqual({ ...out.scInit, bad: undefined, kept: undefined }, { ...none, bad: undefined, kept: undefined })
        assert.strictEqual(out.scInit.kept, 'first')
    })

    it('screen.init之screenshot給了而非函數即拒絕(固定訊息), 已注入者不變', function () {
        let want = {}
        for (let label of ['\'abc\'', '\'\'', '5', '0', 'true', 'false', '{}', '[]', 'symbol']) {
            want[label] = 'Error: invalid opt.screenshot: must be a function'
        }
        assert.deepStrictEqual(out.scInit.bad, want)
        assert.strictEqual(out.scInit.kept, 'first')
    })

    it('上列各案皆未落到真實之啟動路徑', function () {
        assert.deepStrictEqual(out.real, [])
    })
})


describe('ensureBins之opt', function () {
    this.timeout(60000)

    let restoreBin = null
    let origFetch = null

    before(function () {
        restoreBin = setBinEnv('inputGuardBins') //本機鏡像、離線
        origFetch = globalThis.fetch
        globalThis.fetch = () => Promise.reject(new Error('global fetch must not be used'))
    })
    after(function () {
        globalThis.fetch = origFetch
        if (restoreBin) restoreBin()
    })

    it('非一般物件即拒收(E_ARG), 不取任何檔; 自帶pkgRoot之類別實例亦拒收', async function () {
        //自帶pkgRoot與names之類別實例: 原樣交下層時下層照收(只在缺pkgRoot時才拒)
        class Carry {
            constructor() {
                this.pkgRoot = repoDir
                this.names = 'zclick.ahk'
            }
        }
        for (let [label, v] of [['string', 'abc'], ['number', 5], ['zero', 0], ['empty string', ''], ['false', false], ['array', []], ['function', () => {}], ['map', new Map()], ['class instance', new Carry()]]) {
            //spec V4: 本入口有嚴格鍵, opt非一般物件即拒; V19訊息不帶值
            let err = await ensureBins(v).then(() => null, (e) => e)
            assert.deepStrictEqual(err && [err.message, err.code, err.step], ['invalid opt: must be a readable object', 'E_ARG', 'argument'], label)
        }
        assert.strictEqual(fs.existsSync(process.env.W_BIN_CACHE), false, '拒收須先於任何取檔')
    })

    it('回傳Promise之失敗通道: 拒收為reject, 不同步拋錯', function () {
        let p = ensureBins('abc')
        assert.strictEqual(typeof p.then, 'function')
        return assert.rejects(() => p, { code: 'E_ARG' })
    })

    it('一般物件、null與未給照舊取檔', async function () {
        let r1 = await ensureBins({ names: 'zclick.ahk' })
        assert.deepStrictEqual(Object.keys(r1), ['zclick.ahk'])
        let o = Object.create(null)
        o.names = 'zdrag.ahk'
        assert.deepStrictEqual(Object.keys(await ensureBins(o)), ['zdrag.ahk'])
        let all = Object.keys(await ensureBins()).sort()
        assert.deepStrictEqual(Object.keys(await ensureBins(null)).sort(), all)
        assert.ok(all.length > 2)
    })

    it('不採用之鍵(注入用之fs、path、spawn、crypto、Readable、pipeline,與pkgRoot、floatingManifestUrl、callerOpt)由下層忽略: 給任何值皆照舊取檔(原為前四者無效即E_ARG)', async function () {
        //改由wsemi fsEnsureBins之callerOpt單點檢測(輸入參數之檢測機制V4、V11): 注入鍵與本套件自給之鍵不由使用端決定
        for (let v of [5, 'abc', true, null, {}, [], () => {}]) {
            let r = await ensureBins({ names: 'zclick.ahk', fs: v, path: v, spawn: v, crypto: v, Readable: v, pipeline: v, pkgRoot: v, floatingManifestUrl: v, callerOpt: v })
            assert.deepStrictEqual(Object.keys(r), ['zclick.ahk'], `值為${typeof v}`)
        }
    })

    it('讀取即拋錯之鍵(存取器)視為未給, 不拋原生錯誤、不被讀取到使用(原為floatingManifestUrl之存取器拋錯即E_ARG)', async function () {
        let hit = 0
        let o = { names: 'zclick.ahk' }
        Object.defineProperty(o, 'floatingManifestUrl', {
            get() {
                hit++
                throw new Error('getter floatingManifestUrl')
            },
            enumerable: true,
            configurable: true,
        })
        let r = await ensureBins(o)
        assert.deepStrictEqual(Object.keys(r), ['zclick.ahk'])
        assert.ok(hit <= 1, '不被重複讀取')
    })

    it('自有而不可列舉之names亦讀取(下層以自有屬性描述讀取; 原只收可列舉鍵而忽略, 回傳全部檔)', async function () {
        let o = {}
        Object.defineProperty(o, 'names', { value: 'zdrag.ahk', enumerable: false, configurable: true })
        let r = await ensureBins(o)
        assert.deepStrictEqual(Object.keys(r), ['zdrag.ahk'])
    })
})


describe('ckPic建立fdTmp之結果', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'inputGuard')
    let picDir = path.join(dir, 'pic')
    let orig = { screenSave: sc.screenSave, mouseClick: mk.mouseClick }
    let screenPresent = null
    let shots = []
    let clicks = []
    let links = null //目錄連結夾具之位置: 首選dir, 不能建連結時改用系統暫存夾(tools/dirLink.mjs)

    let run = (fdTmp) => ckPic('target', { fdTar: picDir, fdTmp, x: 0, y: 0, width: 400, height: 240, threshold: 0.9 })

    //skipLinkPart, 兩處皆不能建目錄連結時略過需連結之部分: 原因寫入案名與紀錄, 列為pending而非通過(不需連結之斷言須先於本函數執行)
    let skipLinkPart = (ctx, part) => {
        ctx.test.title += ` [略過${part}: ${links.reason}]`
        console.log(`    [dir-link] 略過${part}: ${links.reason}`)
        ctx.skip()
    }

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(picDir, { recursive: true })
        fs.copyFileSync(path.join(imgsDir, 'target.png'), path.join(picDir, 'target.png'))
        links = openDirLinks(dir)
        if (links.moved) {
            console.log(`    [dir-link] ${links.reason}`)
        }
        screenPresent = await sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
            .composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()
        sc.screenSave = async (x, y, width, height, fp) => {
            shots.push(fp)
            fs.writeFileSync(fp, screenPresent)
            return screenPresent
        }
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
        }
    })

    after(function () {
        sc.screenSave = orig.screenSave
        mk.mouseClick = orig.mouseClick
        //先逐一拆除目錄連結, 再遞迴刪除
        if (links) links.close()
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        shots = []
        clicks = []
    })

    it('fdTmp為既有檔案、檔案之下層、懸空之目錄連結: 建夾失敗即拒絕, 先於截圖與點擊', async function () {
        let fpFile = path.join(dir, 'a-file')
        fs.writeFileSync(fpFile, 'x')
        let fds = [fpFile, path.join(fpFile, 'sub')]
        if (links.ok) {
            let fdGone = path.join(links.dir, 'gone')
            fs.mkdirSync(fdGone)
            let dangling = links.link(fdGone, 'dangling')
            fs.rmdirSync(fdGone)
            //夾具之前提: 連結本身在, 其目標不在
            assert.deepStrictEqual([fs.lstatSync(dangling).isSymbolicLink(), fs.existsSync(dangling)], [true, false])
            fds.push(dangling)
        }
        for (let fdTmp of fds) {
            //spec V17: 失敗須先於副作用; 訊息為固定詞彙, 不帶路徑
            await assert.rejects(() => run(fdTmp), (err) => err.message === 'ckPic: failed to create the folder of opt.fdTmp', path.basename(fdTmp))
        }
        assert.deepStrictEqual([shots, clicks], [[], []])
        if (!links.ok) skipLinkPart(this, '懸空之目錄連結')
    })

    it('fdTmp不存在即建立; 指向資料夾之目錄連結照舊可用', async function () {
        let fdNew = path.join(dir, 'new', 'deep')
        assert.strictEqual(await run(fdNew), true)
        assert.ok(fs.existsSync(path.join(fdNew, 'target.det.png')))
        if (!links.ok) skipLinkPart(this, '指向資料夾之目錄連結')
        let fdReal = path.join(links.dir, 'real')
        fs.mkdirSync(fdReal)
        let fdLink = links.link(fdReal, 'linked')
        //夾具之前提: 是連結, 且指向資料夾
        assert.deepStrictEqual([fs.lstatSync(fdLink).isSymbolicLink(), fs.statSync(fdLink).isDirectory()], [true, true])
        assert.strictEqual(await run(fdLink), true)
        assert.ok(fs.existsSync(path.join(fdReal, 'target.det.png')), '產物寫入連結所指之資料夾')
        assert.strictEqual(clicks.length, 2)
    })
})
