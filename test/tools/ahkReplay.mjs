//ahkReplay.mjs: 以記錄替身執行滑鼠腳本(zclick.ahk、zdrag.ahk)之各列, 不啟動AutoHotkey也不動滑鼠; 供測試驗證「引數經腳本後, 滑鼠於何處按下、移動、放開」
//  只認得此類腳本用到之語法: CoordMode、以A_Args取引數(含依引數個數取預設值者)、MouseClickDrag、Click、ExitApp; 其餘一律拋錯(腳本改寫而本檔未跟上時即現形, 不靜默略過)
//  事件之意義依AutoHotkey v2文件: MouseClickDrag於(x1,y1)按下、移到(x2,y2)、放開; Click移到(x,y)後按下放開, 重複count次
//  回傳事件陣列[type, btn, x, y], type為'down'、'move'、'up'; 座標須為螢幕座標(先有CoordMode("Mouse", "Screen")), 否則拋錯
export function replayMouseScript(text, args) {
    let vars = {}
    let events = []
    let screen = false

    //val, 取運算元之值: 字串、數字、變數、A_Args[n]、Integer(A_Args[n])
    let val = (s) => {
        s = s.trim()
        let m = null
        if ((m = /^"(.*)"$/.exec(s))) {
            return m[1]
        }
        if (/^\d+$/.test(s)) {
            return s
        }
        if ((m = /^(?:Integer\()?A_Args\[(\d+)\]\)?$/.exec(s))) {
            if (Number(m[1]) > args.length) {
                throw new Error(`ahkReplay: missing A_Args[${m[1]}]`)
            }
            return args[Number(m[1]) - 1]
        }
        if (Object.hasOwn(vars, s)) {
            return vars[s]
        }
        throw new Error(`ahkReplay: unknown operand: ${s}`)
    }
    let act = (type, btn, x, y) => {
        if (!screen) {
            throw new Error('ahkReplay: mouse action before CoordMode("Mouse", "Screen")')
        }
        events.push([type, btn.toLowerCase(), Number(x), Number(y)])
    }

    for (let line of text.split(/\r?\n/)) {
        line = line.replace(/\s;.*$/, '').trim()
        let m = null
        if (line === '') {
            continue
        }
        if (line === 'ExitApp()') {
            return events
        }
        if (/^CoordMode\("Mouse", "Screen"\)$/.test(line)) {
            screen = true
        }
        else if ((m = /^(\w+)\s*:=\s*A_Args\.Length >= (\d+) \? (.+) : (.+)$/.exec(line))) {
            vars[m[1]] = args.length >= Number(m[2]) ? val(m[3]) : val(m[4])
        }
        else if ((m = /^(\w+)\s*:=\s*(.+)$/.exec(line))) {
            vars[m[1]] = val(m[2])
        }
        else if ((m = /^MouseClickDrag\((.+)\)$/.exec(line))) {
            let [btn, x1, y1, x2, y2] = m[1].split(',').map(val)
            act('down', btn, x1, y1)
            act('move', btn, x2, y2)
            act('up', btn, x2, y2)
        }
        else if ((m = /^Click\((.+)\)$/.exec(line))) {
            let [btn, x, y, count = '1'] = m[1].split(',').map(val)
            act('move', btn, x, y)
            for (let i = 0; i < Number(count); i++) {
                act('down', btn, x, y)
                act('up', btn, x, y)
            }
        }
        else {
            throw new Error(`ahkReplay: unknown statement: ${line}`)
        }
    }
    throw new Error('ahkReplay: the script does not end with ExitApp()')
}
