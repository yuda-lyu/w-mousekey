import getOptReader from 'wsemi/src/getOptReader.mjs'
import delay from 'wsemi/src/delay.mjs'
import getNames from './getNames.mjs'
import getCkPicOpt, { CKPIC_KEYS } from './getCkPicOpt.mjs'
import ckPic from './ckPic.mjs'


/**
 * 依序辨識多張圖片(withClick時一併點擊)，任一張辨識成功即結束，每張只辨識一次
 *
 * 每張圖以ckPic辨識，其後等待1500毫秒；要反覆辨識直到出現者用waitPics
 *
 * names須為單一非空字串或非空陣列，且每個名稱皆為單一路徑段(同ckPic之name)；names與opt皆於入口檢測並取快照(給了而無效即拒絕，先於任何截圖)，其後呼叫端改動names或opt不影響本次呼叫
 *
 * @param {String|Array} names 輸入圖檔名稱(不含副檔名，檔案為{fdTar}/{name}.png)字串或字串陣列，非空，每個名稱皆為單一路徑段之非空字串，至多247字元，必須參數，無效即拒絕
 * @param {Object} [opt={}] 輸入設定物件，各鍵同ckPic，預設{}
 * @returns {Promise} 回傳Promise，resolve回傳布林，true代表有一張圖辨識成功，false代表皆未辨識成功；ckPic之錯誤原樣向外拋出
 */
let ckPics = async(names, opt = {}) => {
    //ckPics是偵測若有一張圖成功就可結束, 若都失敗一樣可結束
    let b

    //names, 單一非空字串或非空陣列且每個名稱皆為單一路徑段, 取其快照: 無效即拒絕, 先於任何截圖與寫檔(空陣列原回傳undefined, 現亦拒絕)
    names = getNames(names)

    //optCk, ckPic之選項於入口檢測並取快照, 各圖皆用同一份
    let optCk = getCkPicOpt(getOptReader('w-mousekey ckPics', opt, { keys: CKPIC_KEYS }))

    for (let i = 0; i < names.length; i++) {

        let name = names[i]

        b = await ckPic(name, optCk)
        await delay(1500)

        if (b) { //若有成功, 則可直接離開
            break
        }

    }

    return b
}


export default ckPics
