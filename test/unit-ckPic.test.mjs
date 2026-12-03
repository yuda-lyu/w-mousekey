import assert from 'assert'
import path from 'path'
import fs from 'fs'
import sharp from 'sharp'
import sc from '../src/screen.mjs'
import mk from '../src/mousekey.mjs'
import ckPic from '../src/ckPic.mjs'
import { testDir, imgsDir, fileUrl, checkAhk, checkScreen, assertDesktopVisible, skipUnlessRealChrome, launchBrowser, ensureImages, waitPageReady, waitTargetOnScreen, waitText } from './tools/helper.mjs'
import { setBinEnv } from './tools/binEnv.mjs'

//ckPic之辨識與點擊邏輯: 螢幕截圖(sc.screenSave)與滑鼠(mk.mouseClick)以測試替身供給/記錄, 影像比對走真實實作; 不需桌面、瀏覽器與執行檔, 故於預設全套中跑
describe('ckPic (替身截圖與滑鼠)', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'ckPicSub')
    let picDir = path.join(dir, 'pic')
    let tmpDir = path.join(dir, 'tmp')
    let orig = { screenSave: sc.screenSave, mouseClick: mk.mouseClick }
    let screenPresent = null //400x240灰底, 目標圖(80x80)左上角於(120,70), 故中心為(160,110)
    let screenAbsent = null //同底, 只有另一張不同之圖
    let frame = null
    let shots = []
    let clicks = []
    let opt = (more) => ({ fdTar: picDir, fdTmp: tmpDir, x: 0, y: 0, width: 400, height: 240, threshold: 0.9, ...more })

    before(async function () {
        await ensureImages()
        fs.rmSync(dir, { recursive: true, force: true })
        fs.mkdirSync(picDir, { recursive: true })
        fs.mkdirSync(tmpDir, { recursive: true })
        fs.copyFileSync(path.join(imgsDir, 'target.png'), path.join(picDir, 'target.png'))

        let bg = () => sharp({ create: { width: 400, height: 240, channels: 3, background: { r: 224, g: 224, b: 224 } } })
        screenPresent = await bg().composite([{ input: path.join(imgsDir, 'target.png'), left: 120, top: 70 }]).png().toBuffer()
        screenAbsent = await bg().composite([{ input: path.join(imgsDir, 'btn_c.png'), left: 120, top: 70 }]).png().toBuffer()

        sc.screenSave = async (x, y, width, height, fp) => {
            shots.push([x, y, width, height])
            fs.writeFileSync(fp, frame)
            return frame
        }
        mk.mouseClick = async (x, y) => {
            clicks.push([x, y])
        }
    })

    after(function () {
        sc.screenSave = orig.screenSave
        mk.mouseClick = orig.mouseClick
        fs.rmSync(dir, { recursive: true, force: true })
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        frame = null
        shots = []
        clicks = []
    })

    it('辨識目標圖(withClick=false)回傳true, 不點擊', async function () {
        frame = screenPresent
        let result = await ckPic('target', opt({ withClick: false }))
        //spec: ckPic辨識成功回傳true; withClick=false不點擊
        assert.strictEqual(result, true)
        assert.deepStrictEqual(clicks, [])
        assert.deepStrictEqual(shots, [[0, 0, 400, 240]])
    })

    it('辨識目標圖並點擊(withClick=true): 點擊位置為目標圖中心加上擷取區域之偏移', async function () {
        frame = screenPresent
        let result = await ckPic('target', opt({ withClick: true, x: 10, y: 20 }))
        //spec: ckPic withClick辨識成功後點擊圖片中心(螢幕座標=擷取區域之左上角+圖內中心)
        assert.strictEqual(result, true)
        assert.deepStrictEqual(shots, [[10, 20, 400, 240]])
        assert.deepStrictEqual(clicks, [[170, 130]])
    })

    it('畫面無目標圖: 回傳false, 不點擊', async function () {
        frame = screenAbsent
        let result = await ckPic('target', opt({ withClick: true }))
        //spec: 相似度未過threshold回傳false且不點擊
        assert.strictEqual(result, false)
        assert.deepStrictEqual(clicks, [])
    })
})

//同步原則: 載入後等頁面就緒並以桌面截圖見到目標為條件(辨識成功才進行), 點擊後等#result之文字, 不以固定延時作同步手段;
//本段以實體桌面截圖與AHK點擊操作有頭之安裝版Chrome, 須設WMOUSEKEY_REAL_CHROME=1才跑(規則R09)
describe('ckPic (有頭真Chrome與真實桌面)', function () {
    this.timeout(60000)

    let browser, page
    let restoreBin = null
    let picDir = path.join(testDir, '_pic')
    let tmpDir = path.join(testDir, '_tmp')
    let screenWidth, screenHeight

    before(async function () {
        skipUnlessRealChrome(this)
        restoreBin = setBinEnv('ckPic') //執行檔取自repo bin/之本機鏡像, 不連網
        if (!(await checkAhk())) this.skip()
        if (!(await checkScreen())) this.skip()
        await assertDesktopVisible()
        await ensureImages()
        fs.mkdirSync(picDir, { recursive: true })
        fs.mkdirSync(tmpDir, { recursive: true })

        ;({ browser, page } = await launchBrowser())

        //開啟test.html
        await page.goto(fileUrl('test_compare.html'))
        await waitPageReady(page)

        //從全螢幕截圖裁切btn_a作為target(與ckPic同一截圖來源); 桌面截圖須見到目標(辨識成功)才裁切
        let fullPath = path.join(tmpDir, '_fullscreen.png')
        let match = await waitTargetOnScreen(fullPath)
        console.log('    raw target match: sim=%s pos=(%d,%d)', match.similarity.toFixed(4), match.x, match.y)
        let fullMeta = await sharp(fullPath).metadata()
        screenWidth = fullMeta.width
        screenHeight = fullMeta.height

        await sharp(fullPath)
            .extract({ left: match.x, top: match.y, width: match.width, height: match.height })
            .toFile(path.join(picDir, 'target.png'))
    })

    after(async function () {
        this.timeout(120000) //僅防懸置之上限: 滿載時關閉有頭Chrome可能逾describe之逾時
        if (!restoreBin) {
            return //未啟用(before已略過, 未做任何準備): 不清理, 免得刪到其他測試之test/_tmp
        }
        if (browser) await browser.close()
        restoreBin()
        try {
            fs.rmSync(picDir, { recursive: true })
        }
        catch { /* ignore */ }
        try {
            fs.rmSync(tmpDir, { recursive: true })
        }
        catch { /* ignore */ }
    })

    it('辨識目標圖(withClick=false)回傳true', async function () {
        let result = await ckPic('target', {
            fdTar: picDir,
            fdTmp: tmpDir,
            x: 0,
            y: 0,
            width: screenWidth,
            height: screenHeight,
            threshold: 0.9,
            withClick: false,
        })

        assert.strictEqual(result, true, 'ckPic應辨識成功')
    })

    it('辨識目標圖並點擊, 結果文字為A', async function () {
        //reload乾淨狀態, 等頁面就緒且桌面見到目標圖
        await page.goto(fileUrl('test_compare.html'))
        await waitPageReady(page)
        await waitTargetOnScreen(path.join(tmpDir, '_ready.png'))

        let result = await ckPic('target', {
            fdTar: picDir,
            fdTmp: tmpDir,
            x: 0,
            y: 0,
            width: screenWidth,
            height: screenHeight,
            threshold: 0.9,
            withClick: true,
        })

        assert.strictEqual(result, true, 'ckPic應回傳true')

        //spec: ckPic withClick辨識成功後點擊圖片中心 -> 圖片A之click使#result為'A'
        let text = await waitText(page, '#result', 'A')
        assert.strictEqual(text, 'A', '應點擊到圖片A')
    })
})
