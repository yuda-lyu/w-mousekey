import fs from 'fs'
import sharp from 'sharp'
import cvModule from '@techstark/opencv-js'
import isbol from 'wsemi/src/isbol.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isu8arr from 'wsemi/src/isu8arr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import fsWriteBufferAtomic from 'wsemi/src/fsWriteBufferAtomic.mjs'
import oc from 'wsemi/src/color.mjs'
import getFpOut from './getFpOut.mjs'
import sc from './screen.mjs'


//OpenCV之線寬上限(MAX_THICKNESS), 超過時rectangle、circle拋例外
let THICKNESS_MAX = 32767

//MSG_WRITE, 存圖失敗(含入口檢測即知無法寫入者)之固定訊息
let MSG_WRITE = 'compare: failed to write the image file'

//isColorStr, drawBorderColor之判定: 須為可解析之顏色字串(非空且color.mjs解析成功), 解析失敗者(如'zzz')視為無效
let isColorStr = (v) => {
    if (!isestr(v)) {
        return false
    }
    try {
        oc.toRgb(v)
        return true
    }
    catch (err) {
        return false
    }
}

//getDrawColor, 讀取drawBorderColor並解析為{ r, g, b }(calcSimilarityAndDraw與screenAndDrawCircle共用同一判定): 非預期之輸入(非字串、空字串、無法解析之字串)取預設'#f00', opt.debug為true時輸出警告(同其他鍵)
let getDrawColor = (rd) => {
    let c = rd('drawBorderColor', '#f00', isColorStr, 'a valid color string', `'#f00'`)
    return oc.toRgb(c)
}


//initCv, 等待OpenCV之WASM初始化完成; 回傳{ cv }而非cv本身: 模組物件自帶then, 直接作為Promise之值會被再次展開而不結束
async function initCv() {
    let cv
    if (cvModule instanceof Promise) {
        cv = await cvModule
    }
    else if (cvModule.Mat) {
        //WASM已初始化完成, 直接使用
        cv = cvModule
    }
    else {
        await new Promise((resolve) => {
            //onRuntimeInitialized只有一個: 使用端已掛上者照舊呼叫, 不取代之
            let prev = cvModule.onRuntimeInitialized
            cvModule.onRuntimeInitialized = () => {
                if (isfun(prev)) {
                    prev()
                }
                resolve()
            }
        })
        cv = cvModule
    }
    return { cv }
}

//getCv, 各呼叫共用同一次等待: 各自掛onRuntimeInitialized則後者取代前者, 並行之先呼叫者永遠等不到
let pmCv = null
function getCv() {
    if (pmCv === null) {
        pmCv = initCv()
    }
    return pmCv
}

//useMats, 執行fn(add): fn內建立之cv.Mat皆以add登記, 結束時不論成功或拋錯一律釋放(WASM之記憶體不由垃圾回收處理)
async function useMats(fn) {
    let mats = []
    try {
        return await fn((mat) => {
            mats.push(mat)
            return mat
        })
    }
    finally {
        for (let mat of mats) {
            mat.delete()
        }
    }
}

//readImage, 讀取圖檔(路徑, 或圖檔內容之Uint8Array)為8位元三通道之RGB影像, 以add登記待釋放
async function readImage(src, add) {
    let { cv } = await getCv()

    //readFileSync, 使用readFileSync可支援中文路徑與中文檔名; 失敗改拋固定詞彙之錯誤(原生錯誤之訊息帶出路徑), 保留系統錯誤碼code
    let buffer = src
    if (!isu8arr(src)) {
        try {
            buffer = fs.readFileSync(src)
        }
        catch (err) {
            chkFsResult({ error: err || 'read failed' }, 'compare: failed to read the image file')
        }
    }

    //sharp decode to raw RGB, 各種圖檔(灰階、調色盤、16位元、CMYK、含透明)一律轉為sRGB之8位元三通道
    let { data, info } = await sharp(buffer)
        .toColourspace('srgb')
        .removeAlpha()
        .raw({ depth: 'uchar' })
        .toBuffer({ resolveWithObject: true })

    //check, 長度不合者填入Mat即成為錯置之影像而得出錯誤之相似度
    if (data.length !== info.width * info.height * 3) {
        throw new Error('compare: failed to decode the image as 8-bit RGB')
    }

    //create Mat from raw RGB data
    let mat = add(new cv.Mat(info.height, info.width, cv.CV_8UC3))
    mat.data.set(data)

    return mat
}

async function writeImage(fp, img) {

    //sharp encode to png
    let buffer = await sharp(Buffer.from(img.data), {
        raw: {
            width: img.cols,
            height: img.rows,
            channels: 3,
        }
    }).png().toBuffer()

    //fsWriteBufferAtomic, 原子寫入(中途中止不留半份圖檔, 支援中文路徑與中文檔名); 不建立上層資料夾(同原writeFileSync: 上層須已存在, 不於呼叫者未指定之位置建資料夾); 失敗改拋固定詞彙之錯誤(不含路徑), 系統錯誤保留code
    chkFsResult(fsWriteBufferAtomic(fp, buffer, { createParent: false }), MSG_WRITE)

}

//getUseToGray, 讀取useToGray(calcSimilarity與calcSimilarityAndDraw共用同一判定); 於入口讀取, 讀圖期間呼叫端改動opt不影響本次
let getUseToGray = (opt) => {
    let rd = getOptReader('w-mousekey compare', opt)
    return rd('useToGray', false, isbol, 'a boolean', 'false')
}

async function calcSimilarityCore(imgTar, imgScreen, scale, useToGray) {
    let { cv } = await getCv()

    return useMats((add) => {

        //resize
        let imgTarResize = add(new cv.Mat())
        let newRows = Math.floor(imgTar.rows * scale)
        let newCols = Math.floor(imgTar.cols * scale)
        cv.resize(imgTar, imgTarResize, new cv.Size(newCols, newRows))

        //check
        if (imgTarResize.rows < 5 || imgTarResize.cols < 5) {
            throw new Error(`縮放後檢測尺寸過小: [imgTarResize:${imgTarResize.cols}x${imgTarResize.rows}]`)
        }

        //check
        if (imgTarResize.rows > imgScreen.rows || imgTarResize.cols > imgScreen.cols) {
            throw new Error(`縮放後檢測>截圖尺寸: [imgScreen:${imgScreen.cols}x${imgScreen.rows}] > [imgTarResize:${imgTarResize.cols}x${imgTarResize.rows}]`)
        }

        //useToGray
        let srcImg = imgScreen
        let tmplImg = imgTarResize
        if (useToGray) {
            srcImg = add(new cv.Mat())
            cv.cvtColor(imgScreen, srcImg, cv.COLOR_RGB2GRAY)
            tmplImg = add(new cv.Mat())
            cv.cvtColor(imgTarResize, tmplImg, cv.COLOR_RGB2GRAY)
        }

        //matchTemplate
        let result = add(new cv.Mat())
        if (useToGray) {
            cv.matchTemplate(srcImg, tmplImg, result, cv.TM_CCOEFF_NORMED) //標準化相關係數, 比較的是結構形狀, 代表相似度, 越大越像
        }
        else {
            cv.matchTemplate(srcImg, tmplImg, result, cv.TM_SQDIFF_NORMED) //標準化平方差, 對亮度與顏色敏感, 代表誤差度, 越小越像
        }

        //minMaxLoc
        let { maxVal, minVal, maxLoc, minLoc } = cv.minMaxLoc(result)

        //params
        let similarity = null
        let loc = null
        if (useToGray) {
            similarity = maxVal
            loc = maxLoc
        }
        else {
            similarity = 1 - minVal
            loc = minLoc
        }

        //r
        let r = {
            similarity,
            x: loc.x,
            y: loc.y,
            width: imgTarResize.cols,
            height: imgTarResize.rows,
            scale,
        }

        return r
    })
}

/**
 * 於畫面圖內尋找與目標圖最相似之位置，回傳相似度與位置
 *
 * 圖檔不限格式與色彩模式(灰階、調色盤、16位元、CMYK、含透明者皆轉為8位元三通道之RGB再比對，透明度不計)
 *
 * @param {String|Uint8Array} fpTar 輸入目標圖之檔案路徑字串，或圖檔內容之Uint8Array(含Buffer)
 * @param {String|Uint8Array} fpScreen 輸入畫面圖，同fpTar
 * @param {Number} scale 輸入目標圖之縮放比例數字，1為原尺寸
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Boolean} [opt.useToGray=false] 輸入是否轉為灰階後以結構比對布林值，true為標準化相關係數(-1至1)，false為1減標準化平方差(0至1，對亮度與顏色敏感)，預設false，非布林者取預設
 * @returns {Promise} 回傳Promise，resolve回傳物件{ similarity, x, y, width, height, scale }，x與y為最相似處之左上角於畫面圖內之位置，width與height為縮放後之目標圖尺寸；讀圖失敗(訊息不含路徑)、縮放後之目標圖邊長小於5或大於畫面圖時reject
 */
async function calcSimilarity(fpTar, fpScreen, scale, opt = {}) {

    //useToGray
    let useToGray = getUseToGray(opt)

    return useMats(async (add) => {

        //readImage
        let imgScreen = await readImage(fpScreen, add)
        let imgTar = await readImage(fpTar, add)

        //calcSimilarityCore
        return await calcSimilarityCore(imgTar, imgScreen, scale, useToGray)
    })
}

/**
 * 於畫面圖內尋找與目標圖最相似之位置，並將該處框線標示於畫面圖後存為PNG檔
 *
 * fp之檢測先於讀圖；寫入為原子寫入，失敗時不留下寫了一半之檔，既有檔不變
 *
 * @param {String|Uint8Array} fpTar 輸入目標圖之檔案路徑字串，或圖檔內容之Uint8Array(含Buffer)
 * @param {String|Uint8Array} fpScreen 輸入畫面圖，同fpTar
 * @param {Number} scale 輸入目標圖之縮放比例數字，1為原尺寸
 * @param {String} fp 輸入標示圖之寫入路徑字串，上層資料夾須已存在，已有同名檔者取代
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Boolean} [opt.useToGray=false] 輸入是否轉為灰階後以結構比對布林值，同calcSimilarity，預設false
 * @param {Integer|String} [opt.drawBorderWidth=2] 輸入框線寬度，1至32767之整數(收數字字串)，預設2，非有效者取預設
 * @param {String} [opt.drawBorderColor='#f00'] 輸入框線顏色字串，須為可解析之顏色，預設'#f00'，無法解析者取預設
 * @returns {Promise} 回傳Promise，resolve回傳物件{ similarity, x, y, width, height, scale, fp }，前六者同calcSimilarity，fp為所給之寫入路徑；讀圖、比對或寫檔失敗時reject，訊息不含路徑
 */
async function calcSimilarityAndDraw(fpTar, fpScreen, scale, fp, opt = {}) {

    //fpOut, 先於讀圖檢測
    let fpOut = getFpOut(fp, { msg: MSG_WRITE })

    let rd = getOptReader('w-mousekey calcSimilarityAndDraw', opt)

    //drawBorderWidth
    let drawBorderWidth = rd.int('drawBorderWidth', 2, { min: 1, max: THICKNESS_MAX }, `an integer from 1 to ${THICKNESS_MAX}`)
    // console.log('drawBorderWidth',drawBorderWidth)

    //drawBorderColor
    let drawBorderColor = getDrawColor(rd)
    // console.log('drawBorderColor',drawBorderColor)

    //useToGray
    let useToGray = getUseToGray(opt)

    let { cv } = await getCv()

    return useMats(async (add) => {

        //readImage
        let imgScreen = await readImage(fpScreen, add)
        let imgTar = await readImage(fpTar, add)

        //calcSimilarityCore
        let m = await calcSimilarityCore(imgTar, imgScreen, scale, useToGray)
        // console.log('m',m)

        //topLeft, bottomRight
        let topLeft = new cv.Point(m.x, m.y)
        let bottomRight = new cv.Point(m.x + m.width, m.y + m.height)
        // console.log('topLeft',topLeft)
        // console.log('bottomRight',bottomRight)

        //rectangle
        cv.rectangle(
            imgScreen,
            topLeft,
            bottomRight,
            new cv.Scalar(drawBorderColor.r, drawBorderColor.g, drawBorderColor.b, 255),
            drawBorderWidth,
            cv.LINE_8 //8-connected線, 效果銳利清楚
        )

        //writeImage
        await writeImage(fpOut, imgScreen)

        //r
        let r = {
            ...m,
            fp,
        }

        return r
    })
}

/**
 * 截取螢幕區域，於指定位置畫圓標示後存為PNG檔
 *
 * fp之檢測先於截圖；圓於記憶體內畫完才寫入一次，截圖、繪製或寫檔失敗時既有檔不變
 *
 * @param {Integer} x 輸入截取區域左上角X非負整數
 * @param {Integer} y 輸入截取區域左上角Y非負整數
 * @param {Integer} width 輸入截取區域寬正整數
 * @param {Integer} height 輸入截取區域高正整數
 * @param {Number} px 輸入圓心於截取區域內之X位置數字
 * @param {Number} py 輸入圓心於截取區域內之Y位置數字
 * @param {String} fp 輸入標示圖之寫入路徑字串，上層資料夾須已存在，已有同名檔者取代
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer|String} [opt.drawCircleRadius=5] 輸入圓半徑，正整數(收數字字串)，預設5，非有效者取預設
 * @param {Integer|String} [opt.drawBorderWidth=2] 輸入線寬，1至32767之整數(收數字字串)，預設2，非有效者取預設
 * @param {String} [opt.drawBorderColor='#f00'] 輸入線之顏色字串，須為可解析之顏色，預設'#f00'，無法解析者取預設
 * @returns {Promise} 回傳Promise，resolve代表已存檔；fp無效、截圖、繪製或寫檔失敗時reject，訊息不含路徑
 */
async function screenAndDrawCircle(x, y, width, height, px, py, fp, opt = {}) {

    //fpOut, 先於截圖檢測
    let fpOut = getFpOut(fp, { msg: MSG_WRITE })

    let rd = getOptReader('w-mousekey screenAndDrawCircle', opt)

    //drawCircleRadius
    let drawCircleRadius = rd.int('drawCircleRadius', 5, { use: 'int32', min: 1 }, 'a positive int32 integer')

    //drawBorderWidth
    let drawBorderWidth = rd.int('drawBorderWidth', 2, { min: 1, max: THICKNESS_MAX }, `an integer from 1 to ${THICKNESS_MAX}`)

    //drawBorderColor
    let drawBorderColor = getDrawColor(rd)
    // console.log('drawBorderColor',drawBorderColor)

    let { cv } = await getCv()

    //screen, 截圖只取於記憶體, 不先寫入fp
    let img = await sc.screen(x, y, width, height)

    await useMats(async (add) => {

        //readImage
        let imgScreen = await readImage(img, add)

        //center
        let center = new cv.Point(px, py)

        //circle
        cv.circle(
            imgScreen,
            center,
            drawCircleRadius,
            new cv.Scalar(drawBorderColor.r, drawBorderColor.g, drawBorderColor.b, 255),
            drawBorderWidth,
            cv.LINE_8 //8-connected線, 效果銳利清楚
        )

        //writeImage
        await writeImage(fpOut, imgScreen)

    })

}

let obj = {
    calcSimilarity,
    calcSimilarityAndDraw,
    screenAndDrawCircle,
}


export default obj
