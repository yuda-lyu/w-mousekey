import path from 'path'
import isbol from 'wsemi/src/isbol.mjs'


//ckPic之全部選項鍵: 供呼叫端(ckPic、ckPics、waitPics)交getOptReader預讀, 使每鍵只讀一次且先於opt.debug與opt.funLog(dspec V11)
let CKPIC_KEYS = ['threshold', 'withClick', 'withDrag', 'fdTmp', 'fdTar', 'modeCompare', 'x', 'y', 'width', 'height', 'dx', 'dy', 'dx1', 'dy1', 'dx2', 'dy2']

//ckPic之選項檢測與快照: 內部使用, 不對外匯出
//
//rd為getOptReader之讀取器; 各鍵皆決定是否送出滑鼠動作、動作落在何處或寫入何處(安全相關): 未給取預設, 給了而無效即拒絕, 不改用預設
//回傳檢測並轉換後之值(新物件): ckPics與waitPics於入口取一次, 各圖、各輪皆用同一份, 其後呼叫端改動opt(改值、刪鍵、補鍵)皆不影響; 值再經本函數檢測結果不變
//fdTmp與fdTar於此解析為絕對路徑: 輪詢、逐張比對期間工作目錄改變者, 其後各輪、各圖仍讀寫呼叫當下所指之資料夾
let getCkPicOpt = (rd) => {
    return {

        //threshold, 點擊與拖曳之閘門: 相似度之值域為-1至1(灰階TM_CCOEFF_NORMED為-1至1, 彩色1-TM_SQDIFF_NORMED為0至1), 範圍外之門檻恆通過(-5)或恆不通過(2、90等誤用百分比), 故給了而超出範圍即拒絕
        threshold: rd.strictNum('threshold', 0.9, { min: -1, max: 1 }, 'a number from -1 to 1'),

        withClick: rd.strict('withClick', true, isbol, 'a boolean'),

        withDrag: rd.strict('withDrag', false, isbol, 'a boolean'),

        //fdTmp, 寫入目標: 給了而無效(非字串、空字串、含NUL、純空白)即拒絕(不改用預設夾)
        fdTmp: path.resolve(rd.strictPath('fdTmp', './_tmp', { nonBlank: true })),

        //fdTar, 目標圖所在夾(決定比對之對象, 進而決定是否點擊與落點): 給了而無效即拒絕(不改用預設夾)
        fdTar: path.resolve(rd.strictPath('fdTar', './pic', { nonBlank: true })),

        //modeCompare, 比對方式(決定是否點擊與落點): 只收'gray'、'color', 給了而無效即拒絕(不改用灰階)
        modeCompare: rd.strictEnum('modeCompare', 'gray', ['gray', 'color']),

        //擷取區域, 其左上角亦為點擊與拖曳位置之基準
        x: rd.strictInt('x', 0, { min: 0 }, 'a non-negative integer'),
        y: rd.strictInt('y', 0, { min: 0 }, 'a non-negative integer'),
        width: rd.strictInt('width', 1920, { min: 1 }, 'a positive integer'),
        height: rd.strictInt('height', 1080, { min: 1 }, 'a positive integer'),

        //點擊與拖曳之偏移: 實數類, 有效數字(含數字字串)取轉換後之數值
        dx: rd.strictNum('dx', 0, undefined, 'a valid number'),
        dy: rd.strictNum('dy', 0, undefined, 'a valid number'),
        dx1: rd.strictNum('dx1', 0, undefined, 'a valid number'),
        dy1: rd.strictNum('dy1', 0, undefined, 'a valid number'),
        dx2: rd.strictNum('dx2', 0, undefined, 'a valid number'),
        dy2: rd.strictNum('dy2', 0, undefined, 'a valid number'),

    }
}


export { CKPIC_KEYS }
export default getCkPicOpt
