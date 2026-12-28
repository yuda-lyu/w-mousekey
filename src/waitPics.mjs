import getOptReader from 'wsemi/src/getOptReader.mjs'
import delay from 'wsemi/src/delay.mjs'
import getTrace from 'wsemi/src/getTrace.mjs'
import getNames from './getNames.mjs'
import getCkPicOpt, { CKPIC_KEYS } from './getCkPicOpt.mjs'
import ckPic from './ckPic.mjs'


/**
 * 輪詢螢幕直到辨識到指定圖片(withClick時一併點擊)，多張圖時任一張辨識成功即結束
 *
 * 每輪依序以ckPic辨識names內各圖，任一成功即結束並回傳true，皆失敗則等待timeDelay後進入下一輪，第numMax輪仍皆失敗即回傳false(其後無下一輪，不再等待)；其餘opt同ckPic(fdTar、fdTmp、x、y、width、height、threshold、modeCompare、withClick、withDrag、dx、dy等)，於入口檢測並取快照(給了而無效即拒絕，先於第1輪，不發onTrace事件)，其後呼叫端改動opt不影響本次呼叫；辨識所需之圖檔或資料夾不存在時ckPic拋錯；ckPic之錯誤皆原樣向外拋出
 *
 * names須為單一非空字串或非空陣列，且每個名稱皆為單一路徑段(同ckPic之name)，否則於入口即拒絕(先於任何輪次、截圖與寫檔，不空轉numMax輪)；檢測後使用其快照
 *
 * numMax給了而無效即拒絕(未給、null、undefined取預設)，timeDelay給了而非其種類者視為未給(取預設)；opt須為一般物件，非一般物件即拒絕；opt.debug為true時對改用預設之鍵輸出警告(可由opt.funLog接收)
 *
 * @param {String|Array} names 輸入圖檔名稱(不含副檔名，檔案為{fdTar}/{name}.png)字串或字串陣列，非空，每個名稱皆為單一路徑段之非空字串，至多247字元，必須參數，無效即拒絕
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer|String} [opt.numMax=60] 輸入最大輪數，非負安全整數(收數字字串，Infinity無效)，預設60，給了而無效即拒絕
 * @param {Number|String} [opt.timeDelay=1500] 輸入一輪皆失敗後到下一輪之等待毫秒數(最後一輪後不等待)，有效數字0~2147483647(收數字字串，可帶小數)，預設1500
 * @param {Function} [opt.onTrace=null] 輸入觀察回調函數，只收opt自有之函數(繼承而來者、讀取拋錯者視為未給，不拋錯)，於內部事件發生當下同步呼叫，傳入一個凍結之事件物件{ type, ... }，供測試以事件(而非等待時間)同步與診斷；type為'round'時為即將進行第i輪(含i為輪次從1起算、numMax為最大輪數)，'check'時為ckPic已完成一張圖之辨識(含i、name為圖檔名稱、ok為是否辨識成功)，'wait'時為該輪皆失敗且尚有下一輪而即將等待(最後一輪無此事件；含i、timeDelay為實際使用之等待毫秒數，即opt.timeDelay轉換後之值，無效者為預設1500)，'found'時為辨識成功而即將回傳true(含i、name)，'giveUp'時為全部輪數皆失敗而即將回傳false(含numMax)，'error'時為ckPic拋錯而即將向外拋出(含i、name)；回調不帶接收者呼叫，其拋錯與回傳值皆忽略，不影響輪詢與結果，預設null
 * @returns {Promise} 回傳Promise，resolve回傳布林，true代表有一張圖辨識成功，false代表嘗試完全部輪數皆失敗
 */
let waitPics = async(names, opt = {}) => {
    //waitPics是偵測若有一張圖成功就可結束, 若都失敗則須於嘗試完全部次數才能結束
    let b = false

    //names, 單一非空字串或非空陣列且每個名稱皆為單一路徑段, 取其快照: 無效即拒絕, 先於opt之讀取與任何輪次(否則非陣列之names會空轉numMax輪才回傳false)
    names = getNames(names)

    //rd, 本層自用之鍵(numMax、timeDelay)、ckPic之鍵與onTrace依序預讀, 其後才讀opt.debug與opt.funLog(dspec V11)
    let rd = getOptReader('w-mousekey waitPics', opt, { keys: ['numMax', 'timeDelay', ...CKPIC_KEYS, 'onTrace'] })

    //numMax, 決定是否嘗試辨識與點擊之上限: 給了而無效即拒絕(不取預設), 先於任何輪次
    let numMax = rd.strictInt('numMax', 60, { min: 0 }, 'a non-negative integer')

    //timeDelay, 計時毫秒可帶小數: 非預期之輸入取預設1500
    let timeDelay = rd.num('timeDelay', 1500, { use: 'timer' }, 'a number from 0 to 2147483647')

    //trace, 觀察回調(opt.onTrace), 未給時為null: 只收opt自有之onTrace且於業務鍵之後讀(dspec V4、V11), 不讓getTrace讀整個opt(會讀到繼承之鍵)
    let trace = getTrace({ onTrace: rd.read('onTrace') })

    //optCk, ckPic之選項於入口檢測並取快照, 各輪皆用同一份: 輪詢期間呼叫端改動opt不得改變其後各輪之點擊、門檻、位置與資料夾
    let optCk = getCkPicOpt(rd)

    for (let i = 1; i <= numMax; i++) {
        console.log(`waitPics names[${names}]...`, i)
        if (trace) {
            trace('round', { i, numMax })
        }

        let bb = false
        let nameFound = null
        for (let j = 0; j < names.length; j++) {

            //name
            let name = names[j]

            //ckPic
            try {
                bb = await ckPic(name, optCk)
            }
            catch (err) {
                if (trace) {
                    trace('error', { i, name })
                }
                throw err
            }
            if (trace) {
                trace('check', { i, name, ok: Boolean(bb) })
            }
            if (bb) {
                nameFound = name
                break
            }
        }

        if (bb) {
            b = true
            if (trace) {
                trace('found', { i, name: nameFound })
            }
            break
        }

        //等待只在尚有下一輪時: 最後一輪失敗即已知結果
        if (i < numMax) {
            if (trace) {
                trace('wait', { i, timeDelay })
            }
            await delay(timeDelay)
        }
    }

    if (!b && trace) {
        trace('giveUp', { numMax })
    }

    return b
}


export default waitPics
