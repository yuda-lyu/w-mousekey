import assert from 'assert'
import fs from 'fs'
import path from 'path'
import mk from '../src/mousekey.mjs'
import recScp from '../src/recScp.mjs'
import ensureBins from '../src/ensureBins.mjs'


//非Windows時, 滑鼠鍵盤動作與錄製須先於取得AutoHotkey拒絕(README〈適用〉: Windows桌面自動化)
//以改寫process.platform模擬非Windows(只在被測呼叫期間); 執行檔快取指向空資料夾且離線: 平台檢查若不存在或晚於取得執行檔, 會以E_OFFLINE_MISSING失敗, 不會下載也不會執行
describe('unit-notWindows', function() {
    this.timeout(60000)

    let fdt = path.resolve('test/_tmp/unit-notWindows')
    let fdCache = path.join(fdt, 'cache')
    let envKeys = ['W_BIN_CACHE', 'W_BIN_MIRROR', 'W_BIN_OFFLINE']
    let envOri = {}
    let msgNotWin = 'operating system is not windows'

    before(function() {
        fs.rmSync(fdt, { recursive: true, force: true })
        fs.mkdirSync(fdCache, { recursive: true })
        for (let k of envKeys) {
            envOri[k] = process.env[k]
            delete process.env[k]
        }
        process.env.W_BIN_CACHE = fdCache
        process.env.W_BIN_OFFLINE = '1'
    })

    after(function() {
        for (let k of envKeys) {
            if (envOri[k] === undefined) {
                delete process.env[k]
            }
            else {
                process.env[k] = envOri[k]
            }
        }
        fs.rmSync(fdt, { recursive: true, force: true })
    })

    //callAs, 於指定平台值下呼叫, 回傳{ msg, code }; 未拒絕時msg為'resolved'
    let callAs = async (platform, fun) => {
        let desc = Object.getOwnPropertyDescriptor(process, 'platform')
        Object.defineProperty(process, 'platform', { ...desc, value: platform })
        try {
            await fun()
            return { msg: 'resolved', code: '' }
        }
        catch (err) {
            return { msg: typeof err === 'string' ? err : err.message, code: err.code || '' }
        }
        finally {
            Object.defineProperty(process, 'platform', desc)
        }
    }

    let kpFun = {
        mouseClick: () => mk.mouseClick(1, 1),
        mouseDrag: () => mk.mouseDrag(1, 1, 2, 2),
        mouseScroll: () => mk.mouseScroll(1, 1, 'down', 1),
        sendChar: () => mk.sendChar('a'),
        sendString: () => mk.sendString('abc'),
        sendCombo: () => mk.sendCombo('ctrl+v'),
        recScp: () => recScp(path.join(fdt, 'rec.txt')),
    }

    for (let name of Object.keys(kpFun)) {

        it(`${name}: 非Windows時以固定訊息拒絕, 不取得執行檔`, async function() {
            let r = await callAs('linux', kpFun[name])
            assert.strictEqual(r.msg, msgNotWin)
            assert.deepStrictEqual(fs.readdirSync(fdCache), [])
        })

        it(`${name}: Windows時照常進到取得執行檔`, async function() {
            let r = await callAs('win32', kpFun[name])
            assert.strictEqual(r.code, 'E_OFFLINE_MISSING')
        })

    }

    it('無效參數之訊息優先於平台檢查', async function() {
        let r = await callAs('linux', () => mk.mouseClick('x', 1))
        assert.strictEqual(r.msg, 'invalid x: must be a valid number')
    })

    it('ensureBins(預先取得執行檔)不受平台限制', async function() {
        let r = await callAs('linux', () => ensureBins())
        assert.strictEqual(r.code, 'E_OFFLINE_MISSING')
    })

})
