import JSON5 from 'json5'


//解析JSON5文字: 內部使用, 不對外匯出; 失敗時拋固定詞彙之錯誤msg, 不含檔案內容(JSON5之原訊息帶出無效字元), 只附行列號(數字)
let parseJson5 = (j, msg) => {
    try {
        return JSON5.parse(j)
    }
    catch (err) {
        let ln = err ? err.lineNumber : undefined
        let col = err ? err.columnNumber : undefined
        let pos = (Number.isSafeInteger(ln) && Number.isSafeInteger(col)) ? ` (line ${ln}, column ${col})` : ''
        throw new Error(`${msg}${pos}`)
    }
}


export default parseJson5
