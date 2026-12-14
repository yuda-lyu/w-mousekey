import fs from 'fs'
import isbol from 'wsemi/src/isbol.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import chkPath from 'wsemi/src/chkPath.mjs'
import fsIsFile from 'wsemi/src/fsIsFile.mjs'
import fsIsFolder from 'wsemi/src/fsIsFolder.mjs'
import fsCreateFolder from 'wsemi/src/fsCreateFolder.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import mk from './mousekey.mjs'
import sc from './screen.mjs'
import cp from './compare.mjs'


let getCenter = (r) => {
    let cx = r.x + r.width / 2
    let cy = r.y + r.height / 2
    return {
        cx,
        cy,
    }
}

//isUsableFolder, 路徑(跟進目錄連結)是否為資料夾: 指向資料夾之目錄連結可寫入, 而fsIsFolder、fsCreateFolder只認資料夾本身
let isUsableFolder = (fd) => {
    try {
        return fs.statSync(fd).isDirectory()
    }
    catch (err) {
        return false
    }
}

/**
 * 截取螢幕區域，以圖片{fdTar}/{name}.png做影像比對，相似度高於threshold時依設定點擊與拖曳
 *
 * 整數與實數類收數字字串並使用轉換後之值；布林類只收true、false。各鍵皆決定是否送出滑鼠動作、動作落在何處或寫入何處，給了而無效即拒絕(未給、null、undefined取預設)：是否動作(threshold、withClick、withDrag)、比對之對象與方式(fdTar、modeCompare)、動作位置(x、y、width、height、dx、dy、dx1、dy1、dx2、dy2)、寫入目標(fdTmp)。opt須為一般物件且只讀其自有屬性，非一般物件即拒絕。拒絕之訊息不含給定值(含資料夾或圖檔不存在之拒絕：固定為`invalid opt.fdTar: must be an existing folder`、`invalid name: must be the name of an existing png file in opt.fdTar`，不回顯路徑與名稱)
 *
 * name與路徑組成{fdTar}/{name}.png、{fdTmp}/{name}.all.png與{fdTmp}/{name}.det.png，故name須為單一路徑段(檔名，不含路徑分隔字元、不為'.'與'..'、不含控制字元與<>:"|?*、尾端非點或空白、不為Windows保留裝置名)，否則拒絕，先於opt之讀取、截圖與寫檔
 *
 * @param {String} name 輸入圖檔名稱(不含副檔名)字串，單一路徑段之非空字串，必須參數，無效即拒絕
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.fdTar='./pic'] 輸入目標圖所在資料夾字串，非空、非純空白且不含NUL之字串，預設'./pic'，給了而無效即拒絕(資料夾不存在亦拒絕)
 * @param {String} [opt.fdTmp='./_tmp'] 輸入截圖與標示圖寫入之資料夾字串(寫入目標)，非空、非純空白且不含NUL之字串，預設'./_tmp'，給了而無效即拒絕
 * @param {String} [opt.modeCompare='gray'] 輸入比對模式字串，'gray'(灰階)或'color'(彩色)，預設'gray'，給了而無效即拒絕
 * @param {Integer|String} [opt.x=0] 輸入截取區域左上角X，非負整數，預設0，給了而無效即拒絕
 * @param {Integer|String} [opt.y=0] 輸入截取區域左上角Y，非負整數，預設0，給了而無效即拒絕
 * @param {Integer|String} [opt.width=1920] 輸入截取區域寬，正整數，預設1920，給了而無效即拒絕
 * @param {Integer|String} [opt.height=1080] 輸入截取區域高，正整數，預設1080，給了而無效即拒絕
 * @param {Number|String} [opt.threshold=0.9] 輸入相似度門檻(高於者通過)，-1至1之有效數字(相似度之值域；灰階為-1至1，彩色為0至1，範圍外之值恆通過或恆不通過，故拒絕)，預設0.9，給了而無效或超出範圍即拒絕
 * @param {Boolean} [opt.withClick=true] 輸入通過時是否點擊布林值，預設true，給了而非布林即拒絕
 * @param {Boolean} [opt.withDrag=false] 輸入通過時是否拖曳布林值，預設false，給了而非布林即拒絕
 * @param {Number|String} [opt.dx=0] 輸入點擊位置相對目標圖中心之X偏移，有效數字，預設0，給了而無效即拒絕(dy、dx1、dy1、dx2、dy2同，後四者為拖曳起訖點之偏移)
 * @returns {Promise} 回傳Promise，resolve回傳布林，true代表相似度高於threshold；圖檔或資料夾不存在、fdTmp建立失敗、截圖或比對失敗、opt或其鍵無效時reject
 */
let ckPic = async(name, opt = {}) => {
    let b = false

    //name, 組成{fdTar}/{name}.png與{fdTmp}/{name}.all.png等路徑之圖檔名稱: 須為單一路徑段(否則如'../x'可使產物寫到fdTmp之外), 先於opt之讀取與任何截圖、寫檔
    let msgName = chkPath(name, 'name', { segment: true })
    if (msgName) {
        throw new Error(msgName)
    }

    //opt之讀取與檢測全部先於任何截圖、寫檔與滑鼠動作
    let rd = getOptReader('w-mousekey ckPic', opt)

    //決定是否送出滑鼠動作、或動作落在何處之鍵(安全相關): 未給取預設, 給了而無效即拒絕, 不改用預設

    //threshold, 點擊與拖曳之閘門: 相似度之值域為-1至1(灰階TM_CCOEFF_NORMED為-1至1, 彩色1-TM_SQDIFF_NORMED為0至1), 範圍外之門檻恆通過(-5)或恆不通過(2、90等誤用百分比), 故給了而超出範圍即拒絕
    let threshold = rd.strictNum('threshold', 0.9, { min: -1, max: 1 }, 'a number from -1 to 1')

    let withClick = rd.strict('withClick', true, isbol, 'a boolean')

    let withDrag = rd.strict('withDrag', false, isbol, 'a boolean')

    //fdTmp, 寫入目標: 給了而無效(非字串、空字串、含NUL、純空白)即拒絕(不改用預設夾)
    let fdTmp = rd.strictPath('fdTmp', './_tmp', { nonBlank: true })

    //fdTar, 目標圖所在夾(決定比對之對象, 進而決定是否點擊與落點): 給了而無效即拒絕(不改用預設夾)
    let fdTar = rd.strictPath('fdTar', './pic', { nonBlank: true })

    //modeCompare, 比對方式(決定是否點擊與落點): 只收'gray'、'color', 給了而無效即拒絕(不改用灰階)
    let modeCompare = rd.strictEnum('modeCompare', 'gray', ['gray', 'color'])

    //擷取區域, 其左上角亦為點擊與拖曳位置之基準
    let x = rd.strictInt('x', 0, { min: 0 }, 'a non-negative integer')
    let y = rd.strictInt('y', 0, { min: 0 }, 'a non-negative integer')
    let width = rd.strictInt('width', 1920, { min: 1 }, 'a positive integer')
    let height = rd.strictInt('height', 1080, { min: 1 }, 'a positive integer')

    //點擊與拖曳之偏移: 實數類, 有效數字(含數字字串)取轉換後之數值
    let dx = rd.strictNum('dx', 0, undefined, 'a valid number')
    let dy = rd.strictNum('dy', 0, undefined, 'a valid number')
    let dx1 = rd.strictNum('dx1', 0, undefined, 'a valid number')
    let dy1 = rd.strictNum('dy1', 0, undefined, 'a valid number')
    let dx2 = rd.strictNum('dx2', 0, undefined, 'a valid number')
    let dy2 = rd.strictNum('dy2', 0, undefined, 'a valid number')

    //check fdTar, 訊息為固定詞彙且不含給定之路徑(dspec K9、V19)
    if (!fsIsFolder(fdTar)) {
        throw new Error('invalid opt.fdTar: must be an existing folder')
    }

    //check fdTmp, 建夾失敗即中止(先於截圖); 指向資料夾之目錄連結照舊可用
    if (!isUsableFolder(fdTmp)) {
        chkFsResult(fsCreateFolder(fdTmp), 'ckPic: failed to create the folder of opt.fdTmp')
    }

    //useToGray
    let useToGray = true
    if (modeCompare === 'color') {
        useToGray = false
    }

    //fpTar, 訊息為固定詞彙且不含給定之名稱與路徑(dspec K9、V19)
    let fpTar = `${fdTar}/${name}.png`
    if (!fsIsFile(fpTar)) {
        throw new Error('invalid name: must be the name of an existing png file in opt.fdTar')
    }

    //fpAll, fpDet
    let fpAll = `${fdTmp}/${name}.all.png`
    let fpDet = `${fdTmp}/${name}.det.png`

    //screenSave
    await sc.screenSave(x, y, width, height, fpAll)

    //calcSimilarityAndDraw
    let r = await cp.calcSimilarityAndDraw(fpTar, fpAll, 1, fpDet, { useToGray })
    // console.log('calcSimilarityAndDraw',r)
    console.log(name, 'similarity', r.similarity)

    //getCenter
    let rr = getCenter(r)

    //merge
    r = {
        ...r,
        ...rr
    }
    // console.log('merge',r)

    if (r.similarity > threshold) {

        if (withClick) {

            //mouseClick
            await mk.mouseClick(r.cx + x + dx, r.cy + y + dy)
            // console.log('mouseClick',r.cx, r.cy)

        }

        if (withDrag) {

            //mouseDrag
            await mk.mouseDrag(r.cx + x + dx1, r.cy + y + dy1, r.cx + x + dx2, r.cy + y + dy2)
            // console.log('mouseDrag',r.cx, r.cy)

        }

        b = true
    }

    return b
}


export default ckPic
