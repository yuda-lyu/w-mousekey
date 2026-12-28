import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import getFpOut from '../src/getFpOut.mjs'
import { testDir } from './tools/binEnv.mjs'
import { rmTree } from './tools/rmTree.mjs'

//getFpOut(內部): 寫入路徑之檢測. 各公開函數之接線見unit-fileIo(存圖)與unit-recScpGuard(錄製); 此處驗兩種寫檔方式之差別、回傳值與其他平台
describe('getFpOut: 寫入路徑之檢測', function () {

    let dir = path.join(testDir, '_tmp', 'getFpOut')
    let fpFile = path.join(dir, 'file.txt')
    let errOf = (fn) => {
        try {
            fn()
            return null
        }
        catch (err) {
            return err
        }
    }

    before(function () {
        rmTree(dir)
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(fpFile, 'x')
    })

    after(function () {
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    it('回傳絕對路徑; 既有之檔案、尚不存在之檔案皆可; 不建立任何東西', function () {
        assert.equal(getFpOut(fpFile), fpFile)
        assert.equal(getFpOut(path.join(dir, 'new.txt')), path.join(dir, 'new.txt'))
        assert.equal(getFpOut(path.relative(process.cwd(), fpFile)), fpFile)
        assert.deepEqual(fs.readdirSync(dir), ['file.txt'])
    })

    it('上層不存在: createParent為true者往上找第一個既有項目, 為資料夾即可, 為檔案即拒絕; 預設者上層須已存在', function () {
        let deep = path.join(dir, 'a', 'b', 'c.txt')
        assert.equal(getFpOut(deep, { createParent: true }), deep)
        let cases = [
            [deep, {}, 'ENOENT'],
            [path.join(fpFile, 'c.txt'), {}, 'ENOTDIR'],
            [path.join(fpFile, 'b', 'c.txt'), { createParent: true }, 'ENOTDIR'],
        ]
        for (let [fp, opt, code] of cases) {
            let err = errOf(() => getFpOut(fp, opt))
            assert.deepEqual([err?.message, err?.code], ['invalid fp: must be under a folder', code], code)
        }
    })

    it('不存在之磁碟機: 往上找到根即止, 以上層不存在拒絕', function () {
        if (process.platform !== 'win32') {
            this.skip()
        }
        let drive = 'ZYXWVUTSRQPONMLKJIHGFEDCBA'.split('').find((c) => !fs.existsSync(`${c}:\\`))
        if (!drive) {
            this.skip()
        }
        let err = errOf(() => getFpOut(`${drive}:\\a\\b.txt`, { createParent: true }))
        assert.deepEqual([err?.message, err?.code], ['invalid fp: must be under a folder', 'ENOENT'])
    })

    it('給msg者一律以之為訊息, code照舊; 未給者為各自之訊息', function () {
        for (let [fp, message, code] of [
            ['', 'invalid fp: must be a non-empty string', undefined],
            [dir + path.sep, 'invalid fp: must be a file path', undefined],
            [dir, 'invalid fp: must be a file path', 'EISDIR'],
            [path.join(dir, 'a'.repeat(256)), 'invalid fp: file name too long', undefined],
        ]) {
            let err = errOf(() => getFpOut(fp))
            assert.deepEqual([err?.message, err?.code], [message, code])
            let err2 = errOf(() => getFpOut(fp, { msg: 'stub' }))
            assert.deepEqual([err2?.message, err2?.code], ['stub', code])
        }
    })

    it('其他平台: 只有Windows不接受之字元(<>:"|?*)、結尾之點或空白、保留裝置名不拒絕(該處為有效之檔名), 唯讀之既有檔不拒絕(以改名取代); 根仍拒絕', function () {
        if (process.platform !== 'win32') {
            this.skip() //以改寫process.platform模擬, 對照為Windows
        }
        let fpRo = path.join(dir, 'ro.txt')
        fs.writeFileSync(fpRo, 'x')
        fs.chmodSync(fpRo, 0o444)
        let odd = path.join(dir, 'a<b?.txt')
        let names = ['a.', 'a ', 'con'].map((name) => path.join(dir, name)) //只檢測, 不寫入
        let desc = Object.getOwnPropertyDescriptor(process, 'platform')
        try {
            assert.equal(errOf(() => getFpOut(odd))?.message, 'invalid fp: must be a file path')
            assert.equal(errOf(() => getFpOut(fpRo))?.message, 'invalid fp: must be writable')
            for (let fp of names) {
                assert.match(String(errOf(() => getFpOut(fp))?.message), /^invalid fp: /, path.basename(fp))
            }
            Object.defineProperty(process, 'platform', { ...desc, value: 'linux' })
            assert.deepEqual(names.map((fp) => getFpOut(fp)), names)
            assert.equal(getFpOut(odd), odd)
            assert.equal(getFpOut(fpRo), fpRo)
            assert.equal(errOf(() => getFpOut(`${path.parse(dir).root}.`))?.message, 'invalid fp: must be a file path')
        }
        finally {
            Object.defineProperty(process, 'platform', desc)
            fs.chmodSync(fpRo, 0o666)
        }
    })

})
