//dirLink: 測試用目錄連結(Windows為junction, 其他平台為符號連結)之建立位置.
//部分位置不能建目錄連結(實例: Windows沙箱之掛載資料夾內, symlinkSync拋EPERM), 故先於首選之夾實際建一個探測連結;
//不能建時改用系統暫存夾下以mkdtemp建之夾(用畢清除); 兩處皆不能建則ok為false並以reason載明各處之錯誤碼, 呼叫端須略過並寫明原因, 不得當成通過.
//清除時先逐一拆除連結並回驗已拆除, 才可遞迴刪除其所在之夾
import fs from 'fs'
import os from 'os'
import path from 'path'
import { rmTree } from './rmTree.mjs'

let lookAt = (fp) => fs.lstatSync(fp, { throwIfNoEntry: false })

//removeLink, 只移除連結本身(不跟進其目標, 不遞迴); 未存在者略過; 建立失敗而殘留之空夾以rmdir移除; 移除後仍在即拋錯
let removeLink = (fp) => {
    let st = lookAt(fp)
    if (!st) return
    if (st.isSymbolicLink()) {
        fs.unlinkSync(fp)
    }
    else {
        fs.rmdirSync(fp)
    }
    if (lookAt(fp)) {
        throw new Error(`dirLink: failed to remove the link ${path.basename(fp)}`)
    }
}

//probe, 於夾fd內實際建一個目錄連結後拆除; 可建回傳null, 不可建回傳錯誤碼. 只攔symlinkSync之錯誤, 其餘照拋
let probe = (fd) => {
    let fpTar = path.join(fd, '_probe-target')
    let fpLink = path.join(fd, '_probe-link')
    fs.mkdirSync(fpTar, { recursive: true })
    let code = null
    try {
        fs.symlinkSync(fpTar, fpLink, 'junction')
    }
    catch (err) {
        code = err.code || err.message
    }
    removeLink(fpLink)
    fs.rmdirSync(fpTar)
    return code
}

//openDirLinks, preferred為首選之夾(須已存在). 回傳:
//  ok     可否建目錄連結
//  moved  是否改用系統暫存夾
//  reason 不能建之原因(ok為true且未改位置時為'')
//  dir    連結與其目標應建於此夾(ok為false時為null)
//  link(target, name)  於dir建名為name之目錄連結指向target, 回傳連結路徑
//  close()             拆除本物件建過之連結並回驗, 另刪除改用之暫存夾
export function openDirLinks(preferred) {
    let links = []
    let tempDir = null
    let dir = preferred
    let reason = ''

    let code = probe(preferred)
    if (code) {
        reason = `首選夾不能建目錄連結(${code})`
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w-mousekey-link-'))
        dir = tempDir
        let codeTemp = probe(tempDir)
        if (codeTemp) {
            reason += `, 系統暫存夾亦不能(${codeTemp})`
            dir = null
            fs.rmdirSync(tempDir)
            tempDir = null
        }
    }

    return {
        ok: dir !== null,
        moved: tempDir !== null,
        reason,
        dir,
        link(target, name) {
            let fp = path.join(dir, name)
            fs.symlinkSync(target, fp, 'junction')
            links.push(fp)
            return fp
        },
        close() {
            for (let fp of links) {
                removeLink(fp)
            }
            links = []
            if (tempDir) {
                rmTree(tempDir)
                tempDir = null
            }
        },
    }
}
