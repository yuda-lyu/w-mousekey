import chkFsResult from 'wsemi/src/chkFsResult.mjs'


//執行fn(同步或非同步)並回傳其結果, 失敗時改以固定訊息msg拋錯: 內部使用, 不對外匯出
//
//用於讀檔與呼叫圖檔套件、OpenCV、截圖套件之處: 其原生錯誤之訊息隨版本而異, 且可能帶出所給之值或路徑(dspec K9、V19), OpenCV並有以數字拋出者
//系統錯誤碼保留於code(依chkFsResult); 拋出之值為假值者仍為失敗
let callWithMsg = async (msg, fn) => {
    try {
        return await fn()
    }
    catch (err) {
        return chkFsResult({ error: err || 'failed' }, msg)
    }
}


export default callWithMsg
