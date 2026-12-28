import chkValues from 'wsemi/src/chkValues.mjs'
import chkPicName from './chkPicName.mjs'


//圖檔名稱(waitPics、ckPics之names)之統一檢測與快照: 內部使用, 不對外匯出
//
//names須為單一字串, 或非空陣列, 且每個名稱皆為非空字串並可作為圖檔名稱(單一路徑段且衍生之檔名不過長, 判定同ckPic之name, 見chkPicName)
//陣列之容器與元素依dspec〈資料陣列〉經wsemi chkValues判定(元素以自有屬性描述讀取一次、不呼叫存取器、空洞視為undefined而無效、遇第一個無效元素即停止), 不用isearr(把[null]、['']當空陣列)
//無效即拋錯, 訊息為固定詞彙且不含給定值(dspec K9); 由呼叫端於任何截圖、寫檔、滑鼠動作與輪詢之前呼叫(V17)
//回傳名稱之快照(新陣列): 檢測之值即使用之值, 其後不再讀呼叫端之陣列(K4、V11)
let getNames = (names) => {

    //單一字串視為只有一個名稱之陣列(空字串亦然, 由元素檢測拒絕)
    if (typeof names === 'string') {
        names = [names]
    }

    //容器與元素(非空字串)
    let r = chkValues(names, 'S1', 'names', { nonEmpty: true })
    if (!r.ok) {
        throw new Error(r.msg)
    }

    //每個名稱須為單一路徑段且衍生之檔名不過長
    let arr = r.vs
    for (let i = 0; i < arr.length; i++) {
        let msg = chkPicName(arr[i], `names[${i}]`)
        if (msg) {
            throw new Error(msg)
        }
    }

    return arr
}


export default getNames
