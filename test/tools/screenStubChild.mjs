//測試用子行程: 以替身取代截圖來源後呼叫screen之各函數, 印出各次之結果(JSON); 不截任何桌面、不啟動外部程式
//argv[2]為截圖來源: 'other'者模擬非Windows, 以替身取代套件screenshot-desktop; 'inject'者以init注入替身
//argv[3]為替身之行為: 'fail'者以帶標記字樣之原生錯誤(code為ENOENT)拒絕, 'png'者回傳argv[4]所指之圖; argv[5]為存圖之資料夾(須已存在)
//注入後無法還原且套件之匯入值無法於載入後替換, 故於子行程執行
import cp from 'child_process'
import fs from 'fs'
import path from 'path'
import { registerHooks, syncBuiltinESMExports } from 'module'

let [, , source, mode, fpPng, fd] = process.argv

//先擋下全部之子行程啟動: 替身萬一未生效時, 真正之截圖套件亦無法截桌面(以固定訊息失敗而使該案轉紅)
for (let k of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
    cp[k] = () => {
        throw new Error('screenStubChild: no child process is allowed')
    }
}
syncBuiltinESMExports()

let args = [] //各次呼叫替身所給之引數
let native = Object.assign(new Error('SECRET99 native message'), { code: 'ENOENT', path: 'C:\\SECRET99' })
let stub = async (...a) => {
    args.push(a)
    if (mode === 'fail') {
        throw native
    }
    return fs.readFileSync(fpPng)
}

//匯入screenshot-desktop者改得替身: 於解析階段換成另一模組(該套件不載入; 換掉require.cache內之匯出者對import無效)
globalThis.stubScreenshot = stub
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === 'screenshot-desktop') {
            return { url: 'data:text/javascript,export default globalThis.stubScreenshot', format: 'module', shortCircuit: true }
        }
        return nextResolve(specifier, context)
    },
})

let sc = (await import('../../src/screen.mjs')).default
if (source === 'other') { //於載入之後才改: 圖檔套件於載入時依平台取其執行檔
    Object.defineProperty(process, 'platform', { ...Object.getOwnPropertyDescriptor(process, 'platform'), value: 'linux' })
}
if (source === 'inject') {
    sc.init({ screenshot: stub })
}

let r = {}
for (let [name, run] of Object.entries({
    screenFull: () => sc.screenFull(),
    screen: () => sc.screen(2, 3, 10, 5),
    screenFullSave: () => sc.screenFullSave(path.join(fd, 'full.png')),
    screenSave: () => sc.screenSave(2, 3, 10, 5, path.join(fd, 'part.png')),
})) {
    try {
        let img = await run()
        r[name] = { size: [img.readUInt32BE(16), img.readUInt32BE(20)] } //PNG標頭之寬與高
    }
    catch (err) {
        r[name] = { isError: err instanceof Error, message: err.message, code: err.code, same: err === native }
    }
}
console.log(JSON.stringify({ r, args }))
