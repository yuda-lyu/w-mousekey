//測試用替身: 取代截圖exe被啟動(以node執行本檔), 不截任何桌面; 唯一參數為輸出png路徑, 依環境變數決定行為:
//  W_STUB_MODE=png    將W_STUB_PNG所指之檔複製到輸出路徑, 離開碼0(正常截圖)
//  W_STUB_MODE=fail   同上先寫出檔案, 但以離開碼3結束(截圖exe於寫出圖後失敗, 暫存圖須由呼叫端清除)
//  W_STUB_MODE=nofile 不寫出任何檔案, 離開碼0(截圖exe回報成功卻沒有產生圖: 讀檔失敗路徑)
import fs from 'fs'


let out = process.argv[2]
let mode = process.env.W_STUB_MODE

if (mode === 'png' || mode === 'fail') {
    fs.copyFileSync(process.env.W_STUB_PNG, out)
}
if (mode === 'fail') {
    process.exit(3)
}
