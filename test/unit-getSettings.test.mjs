import assert from 'assert/strict'
import path from 'path'
import fs from 'fs'
import getSettings from '../src/getSettings.mjs'
import { testDir } from './tools/binEnv.mjs'
import { rmTree } from './tools/rmTree.mjs'

//getSettings: 讀取工作目錄下之setting.json(JSON5); 只有檔案不存在才視為沒有設定, 讀不到、解析失敗、不是一般物件者拋固定訊息(不含路徑與內容; dspec K9、V19、V20)
describe('getSettings', function () {

    let dir = path.join(testDir, '_tmp', 'getSettings-SECRET99')
    let fp = path.join(dir, 'setting.json')
    let cwd = process.cwd()

    before(function () {
        rmTree(dir)
        fs.mkdirSync(dir, { recursive: true })
        process.chdir(dir)
    })

    after(function () {
        process.chdir(cwd)
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        rmTree(fp)
    })

    it('檔案不存在: 回傳空物件', function () {
        assert.deepEqual(getSettings(), {})
    })

    it('合法之JSON5物件(含註解、尾逗號、BOM): 回傳其內容', function () {
        fs.writeFileSync(fp, `// 註解\n{ a: 1, 'b': ['x', ], c: { d: '中文' }, }\n`)
        assert.deepEqual(getSettings(), { a: 1, b: ['x'], c: { d: '中文' } })
        fs.writeFileSync(fp, '\uFEFF{"a":2}')
        assert.deepEqual(getSettings(), { a: 2 })
        fs.writeFileSync(fp, '{}')
        assert.deepEqual(getSettings(), {})
    })

    it('不是合法之JSON5: 拋固定訊息, 只附行列, 不含路徑與內容', function () {
        for (let [text, message] of [
            ['', 'getSettings: failed to parse the setting file (line 1, column 1)'],
            ['{ a: 1,\n  b: SECRET99 }', 'getSettings: failed to parse the setting file (line 2, column 6)'],
        ]) {
            fs.writeFileSync(fp, text)
            assert.throws(() => getSettings(), { name: 'Error', message }, JSON.stringify(text))
        }
    })

    it('內容不是一般物件: 拋固定訊息', function () {
        for (let text of ['[1, 2]', '"SECRET99"', '123', 'null', 'true']) {
            fs.writeFileSync(fp, text)
            assert.throws(() => getSettings(), { name: 'Error', message: 'getSettings: invalid setting: must be an object' }, text)
        }
    })

    it('存在而讀不到(為資料夾、被占用、無權限): 拋固定訊息並附系統錯誤碼, 不當成沒有設定', function () {
        fs.mkdirSync(fp)
        assert.throws(() => getSettings(), { message: 'getSettings: failed to read the setting file', code: 'EISDIR' })
        fs.rmdirSync(fp)
        fs.writeFileSync(fp, '{ a: 1 }')
        let orig = fs.readFileSync
        for (let code of ['EBUSY', 'EACCES']) {
            fs.readFileSync = (p, ...a) => {
                if (String(p).endsWith('setting.json')) {
                    throw Object.assign(new Error(`${code}: SECRET99`), { code })
                }
                return orig.call(fs, p, ...a)
            }
            try {
                assert.throws(() => getSettings(), { message: 'getSettings: failed to read the setting file', code }, code)
            }
            finally {
                fs.readFileSync = orig
            }
        }
        assert.deepEqual(getSettings(), { a: 1 }, '替身已還原')
    })

})
