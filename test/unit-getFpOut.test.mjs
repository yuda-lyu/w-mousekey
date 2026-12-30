import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import getFpOut from '../src/getFpOut.mjs'
import { testDir } from './tools/binEnv.mjs'
import { openDirLinks } from './tools/dirLink.mjs'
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

    it('讀不到狀態(如無權限)之路徑: 不當成不存在, 以該次之錯誤碼拒絕; 給msg者以之為訊息', function () {

        //對應: rulebook_exec〈寫檔目標之檢測〉
        let lstatSync = fs.lstatSync
        let fd = path.join(dir, 'denied')
        let fp = path.join(fd, 'c.txt')
        let deny = (target, code) => {
            fs.lstatSync = (p, ...args) => {
                if (path.resolve(String(p)) === target) {
                    throw Object.assign(new Error(`${code}: operation not permitted, lstat '${p}'`), { code })
                }
                return lstatSync(p, ...args)
            }
        }
        try {
            for (let [target, opt, code] of [
                [fp, {}, 'EPERM'],
                [fp, { createParent: true }, 'EACCES'],
                [fd, { createParent: true }, 'EPERM'],
                [fd, {}, 'EACCES'],
            ]) {
                deny(target, code)
                let err = errOf(() => getFpOut(fp, opt))
                assert.deepEqual([err?.message, err?.code], ['invalid fp: must be accessible', code], `${path.basename(target)} ${JSON.stringify(opt)}`)
                let err2 = errOf(() => getFpOut(fp, { ...opt, msg: 'stub' }))
                assert.deepEqual([err2?.message, err2?.code], ['stub', code])
            }
        }
        finally {
            fs.lstatSync = lstatSync
        }
        assert.equal(getFpOut(fp, { createParent: true }), fp, '還原後之對照')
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
        let err = errOf(() => getFpOut(dir, { createParent: true }))
        assert.deepEqual([err?.message, err?.code], ['invalid fp: must be a file path', 'EISDIR'], '既有之資料夾, createParent')
    })

    it('指不到目標之連結: 兩種寫檔方式皆以同一訊息與代碼拒絕; 唯讀之既有檔仍為不可寫', function () {
        let links = openDirLinks(dir)
        if (!links.ok) {
            console.log(`    [dir-link] 略過: ${links.reason}`)
            links.close()
            this.skip()
        }
        let fpRo = path.join(dir, 'ro-link.txt')
        try {
            let fdGone = path.join(links.dir, 'gone')
            fs.mkdirSync(fdGone)
            let fp = links.link(fdGone, 'dangling')
            for (let createParent of [true, false]) { //指向既有資料夾之連結同資料夾
                let err = errOf(() => getFpOut(fp, { createParent }))
                assert.deepEqual([err?.message, err?.code], ['invalid fp: must be a file path', 'EISDIR'], `to folder, createParent=${createParent}`)
            }
            fs.rmdirSync(fdGone)
            assert.deepEqual([fs.lstatSync(fp).isSymbolicLink(), fs.existsSync(fp)], [true, false], '夾具前提')
            for (let createParent of [true, false]) {
                let err = errOf(() => getFpOut(fp, { createParent }))
                assert.deepEqual([err?.message, err?.code], ['invalid fp: must be a file path', 'EISDIR'], `createParent=${createParent}`)
            }
            if (process.platform === 'win32') {
                fs.writeFileSync(fpRo, 'x')
                fs.chmodSync(fpRo, 0o444)
                let err = errOf(() => getFpOut(fpRo, { createParent: true }))
                assert.deepEqual([err?.message, err?.code], ['invalid fp: must be writable', 'EPERM'])
            }
        }
        finally {
            if (fs.existsSync(fpRo)) {
                fs.chmodSync(fpRo, 0o666)
                fs.unlinkSync(fpRo)
            }
            links.close()
        }
    })

    it('指向既有檔案之連結: createParent為true者(經連結寫入)可用, 預設者(以改名就位)拒絕', function () {
        let fp = path.join(dir, 'link-to-file')
        try {
            fs.symlinkSync(fpFile, fp, 'file')
        }
        catch (err) {
            console.log(`    [file-link] 略過: 不能建立檔案之符號連結(${err.code})`)
            this.skip()
        }
        try {
            assert.equal(getFpOut(fp, { createParent: true }), fp)
            let err = errOf(() => getFpOut(fp))
            assert.deepEqual([err?.message, err?.code], ['invalid fp: must be a file path', 'EISDIR'])
        }
        finally {
            fs.unlinkSync(fp)
        }
    })

    it('指向既有檔案之連結(以替身之lstat代表, 不需建立連結之權限): createParent為true者可用, 預設者拒絕', function () {
        let lstat0 = fs.lstatSync
        fs.lstatSync = (p, ...args) => {
            let st = lstat0(p, ...args)
            if (p === fpFile) { //目標存在: 其餘之fs函數照常作用於該檔
                st.isSymbolicLink = () => true
                st.isFile = () => false
            }
            return st
        }
        try {
            assert.equal(getFpOut(fpFile, { createParent: true }), fpFile)
            let err = errOf(() => getFpOut(fpFile))
            assert.deepEqual([err?.message, err?.code], ['invalid fp: must be a file path', 'EISDIR'])
        }
        finally {
            fs.lstatSync = lstat0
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
