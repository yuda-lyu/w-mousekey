import fs from 'fs'
import sharp from 'sharp'
import screenshot from 'screenshot-desktop'
import execProcess from 'wsemi/src/execProcess.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import genTmpFilePath from 'wsemi/src/genTmpFilePath.mjs'
import fsDeleteFileSafe from 'wsemi/src/fsDeleteFileSafe.mjs'
import fsWriteBufferAtomic from 'wsemi/src/fsWriteBufferAtomic.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import ensureBins from './ensureBins.mjs'


//Windows截圖exe名稱(須同bin/manifest.json之name)
let SCREEN_EXE = 'screenCapture_1.3.2.exe'

let _initialized = false
let _externalScreenshot = null


/**
 * 注入外部之截圖函數，取代內建之截圖實作
 *
 * 未給(undefined、null)opt、未給或null之screenshot視為未注入(不改變現況)；screenshot給了而非函數即拒絕(不靜默忽略)；screenshot只讀一次(檢測之值即儲存之值)，讀取範圍不收窄(繼承屬性與類別實例上之函數照舊採用)；注入後無法還原
 *
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Function} [opt.screenshot] 輸入截圖函數 async () => Buffer(png)，回傳整個畫面的PNG Buffer，未給取內建截圖
 */
function init(opt = {}) {

    //opt為null(預設值只擋undefined)視為未給
    if (opt === null) {
        return
    }

    let fn = opt.screenshot //只讀一次: 檢測之值即儲存之值
    if (fn === undefined || fn === null) {
        return
    }
    if (!isfun(fn)) {
        throw new Error('invalid opt.screenshot: must be a function')
    }

    _externalScreenshot = fn
    _initialized = true
}


//Windows特化截圖: 直接以「完整路徑」spawn截圖exe(首次使用時自GitHub下載並驗證, 見ensureBins)
//why: 當環境變數NoDefaultCurrentDirectoryInExePath=1時, screenshot-desktop的.bat最後一行
//     以裸檔名(%~n0.exe)執行exe, cmd不會在當前目錄搜尋裸檔名而報「不是內部或外部命令」;
//     exe本身功能正常(完整路徑可正常截圖), 故改以完整路徑直接執行即可繞過此限制
async function getScreenWin32() {

    //resolve exe
    let bins = await ensureBins({ names: SCREEN_EXE })
    let fpExe = bins[SCREEN_EXE]

    //output, 放在系統temp: 檔名由genTmpFilePath產生(含pid與亂數, 並行亦不撞名; 只產生路徑不建檔, 由截圖exe寫出)
    let fpOut = genTmpFilePath('png', { prefix: 'w-mousekey-shot-' })

    let img = null
    try {

        //以完整路徑直接執行exe, 截全螢幕存成png (execProcess的windowsHide已內建, 避免閃出console視窗)
        await execProcess(fpExe, [fpOut], { mode: 'execFile' })

        //read, 失敗改拋固定詞彙之錯誤(原生錯誤之訊息帶出路徑), 保留系統錯誤碼code
        try {
            img = fs.readFileSync(fpOut)
        }
        catch (err) {
            chkFsResult({ error: err || 'read failed' }, 'screen: failed to read the screenshot file')
        }

    }
    finally {

        //cleanup, 截圖失敗(exe拒絕或非0結束)、讀檔失敗或成功皆刪除暫存圖; 刪除失敗(回結果物件, 不拋錯)與檔案不存在皆不影響取得之圖與原本之錯誤
        fsDeleteFileSafe(fpOut)

    }

    return img
}

async function getScreen() {

    let img

    if (_initialized && _externalScreenshot) {
        //使用外部注入的截圖函數
        img = await _externalScreenshot()
    }
    else if (process.platform === 'win32') {
        //Windows特化處理: 繞過screenshot-desktop的.bat裸檔名執行限制
        img = await getScreenWin32()
    }
    else {
        //其他平台: 使用內建screenshot-desktop
        img = await screenshot({ format: 'png' })
    }

    //check
    if (!img || img.length === 0) {
        console.log('img', img)
        throw new Error(`can not get the screenshot`)
    }

    return img
}

async function screenFull() {

    //screenshot
    let img = await getScreen()

    return img
}

async function screen(x, y, width, height) {

    //screenshot
    let img = await getScreen()

    //cut
    let buffer = await sharp(img)
        .extract({ left: x, top: y, width, height })
        .toBuffer()

    return buffer
}

async function screenFullSave(fp) {

    //screenshot
    let img = await getScreen()

    //fsWriteBufferAtomic, 原子寫入(中途中止不留半份圖檔); 不建立上層資料夾(同原writeFileSync: 上層須已存在, 不於呼叫者未指定之位置建資料夾); 失敗改拋固定詞彙之錯誤(不含路徑), 系統錯誤保留code
    chkFsResult(fsWriteBufferAtomic(fp, img, { createParent: false }), 'screen: failed to write the image file')

    return img
}

async function screenSave(x, y, width, height, fp) {

    //screenshot
    let img = await getScreen()

    //cut
    let buffer = await sharp(img)
        .extract({ left: x, top: y, width, height })
        .toBuffer()

    //fsWriteBufferAtomic, 原子寫入(同screenFullSave)
    chkFsResult(fsWriteBufferAtomic(fp, buffer, { createParent: false }), 'screen: failed to write the image file')

    return buffer
}

let obj = {
    init,
    screenFull,
    screen,
    screenFullSave,
    screenSave,
}


export default obj
