import delay from 'wsemi/src/delay.mjs'
import getNames from './getNames.mjs'
import ckPic from './ckPic.mjs'


let ckPics = async(names, opt = {}) => {
    //ckPics是偵測若有一張圖成功就可結束, 若都失敗一樣可結束
    let b

    //names, 單一非空字串或非空陣列且每個名稱皆為單一路徑段, 取其快照: 無效即拒絕, 先於任何截圖與寫檔(空陣列原回傳undefined, 現亦拒絕)
    names = getNames(names)

    for (let i = 0; i < names.length; i++) {

        let name = names[i]

        b = await ckPic(name, opt)
        await delay(1500)

        if (b) { //若有成功, 則可直接離開
            break
        }

    }

    return b
}


export default ckPics
