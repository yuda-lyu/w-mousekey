import assert from 'assert'
import path from 'path'
import fs from 'fs'
import cp from 'child_process'
import { EventEmitter } from 'events'
import { syncBuiltinESMExports } from 'module'
import recScp from '../src/recScp.mjs'
import { testDir } from './tools/helper.mjs'
import { setBinEnv } from './tools/binEnv.mjs'
import { openDirLinks } from './tools/dirLink.mjs'
import { rmTree } from './tools/rmTree.mjs'

//recScp之入口檢測與錄製行程之失敗處理(dspec〈輸入參數之檢測機制〉§11決定寫入目標之輸入、V17檢測先於副作用、V19/K9訊息固定不含給定值; 子行程錯誤處理: 'error'與'exit'):
//錄製行程(AutoHotkey)一律以替身取代: 攔下child_process.spawn並回傳假之子行程(EventEmitter), 不啟動AutoHotkey、不動滑鼠鍵盤;
//執行檔取得之環境變數(W_BIN_*)指向本機鏡像(不連網); 不呼叫process.emit('SIGINT')(mocha自身亦監聽之)
//錄完寫檔(Ctrl+C之處理, 以process.exit結束行程)之成功與失敗見unit-optValues之「recScp寫檔結果」(子行程)
describe('recScp之入口檢測與錄製行程之失敗', function () {
    this.timeout(60000)

    let dir = path.join(testDir, '_tmp', 'recScpGuard')
    let restoreBin = null
    let origSpawn = cp.spawn
    let spawned = [] //每次spawn之紀錄 { exe, args, child }
    let onSpawn = null //本案對假子行程之動作(於spawn當下呼叫)
    let spawnThrow = null //本案令spawn同步拋出之錯誤
    let sigintBefore = []

    const realSetTimeout = globalThis.setTimeout
    const realClearTimeout = globalThis.clearTimeout

    let makeChild = () => {
        let c = new EventEmitter()
        c.stdout = new EventEmitter()
        c.stderr = new EventEmitter()
        c.kills = 0
        c.kill = () => {
            c.kills++
        }
        return c
    }

    //settle, 以真實計時器之上限判定落定狀態: 修前版(無入口檢測、無'error'與'exit'處理)會無聲掛住, 以'pending'呈現而非使整案逾時
    let settle = (p, ms = 3000) => new Promise((resolve) => {
        let t = realSetTimeout(() => resolve({ state: 'pending' }), ms)
        p.then((value) => {
            realClearTimeout(t)
            resolve({ state: 'resolved', value })
        }, (error) => {
            realClearTimeout(t)
            resolve({ state: 'rejected', error })
        })
    })

    //emitLater, 於下一輪事件迴圈對假子行程發出事件: 無'error'監聽時EventEmitter同步拋出(真實子行程則為未捕捉例外使行程崩潰), 此處攔下並記錄, 使缺監聽現形為本案之斷言失敗而非整個測試行程崩潰
    let emitThrown = []
    let emitLater = (child, ...args) => {
        setImmediate(() => {
            try {
                child.emit(...args)
            }
            catch (err) {
                emitThrown.push(err)
            }
        })
    }

    //waitSpawn, 等第n次spawn發生(以事件迴圈輪詢, 上限為防懸置之看門狗); 給了p(被測之recScp回傳之Promise)時, 即刻接住其rejection並於它在spawn前或錄製中即落定時失敗:
    //否則被測物誤拒或拋錯(如變異)時, 該rejection無處理者而成為未處理之rejection, opencv.js之處理器會將其改拋而使整個mocha行程中止(無具名失敗之案), 現形不為本案之斷言失敗
    let waitSpawn = async (n, p) => {
        let settled = null
        if (p) {
            p.then(() => {
                settled = 'resolved'
            }, (err) => {
                settled = `rejected(${String(err && err.message)})`
            })
        }
        let t0 = Date.now()
        while (spawned.length < n) {
            if (settled) {
                throw new Error(`recScp於第${n}次spawn前即已${settled}`)
            }
            if (Date.now() - t0 > 15000) {
                throw new Error(`等待第${n}次spawn逾時(看門狗15000ms), 已spawn ${spawned.length}次`)
            }
            await new Promise((resolve) => setImmediate(resolve))
        }
    }

    before(function () {
        restoreBin = setBinEnv('recScpGuardBin') //執行檔取自repo bin/之本機鏡像, 不連網
        rmTree(dir)
        fs.mkdirSync(dir, { recursive: true })
        cp.spawn = (exe, args) => {
            if (spawnThrow) {
                throw spawnThrow
            }
            let child = makeChild()
            spawned.push({ exe: path.basename(String(exe)), args: (args || []).map((a) => (String(a) === '/force' ? '/force' : path.basename(String(a)))), child })
            if (onSpawn) {
                onSpawn(child)
            }
            return child
        }
        syncBuiltinESMExports() //recScp以具名匯入取spawn
    })

    after(function () {
        cp.spawn = origSpawn
        syncBuiltinESMExports()
        if (restoreBin) restoreBin()
        rmTree(dir)
        try {
            fs.rmdirSync(path.join(testDir, '_tmp'))
        }
        catch { /* 尚有其他測試之暫存時非空, 略過 */ }
    })

    beforeEach(function () {
        spawned = []
        onSpawn = null
        spawnThrow = null
        emitThrown = []
        sigintBefore = process.listeners('SIGINT')
    })

    afterEach(function () {
        //修前版或變異可能留下之SIGINT監聽與假子行程: 移除本案新增者(不動mocha自身之監聽)
        for (let fn of process.listeners('SIGINT')) {
            if (!sigintBefore.includes(fn)) {
                process.removeListener('SIGINT', fn)
            }
        }
        for (let s of spawned) {
            s.child.removeAllListeners()
            s.child.on('error', () => {})
        }
    })

    let NONEMPTY = 'invalid fp: must be a non-empty string'
    let NUL = 'invalid fp: must not contain a NUL character'
    let FILE = 'invalid fp: must be a file path'

    describe('入口檢測(fp)', function () {

        it('fp須為可寫入之檔案路徑: 非字串、空字串、含NUL、根、結尾為分隔字元、\'.\'與\'..\'、既有之資料夾一律拒絕(固定訊息), 先於取得執行檔、啟動錄製與錄製', async function () {
            let fdExist = path.join(dir, 'a-folder')
            fs.mkdirSync(fdExist, { recursive: true })
            let tree0 = fs.readdirSync(dir).sort()
            let bad = [
                ['undefined', undefined, NONEMPTY],
                ['null', null, NONEMPTY],
                ['empty string', '', NONEMPTY],
                ['number', 5, NONEMPTY],
                ['true', true, NONEMPTY],
                ['plain object', {}, NONEMPTY],
                ['array', [path.join(dir, 'rec.json')], NONEMPTY],
                ['NUL', path.join(dir, 'a\0b.json'), NUL],
                ['existing folder', fdExist, FILE],
                ['existing folder with trailing separator', fdExist + path.sep, FILE],
                ['trailing separator', path.join(dir, 'x') + path.sep, FILE],
                ['trailing slash', `${dir.replace(/\\/g, '/')}/x/`, FILE],
                ['dot', '.', FILE],
                ['dot dot', '..', FILE],
                ['root slash', '/', FILE],
                ['root backslash', '\\', FILE],
                ['drive root', 'C:\\', FILE],
                ['drive only', 'C:', FILE],
            ]
            for (let [label, v, message] of bad) {
                //spec dspec §11、V17、V19: fp決定寫入目標, 無效即拒絕; 否則錄完才失敗而錄製內容全失
                let r = await settle(recScp(v))
                assert.strictEqual(r.state, 'rejected', `fp=${label}: 須於入口拒絕(修前會取得執行檔並啟動錄製後無聲掛住)`)
                assert.strictEqual(r.error.message, message, `fp=${label}`)
            }
            assert.strictEqual(spawned.length, 0, '拒絕須先於啟動錄製')
            assert.strictEqual(fs.existsSync(process.env.W_BIN_CACHE), false, '拒絕須先於取得執行檔')
            assert.deepStrictEqual(fs.readdirSync(dir).sort(), tree0, '不得建立任何檔案或資料夾')
            assert.deepStrictEqual(process.listeners('SIGINT'), sigintBefore, '拒絕時不得留下SIGINT監聽')
        })

        it('fp之各段名稱與上層: Windows不接受之名稱(含中間之資料夾)、檔名過長、上層為檔案、唯讀之既有檔一律拒絕(固定訊息), 先於取得執行檔與啟動錄製', async function () {
            let WIN = 'invalid fp: must not contain a name that is reserved on Windows or ends with a dot or space'
            let PARENT = 'invalid fp: must not contain a parent folder name with control characters or <>:"|?*' //wsemi chkPath之winName
            let UNDER = 'invalid fp: must be under a folder'
            let fpFile = path.join(dir, 'a-file')
            let fpRo = path.join(dir, 'readonly.json')
            fs.writeFileSync(fpFile, 'x')
            fs.writeFileSync(fpRo, '{}')
            fs.chmodSync(fpRo, 0o444)
            let bad = [
                ['folder reserved name', path.join(dir, 'nul', 'rec.json'), WIN],
                ['folder trailing dot', `${dir}/sub./rec.json`, WIN],
                ['folder trailing space', `${dir}/sub /rec.json`, WIN],
                ['reserved name', path.join(dir, 'con'), WIN],
                ['trailing dot', path.join(dir, 'rec.json.'), WIN],
                ['angle bracket', path.join(dir, 'a<b.json'), FILE],
                ['question in folder', path.join(dir, 'a?b', 'rec.json'), PARENT],
                ['colon', path.join(dir, 'a:b.json'), FILE],
                ['name of 256', path.join(dir, `${'a'.repeat(251)}.json`), 'invalid fp: file name too long'],
                ['folder name of 256', path.join(dir, 'a'.repeat(256), 'rec.json'), 'invalid fp: file name too long'],
                ['under a file', path.join(fpFile, 'rec.json'), UNDER],
                ['deep under a file', path.join(fpFile, 'b', 'c', 'rec.json'), UNDER],
                ['readonly file', fpRo, 'invalid fp: must be writable'],
            ]
            let tree0 = fs.readdirSync(dir).sort()
            try {
                for (let [label, v, message] of bad) {
                    //spec: 錄完才於寫檔失敗則錄製內容全失
                    let r = await settle(recScp(v), 1000)
                    assert.strictEqual(r.state, 'rejected', `fp=${label}`)
                    assert.strictEqual(r.error.message, message, `fp=${label}`)
                }
            }
            finally {
                fs.chmodSync(fpRo, 0o666)
            }
            assert.strictEqual(spawned.length, 0, '拒絕須先於啟動錄製')
            assert.strictEqual(fs.existsSync(process.env.W_BIN_CACHE), false, '拒絕須先於取得執行檔')
            assert.deepStrictEqual(fs.readdirSync(dir).sort(), tree0, '不得建立任何檔案或資料夾')
        })

        it('fp為指向資料夾之目錄連結: 跟進連結後為資料夾, 拒絕(固定訊息), 先於取得執行檔與啟動錄製(fsIsFolder之followLink)', async function () {
            let links = openDirLinks(dir)
            if (!links.ok) {
                console.log(`    [dir-link] 略過: ${links.reason}`)
                links.close()
                this.skip()
            }
            try {
                let fdTar = path.join(links.dir, 'rec-link-target-folder')
                fs.mkdirSync(fdTar, { recursive: true })
                let fpLink = links.link(fdTar, 'rec-link-to-folder')
                //前提: 連結本身不是資料夾(lstat為連結), 指向之目標才是資料夾
                assert.strictEqual(fs.lstatSync(fpLink).isSymbolicLink(), true, '夾具須為目錄連結')
                assert.strictEqual(fs.statSync(fpLink).isDirectory(), true)
                let r = await settle(recScp(fpLink))
                assert.strictEqual(r.state, 'rejected', '指向資料夾之連結不是檔案路徑, 須於入口拒絕(不跟進連結者會當成可寫入之檔而啟動錄製)')
                assert.strictEqual(r.error.message, FILE)
                assert.strictEqual(spawned.length, 0, '拒絕須先於啟動錄製')
                assert.strictEqual(fs.existsSync(process.env.W_BIN_CACHE), false, '拒絕須先於取得執行檔')
            }
            finally {
                links.close()
            }
        })

        it('fp為指不到目標之連結: 拒絕之訊息與代碼同存圖函數, 先於取得執行檔與啟動錄製', async function () {
            let links = openDirLinks(dir)
            if (!links.ok) {
                console.log(`    [dir-link] 略過: ${links.reason}`)
                links.close()
                this.skip()
            }
            try {
                let fdGone = path.join(links.dir, 'rec-link-gone')
                fs.mkdirSync(fdGone)
                let fpLink = links.link(fdGone, 'rec-link-dangling')
                fs.rmdirSync(fdGone)
                assert.deepStrictEqual([fs.lstatSync(fpLink).isSymbolicLink(), fs.existsSync(fpLink)], [true, false], '夾具前提')
                let r = await settle(recScp(fpLink))
                assert.deepStrictEqual([r.state, r.error?.message, r.error?.code], ['rejected', FILE, 'EISDIR'])
                assert.strictEqual(spawned.length, 0, '拒絕須先於啟動錄製')
                assert.strictEqual(fs.existsSync(process.env.W_BIN_CACHE), false, '拒絕須先於取得執行檔')
            }
            finally {
                links.close()
            }
        })

        it('訊息不含給定值(K9)', async function () {
            let secret = 'SECRET99'
            for (let v of [`${secret}\0`, path.join(dir, secret) + path.sep, `${secret}:`]) {
                let r = await settle(recScp(v))
                assert.strictEqual(r.state, 'rejected')
                assert.ok(!r.error.message.includes(secret), '訊息不得含給定值')
            }
        })

        it('有效之檔案路徑照舊啟動錄製(正向對照): 尚不存在之檔、既有之檔(覆寫)、上層尚不存在(寫檔時建立)、長度恰255之檔名、保留裝置名加副檔名(可寫入)皆可', async function () {
            let fpOld = path.join(dir, 'old.json')
            fs.writeFileSync(fpOld, '{}')
            for (let fp of [path.join(dir, 'new.json'), fpOld, path.join(dir, 'none', 'deep', 'rec.json'), path.join(dir, `${'a'.repeat(250)}.json`), path.join(dir, 'nul.json')]) {
                spawned = []
                let nSigint = process.listeners('SIGINT').length //本輪開始時之Ctrl+C監聽數(不依賴前一輪已回收)
                let pending = recScp(fp)
                await waitSpawn(1, pending)
                //spec: 以/force執行錄製腳本; 檔名取自鏡像之bin/(替身不啟動之)
                assert.deepStrictEqual([spawned[0].exe, spawned[0].args], ['AutoHotkey64.exe', ['/force', 'zrecord.ahk']])
                //錄製中: 未落定, 已掛Ctrl+C之監聽
                assert.strictEqual((await settle(pending, 50)).state, 'pending')
                assert.strictEqual(process.listeners('SIGINT').length, nSigint + 1)
                //結束本案: 錄製行程提前結束(其結果為下一組案之主題, 此處不斷言), 使被測物回收SIGINT監聽
                spawned[0].child.emit('exit', 0, null)
                await settle(pending, 200)
            }
        })
    })

    describe('錄製行程無法啟動(\'error\'事件)', function () {

        it('以固定詞彙reject並附錯誤碼, 不含原生錯誤之文字與路徑; 終止錄製行程、移除SIGINT監聽、不寫檔', async function () {
            let fp = path.join(dir, 'err.json')
            onSpawn = (child) => {
                emitLater(child, 'error', Object.assign(new Error('spawn C:\\SECRET99\\AutoHotkey64.exe ENOENT'), { code: 'ENOENT', path: 'C:\\SECRET99\\AutoHotkey64.exe' }))
            }
            let r = await settle(recScp(fp))
            //spec 子行程錯誤處理: 無'error'監聽則事件無人處理(真實子行程為未捕捉例外而使行程崩潰)
            assert.deepStrictEqual(emitThrown.map((e) => e.code), [], '錄製行程之\'error\'事件須有監聽(無監聽時EventEmitter拋出)')
            assert.strictEqual(r.state, 'rejected', '須reject')
            assert.strictEqual(r.error.message, 'recScp: failed to start the recording process (ENOENT)')
            assert.ok(!r.error.message.includes('SECRET99'), '訊息不得含原生錯誤之文字與路徑')
            assert.ok(spawned[0].child.kills >= 1, '須終止錄製行程')
            assert.deepStrictEqual(process.listeners('SIGINT'), sigintBefore, '須移除SIGINT監聽')
            assert.strictEqual(fs.existsSync(fp), false, '不得寫檔')
        })

        it('錯誤碼只收大寫英數與底線之固定詞彙, 其餘不採用(訊息不含括號)', async function () {
            for (let code of [undefined, null, 5, '', 'enoent', 'C:\\SECRET99', 'ENOENT: no such file', 'E'.repeat(40), '1ENOENT']) {
                spawned = []
                onSpawn = (child) => {
                    emitLater(child, 'error', Object.assign(new Error('SECRET99'), { code }))
                }
                let r = await settle(recScp(path.join(dir, 'err2.json')))
                assert.deepStrictEqual(emitThrown.map((e) => e.code), [], `code=${String(code)}: 'error'事件須有監聽`)
                assert.strictEqual(r.state, 'rejected', `code=${String(code)}`)
                assert.strictEqual(r.error.message, 'recScp: failed to start the recording process', `code=${String(code)}`)
            }
        })

        it('spawn本身同步拋錯: 同樣以固定詞彙reject(不含拋出之訊息), 不留SIGINT監聽', async function () {
            spawnThrow = Object.assign(new Error('SECRET99 invalid argument'), { code: 'EINVAL' })
            let r = await settle(recScp(path.join(dir, 'throw.json')))
            assert.strictEqual(r.state, 'rejected')
            assert.strictEqual(r.error.message, 'recScp: failed to start the recording process (EINVAL)')
            assert.deepStrictEqual(process.listeners('SIGINT'), sigintBefore)
        })
    })

    describe('錄製行程於Ctrl+C之前即結束(\'exit\'事件)', function () {

        it('以固定詞彙reject並附離開碼; 已錄得之步驟不寫檔, 移除SIGINT監聽; 其後再發生之\'error\'與\'exit\'不使行程崩潰', async function () {
            let fp = path.join(dir, 'exit.json')
            onSpawn = (child) => {
                setImmediate(() => {
                    child.stdout.emit('data', Buffer.from('Click 10 20\\Click 30 40\\'))
                    child.emit('exit', 1, null)
                })
            }
            let r = await settle(recScp(fp))
            //spec 子行程錯誤處理: 無'exit'處理則錄製行程已死而本行程無聲掛住
            assert.strictEqual(r.state, 'rejected', '須reject(修前無聲掛住)')
            assert.strictEqual(r.error.message, 'recScp: the recording process exited before the recording was stopped (code 1)')
            assert.strictEqual(fs.existsSync(fp), false, '提前結束不寫部分步驟')
            assert.deepStrictEqual(process.listeners('SIGINT'), sigintBefore, '須移除SIGINT監聽')
            //其後重複之事件: 已落定, 不得再拋(無處理之error事件會同步拋出)
            assert.doesNotThrow(() => spawned[0].child.emit('error', Object.assign(new Error('late'), { code: 'EPIPE' })))
            assert.doesNotThrow(() => spawned[0].child.emit('exit', 2, null))
        })

        it('離開碼與訊號名稱: 安全整數附(code N), 其次合於固定詞彙之訊號附(signal NAME), 其餘不附', async function () {
            let cases = [
                [[0, null], ' (code 0)'],
                [[3221225786, null], ' (code 3221225786)'],
                [[-1, null], ' (code -1)'],
                [[null, 'SIGTERM'], ' (signal SIGTERM)'],
                [[null, 'SIGKILL'], ' (signal SIGKILL)'],
                [[null, null], ''],
                [[undefined, undefined], ''],
                [[1.5, null], ''],
                [[Number.NaN, null], ''],
                [[2 ** 53, null], ''],
                [['1', null], ''],
                [[null, 'sigterm'], ''],
                [[null, 'C:\\SECRET99'], ''],
                [[null, 'SIG TERM'], ''],
            ]
            for (let [[code, signal], tail] of cases) {
                spawned = []
                onSpawn = (child) => {
                    setImmediate(() => child.emit('exit', code, signal))
                }
                let r = await settle(recScp(path.join(dir, 'exit2.json')))
                assert.strictEqual(r.state, 'rejected', `${String(code)}/${String(signal)}`)
                assert.strictEqual(r.error.message, `recScp: the recording process exited before the recording was stopped${tail}`, `${String(code)}/${String(signal)}`)
            }
        })

        it('已終結(Ctrl+C之處理開始或已判定失敗)後之\'exit\': 先到之失敗為準, 不重複reject', async function () {
            //'error'先到(reject為啟動失敗), 其後之'exit'不改變結果
            onSpawn = (child) => {
                emitLater(child, 'error', Object.assign(new Error('x'), { code: 'EACCES' }))
                emitLater(child, 'exit', 1, null)
            }
            let r = await settle(recScp(path.join(dir, 'first.json')))
            assert.deepStrictEqual(emitThrown.map((e) => e.code), [], '\'error\'事件須有監聽')
            assert.strictEqual(r.state, 'rejected')
            assert.strictEqual(r.error.message, 'recScp: failed to start the recording process (EACCES)')
            assert.strictEqual(spawned[0].child.kills, 1, '只終止一次')
        })
    })
})
