import get from 'lodash-es/get.js'
import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import fsReadText from 'wsemi/src/fsReadText.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import parseJson5 from './parseJson5.mjs'


/**
 * 讀取工作目錄之設定檔(./setting.json，JSON5格式)
 *
 * 檔案不存在時回傳空物件；存在而讀不到、不是合法之JSON5或內容不是物件者拋錯，不當成沒有設定
 *
 * @returns {Object} 回傳設定物件，檔案不存在時為空物件；失敗時拋錯，訊息為固定詞彙(不含路徑與檔案內容)：讀不到為'getSettings: failed to read the setting file'(附系統之code)，無法解析為'getSettings: failed to parse the setting file'(可附' (line L, column C)'之行列號)，內容不是物件為'getSettings: invalid setting: must be an object'
 */
let getSettings = () => {

    let r = fsReadText('./setting.json')
    if (get(r, 'error.code') === 'ENOENT') {
        return {}
    }
    let j = chkFsResult(r, 'getSettings: failed to read the setting file')

    let s = parseJson5(j, 'getSettings: failed to parse the setting file')
    if (!isPlainObj(s)) {
        throw new Error('getSettings: invalid setting: must be an object')
    }

    return s
}


export default getSettings
