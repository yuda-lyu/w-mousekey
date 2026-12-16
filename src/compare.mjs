import fs from 'fs'
import sharp from 'sharp'
import cvModule from '@techstark/opencv-js'
import isbol from 'wsemi/src/isbol.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import fsWriteBufferAtomic from 'wsemi/src/fsWriteBufferAtomic.mjs'
import oc from 'wsemi/src/color.mjs'
import sc from './screen.mjs'


//OpenCV之線寬上限(MAX_THICKNESS), 超過時rectangle、circle拋例外
let THICKNESS_MAX = 32767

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


async function getCv() {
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
            cvModule.onRuntimeInitialized = () => resolve()
        })
        cv = cvModule
    }
    return { cv }
}

async function readImage(fp) {
    let { cv } = await getCv()

    //readFileSync, 使用readFileSync可支援中文路徑與中文檔名; 失敗改拋固定詞彙之錯誤(原生錯誤之訊息帶出路徑), 保留系統錯誤碼code
    let buffer = null
    try {
        buffer = fs.readFileSync(fp)
    }
    catch (err) {
        chkFsResult({ error: err || 'read failed' }, 'compare: failed to read the image file')
    }

    //sharp decode to raw RGB
    let { data, info } = await sharp(buffer)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

    //create Mat from raw RGB data
    let mat = new cv.Mat(info.height, info.width, cv.CV_8UC3)
    mat.data.set(new Uint8Array(data))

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
    chkFsResult(fsWriteBufferAtomic(fp, buffer, { createParent: false }), 'compare: failed to write the image file')

}

async function calcSimilarityCore(imgTar, imgScreen, scale, opt = {}) {
    let { cv } = await getCv()

    //useToGray
    let rd = getOptReader('w-mousekey compare', opt)
    let useToGray = rd('useToGray', false, isbol, 'a boolean', 'false')

    //resize
    let imgTarResize = new cv.Mat()
    let newRows = Math.floor(imgTar.rows * scale)
    let newCols = Math.floor(imgTar.cols * scale)
    cv.resize(imgTar, imgTarResize, new cv.Size(newCols, newRows))

    //check
    if (imgTarResize.rows < 5 || imgTarResize.cols < 5) {
        let msg = `縮放後檢測尺寸過小: [imgTarResize:${imgTarResize.cols}x${imgTarResize.rows}]`
        imgTarResize.delete()
        throw new Error(msg)
    }

    //check
    if (imgTarResize.rows > imgScreen.rows || imgTarResize.cols > imgScreen.cols) {
        let msg = `縮放後檢測>截圖尺寸: [imgScreen:${imgScreen.cols}x${imgScreen.rows}] > [imgTarResize:${imgTarResize.cols}x${imgTarResize.rows}]`
        imgTarResize.delete()
        throw new Error(msg)
    }

    //useToGray
    let srcImg = imgScreen
    let tmplImg = imgTarResize
    let needDeleteSrc = false
    let needDeleteTmpl = false
    if (useToGray) {
        srcImg = new cv.Mat()
        cv.cvtColor(imgScreen, srcImg, cv.COLOR_RGB2GRAY)
        tmplImg = new cv.Mat()
        cv.cvtColor(imgTarResize, tmplImg, cv.COLOR_RGB2GRAY)
        needDeleteSrc = true
        needDeleteTmpl = true
    }

    //matchTemplate
    let result = new cv.Mat()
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
    let x = loc.x
    let y = loc.y
    let width = imgTarResize.cols
    let height = imgTarResize.rows

    //cleanup
    result.delete()
    if (needDeleteSrc) srcImg.delete()
    if (needDeleteTmpl) tmplImg.delete()
    imgTarResize.delete()

    //r
    let r = {
        similarity,
        x,
        y,
        width,
        height,
        scale,
    }

    return r
}

async function calcSimilarity(fpTar, fpScreen, scale, opt = {}) {

    //readImage
    let imgScreen = await readImage(fpScreen)
    let imgTar = await readImage(fpTar)

    //calcSimilarityCore
    try {
        let match = await calcSimilarityCore(imgTar, imgScreen, scale, opt)
        return match
    }
    finally {
        imgScreen.delete()
        imgTar.delete()
    }

}

//calcSimilarityAndDraw之opt(給了而非其種類者取預設): useToGray布林(預設false); drawBorderWidth整數1~32767(收數字字串, 預設2); drawBorderColor可解析之顏色字串(預設'#f00', 無法解析者亦取預設)
async function calcSimilarityAndDraw(fpTar, fpScreen, scale, fp, opt = {}) {
    let { cv } = await getCv()

    let rd = getOptReader('w-mousekey calcSimilarityAndDraw', opt)

    //drawBorderWidth
    let drawBorderWidth = rd.int('drawBorderWidth', 2, { min: 1, max: THICKNESS_MAX }, `an integer from 1 to ${THICKNESS_MAX}`)
    // console.log('drawBorderWidth',drawBorderWidth)

    //drawBorderColor
    let drawBorderColor = getDrawColor(rd)
    // console.log('drawBorderColor',drawBorderColor)

    //readImage
    let imgScreen = await readImage(fpScreen)
    let imgTar = await readImage(fpTar)

    try {

        //calcSimilarityCore
        let m = await calcSimilarityCore(imgTar, imgScreen, scale, opt)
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
        await writeImage(fp, imgScreen)

        //r
        let r = {
            ...m,
            fp,
        }

        return r

    }
    finally {
        imgScreen.delete()
        imgTar.delete()
    }

}

//screenAndDrawCircle之opt(給了而非其種類者取預設): drawCircleRadius正整數(int32, 收數字字串, 預設5); drawBorderWidth整數1~32767(收數字字串, 預設2); drawBorderColor可解析之顏色字串(預設'#f00', 無法解析者亦取預設)
async function screenAndDrawCircle(x, y, width, height, px, py, fp, opt = {}) {
    let { cv } = await getCv()

    let rd = getOptReader('w-mousekey screenAndDrawCircle', opt)

    //drawCircleRadius
    let drawCircleRadius = rd.int('drawCircleRadius', 5, { use: 'int32', min: 1 }, 'a positive int32 integer')

    //drawBorderWidth
    let drawBorderWidth = rd.int('drawBorderWidth', 2, { min: 1, max: THICKNESS_MAX }, `an integer from 1 to ${THICKNESS_MAX}`)

    //drawBorderColor
    let drawBorderColor = getDrawColor(rd)
    // console.log('drawBorderColor',drawBorderColor)

    //screenSave
    await sc.screenSave(x, y, width, height, fp)

    //readImage
    let imgScreen = await readImage(fp)

    try {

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
        await writeImage(fp, imgScreen)

    }
    finally {
        imgScreen.delete()
    }

}

let obj = {
    calcSimilarity,
    calcSimilarityAndDraw,
    screenAndDrawCircle,
}


export default obj
