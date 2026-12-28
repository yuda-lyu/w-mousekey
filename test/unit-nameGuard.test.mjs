import assert from 'assert'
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

//圖檔名稱(ckPic之name、waitPics與ckPics之names)之檢測(dspec〈輸入參數之檢測機制〉§11決定寫入目標之輸入、K4檢測之值即使用之值、A1陣列元素逐一檢測、V11讀一次、V17檢測先於副作用、K9/V19訊息固定不含給定值):
//名稱會組成{fdTar}/{name}.png與{fdTmp}/{name}.all.png, 非單一路徑段(如'../pic/target')可使產物寫到fdTmp之外; names非陣列者原使waitPics空轉numMax輪後才回傳false.
//螢幕截圖(sc.screenSave)與滑鼠(mk.mouseClick)以測試替身供給/記錄(替身只寫入測試暫存夾內之路徑), 名稱檢測與影像比對走真實實作; 不需桌面、瀏覽器與執行檔
describe('圖檔名稱之檢測(name、names)', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'nameGuard')
    let picDir = path.join(dir, 'pic')
    let tmpDir = path.join(dir, 'tmp')
    let orig = { screenSave: sc.screenSave, mouseClick: mk.mouseClick }
    let screenPresent = null //400x240灰底, 目標圖(80x80)左上角於(120,70), 故中心為(160,110); other.png(另一張圖)不在其中
    let shots = []
    let clicks = []
    let onShot = null //每次截圖(替身)時呼叫, 供測試於辨識進行中改寫names
    let tree0 = []

    let base = (more) => ({ fdTar: picDir, fdTmp: tmpDir, x: 0, y: 0, width: 400, height: 240, threshold: 0.9, ...more })

    //listTree, 夾具夾內全部檔案與資料夾(相對路徑, 排序): 前後相同即未寫入任何東西
    let listTree = (d) => {
        let r = []
        let walk = (cur) => {
            for (let ent of fs.readdirSync(cur, { withFileTypes: true })) {
                let fp = path.join(cur, ent.name)
                r.push(path.relative(dir, fp).replace(/\\/g, '/'))
                if (ent.isDirectory()) {
                    walk(fp)
                }
            }
        }
        walk(d)
        return r.sort()
    }

    before(async function () {
        await ensureImages()
        rmTree(dir)
        fs.mkdirSync(picDir, { recursive: true })
        fs.mkdirSync(tmpDir, { recursive: true })
        fs.copyFileSync(path.join(imgsDir, 'target.png'), path.join(picDir, 'target.png'))
        fs.copyFileSync(path.join(imgsDir, 'btn_c.png'), path.join(picDir, 'other.png'))
        screenPresent = await sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
            .composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()

        //替身: 只寫入測試暫存夾內之路徑(修前版或變異可能指向他處, 不得寫到版控或套件根)
        sc.screenSave = async (x, y, width, height, fp) => {
            shots.push(fp)
            if (onShot) {
                onShot(shots.length)
            }
            if (path.resolve(fp).startsWith(path.resolve(dir) + path.sep)) {
                fs.mkdirSync(path.dirname(fp), { recursive: true })
                fs.writeFileSync(fp, screenPresent)
            }
            return screenPresent
        }
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
        }
        tree0 = listTree(dir)
    })

    after(function () {
        sc.screenSave = orig.screenSave
        mk.mouseClick = orig.mouseClick
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        shots = []
        clicks = []
        onShot = null
        //先前之案若寫了產物(正向對照)則清回初始, 使拒絕案之「未寫入任何東西」比對以tree0為準
        rmTree(tmpDir)
        fs.mkdirSync(tmpDir, { recursive: true })
        for (let fp of listTree(dir)) {
            if (!tree0.includes(fp)) {
                fs.rmSync(path.join(dir, fp), { recursive: true, force: true })
            }
        }
    })

    //固定詞彙(wsemi chkPath之V19字串)
    let EMPTY = 'must be a non-empty string'
    let NUL = 'must not contain a NUL character'
    let SEG = `must be a single file or folder name (no path separators, not '.' or '..', no control characters or <>:"|?*, no trailing dot or space, not a Windows reserved device name)`
    //names之容器與元素經wsemi chkValues(dspec〈資料陣列〉)判定: 非陣列與空陣列、不可讀之陣列、存取器元素之固定詞彙
    let MSG_NAMES = 'invalid names: must be a non-empty array'
    let MSG_READ = 'invalid names: must be a readable array'
    let MSG_READ_VALUE = 'invalid names[0]: must be a readable value'

    //名稱之樣本: [標籤, 值, 說明(EMPTY、NUL、SEG)]; 標籤固定字串(值可能為不可讀之物, 不以JSON.stringify或String組標籤)
    let badNames = [
        ['empty string', '', EMPTY],
        ['number', 5, EMPTY],
        ['zero', 0, EMPTY],
        ['null', null, EMPTY],
        ['undefined', undefined, EMPTY],
        ['true', true, EMPTY],
        ['plain object', {}, EMPTY],
        ['empty array', [], EMPTY],
        ['array of name', ['target'], EMPTY],
        ['String object', new String('target'), EMPTY], // eslint-disable-line no-new-wrappers
        ['function', () => 'target', EMPTY],
        ['NUL', 'a\0b', NUL],
        ['dot', '.', SEG],
        ['dot dot', '..', SEG],
        ['parent escape', '../escape', SEG],
        ['parent then fdTar(解析後仍為有效目標, 產物卻落在fdTar內)', '../pic/target', SEG],
        ['sub then parent(解析後仍為有效目標)', 'sub/../target', SEG],
        ['backslash parent', '..\\escape', SEG],
        ['slash', 'a/b', SEG],
        ['backslash', 'a\\b', SEG],
        ['leading slash', '/abs', SEG],
        ['drive path', 'C:\\x', SEG],
        ['drive relative', 'C:x', SEG],
        ['UNC', '\\\\srv\\share', SEG],
        ['colon', 'a:b', SEG],
        ['star', 'a*b', SEG],
        ['question', 'a?b', SEG],
        ['angle', 'a<b', SEG],
        ['quote', 'a"b', SEG],
        ['pipe', 'a|b', SEG],
        ['newline', 'a\nb', SEG],
        ['tab', 'a\tb', SEG],
        ['reserved device', 'con', SEG],
        ['reserved device upper', 'NUL', SEG],
        ['reserved device com1', 'com1', SEG],
        ['trailing dot', 'a.', SEG],
        ['trailing space', 'a ', SEG],
    ]

    //assertRefused, 拒絕且未做任何副作用(截圖、點擊、寫入任何檔案或資料夾), 並回傳錯誤供呼叫端查訊息
    let assertRefused = async (fn, message, label) => {
        let err = await fn().then(() => null, (e) => e)
        assert.ok(err instanceof Error, `${label}: 須拒絕`)
        assert.strictEqual(err.message, message, label)
        assert.deepStrictEqual([shots, clicks], [[], []], `${label}: 不得截圖或點擊`)
        assert.deepStrictEqual(listTree(dir), tree0, `${label}: 不得寫入任何檔案或資料夾`)
        return err
    }

    describe('ckPic之name', function () {

        it('須為單一路徑段之非空字串: 其餘一律拒絕(固定訊息), 先於截圖、寫檔與點擊(含解析後仍會命中目標圖之\'../pic/target\'、\'sub/../target\')', async function () {
            for (let [label, v, desc] of badNames) {
                //spec dspec §11、V17、V19: name決定產物之寫入位置, 無效即拒絕; 訊息只含程式常數
                await assertRefused(() => ckPic(v, base({})), `invalid name: ${desc}`, `name=${label}`)
            }
        })

        it('訊息不含給定值(K9)', async function () {
            let secret = 'SECRET99'
            for (let v of [`${secret}/x`, `${secret}\0`, `${secret}:`, `../${secret}`]) {
                let err = await ckPic(v, base({})).then(() => null, (e) => e)
                assert.ok(err instanceof Error, '須拒絕')
                assert.ok(!err.message.includes(secret), '訊息不得含給定值')
            }
        })

        it('name之檢測先於opt之讀取: name無效且opt亦無效時先報name', async function () {
            //spec V17: 兩者皆先於副作用; 此處釘住順序(name為第一道)使失敗原因可預期
            await assertRefused(() => ckPic('../x', base({ threshold: 'abc' })), `invalid name: ${SEG}`, 'name+opt')
        })

        it('衍生之檔名({name}.all.png、{name}.det.png)逾255字元者於入口拒絕(名稱至多247字元), 目標圖存在者亦然: 先於opt之讀取, 不建立fdTmp、不截圖; 恰247字元者照常', async function () {
            let fdNew = path.join(dir, 'tmpNew')
            let nameOf = (n) => 'n'.repeat(n)
            //目標圖之檔名為{name}.png, 至251字元皆可存在
            for (let n of [247, 248, 251]) {
                fs.copyFileSync(path.join(picDir, 'target.png'), path.join(picDir, `${nameOf(n)}.png`))
            }
            let tree = listTree(dir)
            for (let n of [248, 251, 252, 300]) {
                for (let opt of [base({ fdTmp: fdNew }), base({ fdTmp: fdNew, threshold: 'abc' })]) {
                    let err = await ckPic(nameOf(n), opt).then(() => null, (e) => e)
                    assert.ok(err instanceof Error, `${n}: 須拒絕`)
                    assert.strictEqual(err.message, 'invalid name: file name too long', String(n))
                }
                assert.deepStrictEqual([shots, clicks], [[], []], String(n))
                assert.deepStrictEqual(listTree(dir), tree, `${n}: 不得建立資料夾或寫檔`)
            }
            assert.strictEqual(await ckPic(nameOf(247), base({ fdTmp: fdNew })), true)
            assert.deepStrictEqual(clicks, [[160, 110]])
            assert.deepStrictEqual(fs.readdirSync(fdNew).sort(), [`${nameOf(247)}.all.png`, `${nameOf(247)}.det.png`])
        })

        it('有效之單一路徑段名稱照舊可用(正向對照): 比對、點擊與產物寫入fdTmp', async function () {
            //含中文、空白與點號於中間之檔名(合法之單一路徑段)
            fs.copyFileSync(path.join(picDir, 'target.png'), path.join(picDir, '目標 圖.v2.png'))
            for (let name of ['target', '目標 圖.v2']) {
                clicks = []
                //spec: 目標圖在畫面上時回傳true並點擊其中心
                assert.strictEqual(await ckPic(name, base({})), true, name)
                assert.deepStrictEqual(clicks, [[160, 110]], name)
                assert.ok(fs.existsSync(path.join(tmpDir, `${name}.all.png`)), name)
                assert.ok(fs.existsSync(path.join(tmpDir, `${name}.det.png`)), name)
            }
        })
    })

    //names之樣本: [標籤, 值, 訊息]
    let badNamesList = [
        ['number', 5, MSG_NAMES],
        ['null', null, MSG_NAMES],
        ['undefined', undefined, MSG_NAMES],
        ['true', true, MSG_NAMES],
        ['plain object', {}, MSG_NAMES],
        ['array-like object', { length: 1, 0: 'target' }, MSG_NAMES],
        ['Set', new Set(['target']), MSG_NAMES],
        ['Map', new Map(), MSG_NAMES],
        ['function', () => ['target'], MSG_NAMES],
        ['empty string', '', `invalid names[0]: ${EMPTY}`],
        ['empty array', [], MSG_NAMES],
        ['single string with slash', 'a/b', `invalid names[0]: ${SEG}`],
        ['single string parent', '../pic/target', `invalid names[0]: ${SEG}`],
        ['array: empty string', [''], `invalid names[0]: ${EMPTY}`],
        ['array: null', [null], `invalid names[0]: ${EMPTY}`],
        ['array: undefined', [undefined], `invalid names[0]: ${EMPTY}`],
        ['array: number', [5], `invalid names[0]: ${EMPTY}`],
        ['array: nested array', [['target']], `invalid names[0]: ${EMPTY}`],
        ['array: [null, null]', [null, null], `invalid names[0]: ${EMPTY}`],
        ['array: slash', ['a/b'], `invalid names[0]: ${SEG}`],
        ['array: dot dot', ['..'], `invalid names[0]: ${SEG}`],
        ['array: NUL', ['a\0b'], `invalid names[0]: ${NUL}`],
        ['array: valid then empty', ['target', ''], `invalid names[1]: ${EMPTY}`],
        ['array: valid then null', ['target', null], `invalid names[1]: ${EMPTY}`],
        ['array: valid then parent(解析後仍命中目標圖)', ['other', '../pic/target'], `invalid names[1]: ${SEG}`],
        ['sparse array with hole', ['other', , 'target'], `invalid names[1]: ${EMPTY}`], // eslint-disable-line no-sparse-arrays
        ['huge sparse array(第1個空位即拒絕, 不走訪全長)', new Array(2 ** 32 - 1), `invalid names[0]: ${EMPTY}`],
        ['array of 3 holes', new Array(3), `invalid names[0]: ${EMPTY}`],
    ]

    //不可讀之陣列: 已撤銷之Proxy、讀自有屬性描述即拋錯之Proxy、存取器元素(不得被呼叫)
    let accessorReads = 0
    let unreadable = () => {
        let { proxy, revoke } = Proxy.revocable([], {})
        revoke()
        let throwing = new Proxy(['target'], {
            getOwnPropertyDescriptor(t, k) {
                if (k === '0') {
                    throw new Error('boom-from-trap')
                }
                return Reflect.getOwnPropertyDescriptor(t, k)
            },
        })
        accessorReads = 0
        let accessor = []
        Object.defineProperty(accessor, 0, {
            enumerable: true,
            get() {
                accessorReads++
                return 'target'
            },
        })
        return [
            ['revoked Proxy', proxy, MSG_READ],
            ['Proxy whose property descriptor read throws', throwing, MSG_READ],
            ['accessor element', accessor, MSG_READ_VALUE],
        ]
    }

    for (let [fn, run] of [
        ['waitPics', (v, onTrace) => waitPics(v, { ...base({ withClick: true }), numMax: 2, timeDelay: 1, onTrace })],
        ['ckPics', (v) => ckPics(v, base({}))],
    ]) {
        describe(`${fn}之names`, function () {

            it('須為非空字串或非空陣列且每個名稱為單一路徑段之非空字串: 其餘一律拒絕(固定訊息), 先於任何輪次、截圖、寫檔與點擊', async function () {
                for (let [label, v, message] of [...badNamesList, ...unreadable()]) {
                    //spec dspec §11、A1(陣列元素逐一檢測, isearr視[null]為空而放行)、V17、V19
                    let rec = makeRecorder()
                    await assertRefused(() => run(v, rec.onTrace), message, `${fn} names=${label}`)
                    assert.deepStrictEqual(rec.events, [], `${fn} names=${label}: 不得進入任何輪次(修前非陣列之names空轉numMax輪才回傳false)`)
                }
                //存取器元素不得被呼叫(檢測之值即使用之值: 存取器每次可回不同值)
                assert.strictEqual(accessorReads, 0, '存取器元素不得被呼叫')
            })

            it('任一名稱逾247字元(衍生之檔名逾255字元)即拒絕, 含排在後面者: 先於任何輪次、截圖、寫檔與點擊', async function () {
                let long = 'n'.repeat(248)
                for (let [v, i] of [[long, 0], [[long], 0], [['target', long], 1]]) {
                    let rec = makeRecorder()
                    await assertRefused(() => run(v, rec.onTrace), `invalid names[${i}]: file name too long`, `${fn} names[${i}]`)
                    assert.deepStrictEqual(rec.events, [])
                }
                //恰247字元者通過名稱檢測(其後以目標圖不存在拒絕)
                await assertRefused(() => run('n'.repeat(247)), 'invalid name: must be the name of an existing png file in opt.fdTar', `${fn} 247`)
            })

            it('訊息不含給定值(K9)', async function () {
                let secret = 'SECRET99'
                for (let v of [`${secret}/x`, [`${secret}/x`], ['target', `${secret}\0`], [`${secret}:`]]) {
                    let err = await run(v).then(() => null, (e) => e)
                    assert.ok(err instanceof Error, '須拒絕')
                    assert.ok(!err.message.includes(secret), '訊息不得含給定值')
                }
            })
        })
    }

    describe('waitPics之names(有效時)', function () {

        let optOf = (onTrace) => ({ ...base({ withClick: true }), numMax: 2, timeDelay: 1, onTrace })

        it('單一字串與陣列皆可: 依序辨識, 第1張未見、第2張見到即結束並點擊(正向對照, 名稱檢測走真實路徑)', async function () {
            for (let v of ['target', ['target'], ['other', 'target']]) {
                clicks = []
                let rec = makeRecorder()
                //spec: 任一張辨識成功即結束並回傳true
                assert.strictEqual(await waitPics(v, optOf(rec.onTrace)), true)
                let checks = rec.events.filter((e) => e.type === 'check').map((e) => [e.name, e.ok])
                assert.deepStrictEqual(checks, Array.isArray(v) && v.length === 2 ? [['other', false], ['target', true]] : [['target', true]])
                assert.deepStrictEqual(clicks, [[160, 110]])
            }
        })

        it('檢測之值即使用之值: 檢測後呼叫端改寫names陣列不影響本次呼叫(K4、V11)', async function () {
            let names = ['other', 'target']
            let rec = makeRecorder()
            //觀察回調於第1輪開始時把第2個名稱改成「解析後仍命中目標圖」之路徑跳脫字串
            let onTrace = (e) => {
                rec.onTrace(e)
                if (e.type === 'round') {
                    names[1] = '../pic/target'
                }
            }
            assert.strictEqual(await waitPics(names, optOf(onTrace)), true)
            let checks = rec.events.filter((e) => e.type === 'check').map((e) => e.name)
            assert.deepStrictEqual(checks, ['other', 'target'])
            //夾具之前提: 觀察回調確實改寫了陣列
            assert.strictEqual(names[1], '../pic/target')
            assert.ok(!fs.existsSync(path.join(dir, 'target.all.png')), '產物不得落在fdTmp之外')
        })

        it('存取器元素(每次讀取可回不同值)被拒絕且不被呼叫: 第1次回目標名稱、其後回路徑跳脫字串者, 不得有任何輪次(V11)', async function () {
            let reads = 0
            let names = ['other', 'x']
            Object.defineProperty(names, 1, {
                enumerable: true,
                get() {
                    reads++
                    return reads === 1 ? 'target' : '../pic/target'
                },
            })
            let rec = makeRecorder()
            await assertRefused(() => waitPics(names, optOf(rec.onTrace)), 'invalid names[1]: must be a readable value', 'accessor')
            assert.strictEqual(reads, 0)
            assert.deepStrictEqual(rec.events, [])
        })
    })

    describe('ckPics之names(有效時)', function () {

        it('依序辨識, 任一張成功即結束(正向對照): 單一字串', async function () {
            //ckPics每張辨識後固定等待1500毫秒, 故只取最小樣本: 1張
            assert.strictEqual(await ckPics('target', base({})), true)
            assert.deepStrictEqual(clicks, [[160, 110]])
        })

        it('全部未命中(正向對照): 回傳false、不點擊, 每個名稱恰辨識一次(不得多走一輪而以不存在之名稱呼叫ckPic)', async function () {
            //ckPics每張辨識後固定等待1500毫秒, 故只取最小樣本: 1張未命中之名稱
            assert.strictEqual(await ckPics(['other'], base({})), false)
            assert.deepStrictEqual(clicks, [])
            assert.deepStrictEqual(shots.map((fp) => path.basename(fp)), ['other.all.png'])
        })

        it('檢測之值即使用之值: 第1張辨識進行中呼叫端改寫names陣列, 不影響第2張之名稱(K4、V11)', async function () {
            //ckPics每張辨識後固定等待1500毫秒, 故本案約3秒(2張); 第1張之截圖(替身)時把第2個名稱改成「解析後仍命中目標圖」之路徑跳脫字串
            let names = ['other', 'target']
            onShot = (n) => {
                if (n === 1) {
                    names[1] = '../pic/target'
                }
            }
            assert.strictEqual(await ckPics(names, base({})), true)
            //夾具之前提: 改寫確實發生
            assert.strictEqual(names[1], '../pic/target')
            assert.deepStrictEqual(shots.map((fp) => path.basename(fp)), ['other.all.png', 'target.all.png'])
            assert.ok(fs.existsSync(path.join(tmpDir, 'target.all.png')))
            assert.ok(!fs.existsSync(path.join(picDir, 'target.all.png')), '產物不得落在fdTmp之外(fdTar內)')
        })
    })
})
