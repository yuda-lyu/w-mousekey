//R07接線測試(R-PW-WIRING): 本套件測試啟動瀏覽器之兩個入口(test/tools/helper.mjs之launchBrowser、launchHeadlessBrowser)確實經w-playwright, 送出之選項含守門
//以wpw.setBrowserTypeForTest之替身斷言(含替身確被呼叫); 另一案經next()走真路徑(完整流程後以headless shell實際啟動, 不啟動真Chrome/Edge/完整Chromium);
//R09: 有頭之安裝版Chrome只在實機測試開關啟用時啟動——啟用路徑以替身(不呼叫next, 不啟動)證明送出之選項, 未啟用時證明一次都不呼叫BrowserType
//真路徑案需Playwright受管瀏覽器(首次需連網下載約130MB): 於其子describe之before集中取得(規則R08, 見test/tools/pwInstall.mjs; 時限對齊安裝預算, 取得失敗即失敗, 僅明確離線W_BIN_OFFLINE才略過並輸出原因)
import assert from 'assert'
import wpw from 'w-playwright'
import { launchBrowser, launchHeadlessBrowser, skipUnlessRealChrome, REAL_CHROME_ENV } from './tools/helper.mjs'
import { PW_INSTALL_BUDGET_MS, ensurePwBrowserOrSkip } from './tools/pwInstall.mjs'

const GUARD = 'AutofillAiWalletPrivatePasses'

//啟用實機測試之環境(注入用; 啟用路徑一律在替身下走, 不啟動有頭瀏覽器)
const ON = { WMOUSEKEY_REAL_CHROME: '1' }

//假瀏覽器: 記錄newPage之選項與addInitScript次數
function fakeBrowser(rec) {
    return {
        newPage: async (po) => {
            rec.pageOpts.push(po)
            return {
                addInitScript: async () => {
                    rec.scripts++
                },
            }
        },
        close: async () => {},
    }
}

//守門: 恰一串--disable-features(開關名大小寫與單連字號之變體一併計入)且為args最後一個元素, 集合含守門功能與Playwright全部預設;
//Playwright預設之那一串被去掉(ignoreDefaultArgs含一個--disable-features=開頭之項)
function assertGuard(o) {
    let dis = o.args.filter((a) => /^--?disable-features(=|$)/i.test(a))
    assert.strictEqual(dis.length, 1, JSON.stringify(o.args))
    assert.strictEqual(o.args[o.args.length - 1], dis[0])
    assert(dis[0].startsWith('--disable-features='))

    let names = featureNames(dis[0])
    assert(names.has(GUARD))
    let info = wpw.getPlaywrightInfo()
    assert(info.defaultDisableFeatures.length > 0)
    for (let n of info.defaultDisableFeatures) {
        assert(names.has(n), `缺Playwright預設之${n}`)
    }

    assert(Array.isArray(o.ignoreDefaultArgs))
    assert(o.ignoreDefaultArgs.some((a) => a.startsWith('--disable-features=')))
}

//功能開關名之集合(去前置*, 取<與:之前)
function featureNames(arg) {
    return new Set(arg.slice(arg.indexOf('=') + 1).split(',').map((s) => s.trim().replace(/^\*/, '').split(/[<:]/)[0]).filter((s) => s !== ''))
}

describe('R07: launchBrowser經w-playwright(接線)', function () {
    this.timeout(180000)

    let restore = null

    afterEach(function () {
        if (restore) {
            restore()
            restore = null
        }
    })

    it('R07-5 啟用實機測試時launchBrowser以有頭真Chrome之選項呼叫w-playwright, 送出之args含守門且恰一串--disable-features(最後一個元素)', async function () {
        //spec: 設計§5.1w-mousekey列(改用w-playwright之launchChromium, 選項headless為false且channel為chrome); 守門: 每次啟動恰一串--disable-features含Playwright預設與守門功能
        let seen = []
        let rec = { pageOpts: [], scripts: 0 }
        restore = wpw.setBrowserTypeForTest({
            launch: async (o) => {
                seen.push(o)
                return fakeBrowser(rec)
            },
        })
        let { browser, page } = await launchBrowser({ env: ON })
        assert(browser && page)

        //替身確被呼叫(依賴樹有兩份w-playwright時替身只作用於測試所引用之一份, 未斷言即可能空過)
        assert.strictEqual(seen.length, 1)
        let o = seen[0]
        assert.strictEqual(o.headless, false)
        assert.strictEqual(o.channel, 'chrome')
        assertGuard(o)

        //頁面選項不變(本檔既有: 800x400, dsf 1), 並注入事件紀錄器
        assert.deepStrictEqual(rec.pageOpts, [{ viewport: { width: 800, height: 400 }, deviceScaleFactor: 1 }])
        assert.strictEqual(rec.scripts, 1)
        await browser.close()
    })

    it('R07-7 未啟用實機測試(環境變數未設或非恰為1)時launchBrowser拒絕啟動, BrowserType一次都不被呼叫(含不帶參數讀process.env之呼叫)', async function () {
        //spec: 規則R09: 需有頭真Chrome者以環境變數明示開啟才啟動; 閘門在唯一入口, 即使某測試檔漏了skip也不會開出視窗
        let seen = 0
        restore = wpw.setBrowserTypeForTest({
            launch: async () => {
                seen++
                return fakeBrowser({ pageOpts: [], scripts: 0 })
            },
        })
        for (let env of [{}, { [REAL_CHROME_ENV]: '' }, { [REAL_CHROME_ENV]: '0' }, { [REAL_CHROME_ENV]: 'true' }]) {
            await assert.rejects(() => launchBrowser({ env }), /WMOUSEKEY_REAL_CHROME=1/, JSON.stringify(env))
        }
        let bk = process.env[REAL_CHROME_ENV]
        delete process.env[REAL_CHROME_ENV]
        try {
            await assert.rejects(() => launchBrowser(), /WMOUSEKEY_REAL_CHROME=1/)
        }
        finally {
            if (bk !== undefined) {
                process.env[REAL_CHROME_ENV] = bk
            }
        }
        assert.strictEqual(seen, 0)
    })

    it('R07-8 launchHeadlessBrowser以受管headless shell之選項呼叫w-playwright(無channel、無executablePath、無頭), 送出之args含守門', async function () {
        //spec: 規則R09: 只驗頁面與影像比對之測試用Playwright自帶之headless shell, 不啟動安裝版瀏覽器、不開視窗
        let seen = []
        let rec = { pageOpts: [], scripts: 0 }
        restore = wpw.setBrowserTypeForTest({
            launch: async (o) => {
                seen.push(o)
                return fakeBrowser(rec)
            },
        })
        let { browser, page } = await launchHeadlessBrowser()
        assert(browser && page)
        assert.strictEqual(seen.length, 1)
        let o = seen[0]
        assert.strictEqual(o.headless, true)
        assert.strictEqual(o.channel, undefined)
        assert.strictEqual(o.executablePath, undefined)
        assertGuard(o)
        assert.deepStrictEqual(rec.pageOpts, [{ viewport: { width: 800, height: 400 }, deviceScaleFactor: 1 }])
        assert.strictEqual(rec.scripts, 1)
        await browser.close()
    })

    it('R07-9 skipUnlessRealChrome: 未啟用即呼叫ctx.skip並印原因(含套件名與開啟方式), 恰為1時不略過', function () {
        //spec: 規則R09: 未開啟即this.skip()並印原因
        let logs = []
        let skipped = 0
        let ctx = { test: { parent: { title: 'T-suite' } }, skip: () => skipped++ }
        for (let env of [{}, { [REAL_CHROME_ENV]: '0' }, { [REAL_CHROME_ENV]: 'true' }, { [REAL_CHROME_ENV]: ' 1' }]) {
            skipUnlessRealChrome(ctx, env, (s) => logs.push(s))
        }
        assert.strictEqual(skipped, 4)
        assert.strictEqual(logs.length, 4)
        assert(logs[0].includes('T-suite') && logs[0].includes('WMOUSEKEY_REAL_CHROME=1') && logs[0].includes('略過'), logs[0])
        skipUnlessRealChrome(ctx, ON, (s) => logs.push(s))
        assert.strictEqual(skipped, 4)
        assert.strictEqual(logs.length, 4)
    })

    //R07-6需Playwright受管瀏覽器(headless shell, 約130MB): 集中於此before取得(時限對齊安裝預算, 不受全域案時限180秒約束), 不在it內取得(規則R08);
    //取得失敗即before失敗(不略過, 乾淨環境才不會悄悄不跑); 僅明確離線環境(W_BIN_OFFLINE為1或true)才略過並輸出原因;
    //獨立之子describe: 取得失敗不連累不需瀏覽器之R07-5
    describe('R07-6 真路徑(需受管瀏覽器)', function () {
        before(async function () {
            this.timeout(PW_INSTALL_BUDGET_MS + 60000)
            let reason = await ensurePwBrowserOrSkip()
            if (reason) {
                this.skip()
            }
        })

        it('R07-6 真路徑: 經next()走w-playwright完整流程(環境、版本、守門、合併)後以headless shell實際啟動, 頁面可用且事件紀錄器已注入', async function () {
            //spec: R-PW-WIRING至少一案不用替身處理選項(以next(o)走真Playwright); 不啟動真Chrome/Edge/完整Chromium(headless shell本即不觸發LogonUser)
            let seen = []
            restore = wpw.setBrowserTypeForTest({
                launch: async (o, next) => {
                    seen.push(o)
                    return next({ ...o, headless: true, channel: undefined })
                },
            })
            let { browser, page } = await launchBrowser({ env: ON })
            try {
                assert.strictEqual(seen.length, 1) //替身確被呼叫
                assert(browser.isConnected())
                await page.goto('data:text/html,<div id="a">ok</div>')
                assert.strictEqual(await page.evaluate(() => document.getElementById('a').textContent), 'ok')
                assert.strictEqual(await page.evaluate(() => Array.isArray(window.__mkEv)), true)
            }
            finally {
                await browser.close()
            }
        })

    })

})
