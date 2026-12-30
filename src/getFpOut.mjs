import fs from 'fs'
import path from 'path'
import chkPath from 'wsemi/src/chkPath.mjs'
import isFileName from 'wsemi/src/isFileName.mjs'
import fsGetEntryKind from 'wsemi/src/fsGetEntryKind.mjs'
import fsIsFolder from 'wsemi/src/fsIsFolder.mjs'


//NAME_MAX, 路徑單一段之字元數上限(Windows為255個UTF-16碼元; 其他平台為255個位元組, 逾255個碼元者亦必超過)
export let NAME_MAX = 255

//輸出檔路徑(寫入目標)之檢測: 內部使用, 不對外匯出
//
//供截圖、比對圖與錄製腳本之寫檔者於任何副作用(截圖、錄製)之前呼叫(dspec V17), 否則做完才知道寫不進去: 截圖白做, 錄製內容全失
//須為非空字串且不含NUL, 不以路徑分隔字元、'.'、'..'結尾, 每一段不逾255字元, 不為既有之資料夾; 於Windows另須每一段尾端非點或空白、不恰為保留裝置名、不含<>:"|?*與控制字元, 且既有之檔案須可寫(其他平台上述名稱為有效之檔名, 唯讀之檔可以改名取代)
//createParent為true者(以fsWriteJson寫入, 會自建上層且經連結寫入): 往上第一個既有項目須為資料夾, fp為連結者須指得到目標; false者(以fsWriteBufferAtomic寫入): 上層須已存在且為資料夾, 且fp不為連結; 資料夾之判斷皆跟進連結
//實際可寫入之名稱(如'nul.txt')不拒絕; 此處通過後仍可能寫入失敗(磁碟滿、其後被占用等), 由寫檔者回報
//回傳絕對路徑(檢測之值即使用之值, 其後工作目錄改變亦不影響); 無效即拋錯, 訊息為固定詞彙且不含給定值(dspec K9、V19), 給msg者一律以之為訊息(沿用寫檔失敗之訊息); 對應於系統錯誤者附code
let getFpOut = (fp, { createParent = false, msg = '' } = {}) => {

    //fail, 以固定訊息拋錯
    let fail = (text, code) => {
        let err = new Error(msg || text)
        if (code) {
            err.code = code
        }
        throw err
    }

    //kindOf, 路徑本身(不跟進連結)之種類, 不存在者為'none'; 讀不到狀態者(無權限、被占用等)不當成不存在, 以該次之錯誤碼拒絕
    let kindOf = (p) => {
        let r = fsGetEntryKind(p)
        if (r.error) {
            fail('invalid fp: must be accessible', r.error.code)
        }
        return r.success
    }

    //非空字串且不含NUL: 須先於轉為絕對路徑(空字串會成為工作目錄)
    let bad = chkPath(fp, 'fp')
    if (bad) {
        fail(bad)
    }

    //最末段須為檔名: 轉為絕對路徑後即看不出結尾之分隔字元、'.'與'..'
    let segs = (p) => p.split(path.sep === '\\' ? /[\\/]/ : '/')
    if (['', '.', '..'].includes(segs(fp).pop())) {
        fail('invalid fp: must be a file path')
    }

    //每一段之名稱
    let fpAbs = path.resolve(fp)
    bad = chkPath(fpAbs, 'fp', { winName: true })
    if (bad) {
        fail(bad)
    }
    let names = segs(fpAbs.slice(path.parse(fpAbs).root.length))
    let isWin = process.platform === 'win32'
    if (!names.every((name) => isWin ? isFileName(name) : name !== '')) { //<>:"|?*等字元於其他平台為有效之檔名; 根或磁碟機代號者只有一個空段, 亦於此拒絕
        fail('invalid fp: must be a file path')
    }
    if (names.some((name) => name.length > NAME_MAX)) {
        fail('invalid fp: file name too long')
    }

    //既有之資料夾(含指向資料夾之連結)與指不到目標之連結; 原子寫入以改名就位, 不經連結寫入
    let kind = kindOf(fpAbs)
    let isDangling = kind === 'link' && !fs.existsSync(fpAbs)
    if (fsIsFolder(fpAbs, { followLink: true }) || isDangling || (!createParent && !['none', 'file'].includes(kind))) {
        fail('invalid fp: must be a file path', 'EISDIR')
    }

    //上層資料夾
    let fd = path.dirname(fpAbs)
    if (createParent) {
        while (kindOf(fd) === 'none' && path.dirname(fd) !== fd) {
            fd = path.dirname(fd)
        }
    }
    if (!fsIsFolder(fd, { followLink: true })) {
        fail('invalid fp: must be under a folder', kindOf(fd) === 'none' ? 'ENOENT' : 'ENOTDIR')
    }

    //既有之檔案須可寫(只限Windows: 其他平台以改名取代唯讀之檔可成功)
    if (isWin && kind !== 'none') {
        try {
            fs.accessSync(fpAbs, fs.constants.W_OK)
        }
        catch (err) {
            fail('invalid fp: must be writable', err.code)
        }
    }

    return fpAbs
}


export default getFpOut
