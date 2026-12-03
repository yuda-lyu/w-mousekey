//launchGuard.mjs: 驗證用攔截預載(規則R09之手動盤點工具, 不屬npm test). 以NODE_OPTIONS=--import=<本檔之file:///網址>載入, 子行程繼承;
//  用以證明某次測試執行: 0次安裝版/完整瀏覽器啟動(含有頭)、0次實體滑鼠鍵盤輸入、0次外部連線. 攔到即「拒絕並記錄」(不真的啟動、不真的連出), 故用於驗證本身不會開出視窗或對外送出請求.
//用法: 須以環境變數MK_LAUNCH_GUARD_LOG指定紀錄檔(JSON Lines, 附加寫入); 各列之kind:
//  load           本工具已載入該node行程
//  browser        放行之瀏覽器啟動(僅Playwright受管之headless shell; 其網路請求導向本工具之本機記錄代理)
//  block-browser  拒絕: 安裝版或完整之Chromium系瀏覽器(chrome/msedge/chromium/brave/firefox, 無頭亦拒), 或以shell之start開啟網址/程式
//  block-input    拒絕: AutoHotkey之滑鼠鍵盤腳本(z*.ahk)
//  block-net      拒絕: node行程連往非本機回送之位址
//  block-dns      拒絕: node行程查詢非本機之名稱
//  browser-net    headless shell之http(s)請求(經記錄代理, 一律回403不轉送; file:與data:不經代理)
//限制: 只涵蓋載入本工具之node行程(測試把NODE_OPTIONS自子行程環境移除者不涵蓋)與經其啟動之headless shell; 原生子行程(git、截圖exe等)之網路行為不在此攔截.
import fs from 'fs'
import cp from 'child_process'
import net from 'net'
import dns from 'dns'
import http from 'http'
import path from 'path'
import { syncBuiltinESMExports } from 'module'

let fpLog = process.env.MK_LAUNCH_GUARD_LOG
if (!fpLog) {
    throw new Error('launchGuard: 須以環境變數MK_LAUNCH_GUARD_LOG指定紀錄檔')
}

function log(kind, detail) {
    fs.appendFileSync(fpLog, JSON.stringify({ kind, pid: process.pid, ...detail }) + '\n')
}

function deny(msg) {
    let err = new Error(`launchGuard: 拒絕${msg}`)
    err.code = 'E_LAUNCH_GUARD'
    return err
}


//本機記錄代理: headless shell之請求一律導向此處, 記錄後回403(不轉送, 故不對外送出)
let proxy = http.createServer((req, res) => {
    log('browser-net', { url: req.url })
    res.writeHead(403)
    res.end()
})
proxy.on('connect', (req, socket) => {
    log('browser-net', { url: req.url })
    socket.on('error', () => {})
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
})
await new Promise((resolve, reject) => {
    proxy.once('error', reject)
    proxy.listen(0, '127.0.0.1', resolve)
})
let proxyPort = proxy.address().port
proxy.unref()


//分類啟動: 回傳{ block: <kind> }或{ browser: true }或null
let RE_HEADLESS_SHELL = /^(chrome-headless-shell|headless_shell)(\.exe)?$/i
let RE_FULL_BROWSER = /^(chrome|msedge|chromium|brave|firefox)(\.exe)?$/i
let RE_SHELL_START = /(^|[&|]\s*|\s\/c\s+"?)start\s+[^/]/i
let RE_SHELL_BROWSER = /\b(chrome|msedge|brave|firefox)(\.exe)?\b/i
let RE_AHK_INPUT = /^z(click|drag|send|sendcombo|wheel|record)\.ahk$/i

function classify(program, args, isShell) {
    let base = path.basename(String(program).replace(/\\/g, '/'))
    if (!isShell && RE_HEADLESS_SHELL.test(base)) {
        return { browser: true }
    }
    if (!isShell && RE_FULL_BROWSER.test(base)) {
        return { block: 'block-browser' }
    }
    if (/^autohotkey[^/]*\.exe$/i.test(base) && args.some((a) => RE_AHK_INPUT.test(path.basename(String(a).replace(/\\/g, '/'))))) {
        return { block: 'block-input' }
    }
    let line = [program, ...args].join(' ')
    if ((isShell || /^cmd(\.exe)?$/i.test(base)) && (RE_SHELL_START.test(line) || RE_SHELL_BROWSER.test(line))) {
        return { block: 'block-browser' }
    }
    return null
}

//檢查一次啟動; 放行時回傳(可能改寫過之)args, 拒絕時拋錯
function inspect(fn, program, args, isShell) {
    let r = classify(program, args, isShell)
    if (r === null) {
        return args
    }
    if (r.block) {
        log(r.block, { fn, program: String(program), args: args.map(String) })
        throw deny(`啟動(${r.block}): ${program}`)
    }
    let added = [`--proxy-server=http://127.0.0.1:${proxyPort}`, '--proxy-bypass-list=<-loopback>']
    log('browser', { fn, program: String(program), args: args.map(String) })
    return [...args, ...added]
}

//spawn/spawnSync/execFile/execFileSync: (file, args?, options?, callback?)
function wrapFile(name) {
    let orig = cp[name]
    cp[name] = function (file, ...rest) {
        let hasArgs = Array.isArray(rest[0])
        let args = hasArgs ? rest[0] : []
        let opts = hasArgs ? rest[1] : rest[0]
        let isShell = Boolean(opts && typeof opts === 'object' && opts.shell)
        let args2 = inspect(name, file, args, isShell)
        if (args2 !== args) {
            return orig.call(this, file, args2, ...rest.slice(hasArgs ? 1 : 0))
        }
        return orig.call(this, file, ...rest)
    }
}
for (let name of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
    wrapFile(name)
}

//exec/execSync: (command, options?, callback?)
for (let name of ['exec', 'execSync']) {
    let orig = cp[name]
    cp[name] = function (command, ...rest) {
        inspect(name, command, [], true)
        return orig.call(this, command, ...rest)
    }
}


//名稱或位址是否為本機回送
function isLocal(host) {
    let h = String(host || 'localhost').toLowerCase().replace(/^\[|\]$/g, '')
    return h === 'localhost' || h === '::1' || h === '::' || h === '0.0.0.0' || /^127\./.test(h) || /^::ffff:127\./.test(h)
}

let origConnect = net.Socket.prototype.connect
net.Socket.prototype.connect = function (...args) {
    let a0 = args[0]
    let o = Array.isArray(a0) ? a0[0] : (a0 && typeof a0 === 'object' ? a0 : null)
    if (o === null) {
        o = typeof a0 === 'string' && Number.isNaN(Number(a0)) ? { path: a0 } : { port: a0, host: typeof args[1] === 'string' ? args[1] : undefined }
    }
    if (!o.path && !isLocal(o.host)) {
        log('block-net', { host: String(o.host), port: String(o.port) })
        let err = deny(`連線: ${o.host}:${o.port}`)
        process.nextTick(() => this.destroy(err))
        return this
    }
    return origConnect.apply(this, args)
}

let origLookup = dns.lookup
dns.lookup = function (hostname, ...rest) {
    if (!isLocal(hostname)) {
        log('block-dns', { host: String(hostname) })
        let cb = rest[rest.length - 1]
        process.nextTick(() => cb(deny(`名稱查詢: ${hostname}`)))
        return {}
    }
    return origLookup.call(this, hostname, ...rest)
}
let origLookupP = dns.promises.lookup
dns.promises.lookup = function (hostname, ...rest) {
    if (!isLocal(hostname)) {
        log('block-dns', { host: String(hostname) })
        return Promise.reject(deny(`名稱查詢: ${hostname}`))
    }
    return origLookupP.call(this, hostname, ...rest)
}

syncBuiltinESMExports() //使以具名匯入取得之函數亦為包裝後者
log('load', { argv1: path.basename(process.argv[1] || '') })
