import chkPath from 'wsemi/src/chkPath.mjs'
import { NAME_MAX } from './getFpOut.mjs'


//圖檔名稱(ckPic之name, waitPics與ckPics之names之各元素)之檢測: 內部使用, 不對外匯出
//
//名稱會組成{fdTar}/{name}.png、{fdTmp}/{name}.all.png與{fdTmp}/{name}.det.png, 故須為單一路徑段(判定同wsemi chkPath之segment; 否則如'../x'可使產物寫到fdTmp之外),
//且衍生之最長檔名({name}.all.png)不逾檔名之上限: 逾者之目標圖仍可能存在, 不先檢測則建完資料夾才於存圖時失敗
//回傳錯誤訊息(固定詞彙, 不含給定值; label為參數之名稱), 有效者為空字串; 由呼叫端於任何截圖、寫檔、滑鼠動作與輪詢之前呼叫(dspec V17)
let chkPicName = (name, label) => {
    let msg = chkPath(name, label, { segment: true })
    if (msg) {
        return msg
    }
    if (`${name}.all.png`.length > NAME_MAX) {
        return `invalid ${label}: file name too long`
    }
    return ''
}


export default chkPicName
