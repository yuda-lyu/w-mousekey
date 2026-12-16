//recScp之錄製輸出解析(內部模組, 不由WMousekey匯出)
//
//錄製腳本(bin/zrecord.ahk)每偵測到一次滑鼠左鍵點擊, 於標準輸出寫一段'Click <x> <y>\'加換行(\為段落結尾, 其後之換行為LF或CRLF; x、y為螢幕座標之整數, 多螢幕時可為負)
//標準輸出為串流: 一次讀取(chunk)可含多段, 一段亦可被切成多次讀取, 故以緩衝累積, 只處理已見到結尾\之完整段, 其後未完之尾段留待下次餵入


//SEG_MAX, 未完尾段之長度上限: 合法之一段至多約30字元('Click '加兩個int32座標), 超過者必非合法輸出(無結尾\之雜訊), 捨棄以免緩衝無限增長
let SEG_MAX = 256

//RE_CLICK, 一段之格式: 'Click '加兩個十進位整數(可帶負號), 以單一空白分隔, 前後空白(含換行)已先去除
let RE_CLICK = /^Click (-?\d+) (-?\d+)$/


/**
 * 建立錄製輸出之解析器(內部使用)
 *
 * push依序餵入標準輸出之文字(可為任意切分之片段), 回傳該次餵入後新完整之點擊{ clicks, ignored }：clicks為[{ x, y }]依輸出順序, x、y為安全整數(-0取0)；ignored為無法辨識而略過之完整段與被捨棄之超長尾段之個數(空白段不計, 不含內容)
 *
 * 只收完整格式之點擊(不再以cint對格式不符者得0而照記); 不完整之尾段保留, 與其後餵入之文字接合再判定
 *
 * @returns {Object} 回傳解析器物件{ push }
 */
let createRecParser = () => {
    let tail = ''

    let push = (text) => {
        let clicks = []
        let ignored = 0

        //buf, 以\切段: 最後一段為尚未見到結尾之尾段, 留待下次, 其餘皆為完整段
        let segs = (tail + String(text)).split('\\')
        tail = segs.pop()

        for (let seg of segs) {
            let s = seg.trim()

            //空白段(結尾\之後之換行)不是點擊, 也不算無法辨識
            if (s === '') {
                continue
            }

            let m = RE_CLICK.exec(s)
            let x = m ? Number(m[1]) || 0 : NaN //Number(...)||0使-0取0
            let y = m ? Number(m[2]) || 0 : NaN
            if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
                ignored++
                continue
            }

            clicks.push({ x, y })
        }

        //超長之尾段必非合法輸出, 捨棄
        if (tail.length > SEG_MAX) {
            tail = ''
            ignored++
        }

        return { clicks, ignored }
    }

    return { push }
}


export default createRecParser
