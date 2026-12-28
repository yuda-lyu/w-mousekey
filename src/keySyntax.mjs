// xdotool風格按鍵組合語法 → AHK Send語法
// 範例:
//   'ctrl+v'      -> '^v'
//   'ctrl+shift+t' -> '^+t'
//   'alt+F4'      -> '!{F4}'
//   'Return'      -> '{Enter}'
//   'super+l'     -> '#l'

import isestr from 'wsemi/src/isestr.mjs'
import trim from 'wsemi/src/trim.mjs'


let MODIFIERS = {
    'ctrl': '^',
    'control': '^',
    'control_l': '^',
    'control_r': '^',
    'shift': '+',
    'shift_l': '+',
    'shift_r': '+',
    'alt': '!',
    'alt_l': '!',
    'alt_r': '!',
    'super': '#',
    'super_l': '#',
    'super_r': '#',
    'meta': '#',
    'win': '#',
}

let SPECIALS = {
    'return': 'Enter',
    'enter': 'Enter',
    'tab': 'Tab',
    'escape': 'Escape',
    'esc': 'Escape',
    'backspace': 'Backspace',
    'delete': 'Delete',
    'del': 'Delete',
    'insert': 'Insert',
    'ins': 'Insert',
    'home': 'Home',
    'end': 'End',
    'page_up': 'PgUp',
    'pageup': 'PgUp',
    'prior': 'PgUp',
    'page_down': 'PgDn',
    'pagedown': 'PgDn',
    'next': 'PgDn',
    'up': 'Up',
    'down': 'Down',
    'left': 'Left',
    'right': 'Right',
    'space': 'Space',
    'caps_lock': 'CapsLock',
    'capslock': 'CapsLock',
    'num_lock': 'NumLock',
    'numlock': 'NumLock',
    'print': 'PrintScreen',
    'printscreen': 'PrintScreen',
    'pause': 'Pause',
    'scroll_lock': 'ScrollLock',
    'scrolllock': 'ScrollLock',

    //修飾鍵單獨作為主鍵(如'super'開啟開始功能表): AutoHotkey無super、meta、win、control_l等鍵名, 須轉為其鍵名; ctrl、control、shift、alt本身即為其鍵名, 不需列入
    'super': 'LWin',
    'super_l': 'LWin',
    'super_r': 'RWin',
    'meta': 'LWin',
    'win': 'LWin',
    'control_l': 'LCtrl',
    'control_r': 'RCtrl',
    'shift_l': 'LShift',
    'shift_r': 'RShift',
    'alt_l': 'LAlt',
    'alt_r': 'RAlt',
}

//F1~F24
for (let i = 1; i <= 24; i++) {
    SPECIALS[`f${i}`] = `F${i}`
}


//pick, 只認表之自有屬性(不採原型鏈上之'constructor'、'__proto__'、'toString'等同名鍵), 無則回傳undefined
let pick = (tbl, k) => {
    if (Object.prototype.hasOwnProperty.call(tbl, k)) {
        return tbl[k]
    }
    return undefined
}


//genErr, 鍵名錯誤: 固定訊息(不含給定值)與固定之code, 供呼叫端辨識而不必比對訊息
let genErr = (msg) => {
    return Object.assign(new Error(`xdotoolToAhk: ${msg}`), { code: 'E_ARG' })
}


/**
 * 將xdotool風格之組合鍵字串轉為AutoHotkey之Send語法
 *
 * 以'+'連接修飾鍵(ctrl、shift、alt、super、win等，不分大小寫)與一個主鍵，如'ctrl+shift+t'轉為'^+t'、'alt+F4'轉為'!{F4}'、'Return'轉為'{Enter}'；主鍵為單一字元者原樣使用(其中'^'、'!'、'#'、'{'、'}'於Send語法內另有意義，置於大括號內)，為特殊鍵名者轉為對應之鍵名，其餘只收英數與底線並置於大括號內
 *
 * @param {String} input 輸入xdotool風格之組合鍵字串，非空字串，各段不可為空
 * @returns {String} 回傳AutoHotkey之Send語法字串；input無效時拋錯，訊息以'xdotoolToAhk: '起首且不含給定值，錯誤之code為'E_ARG'
 */
function xdotoolToAhk(input) {
    if (!isestr(input)) {
        throw genErr(`invalid input: must be a non-empty string`)
    }

    //以'+'分割後各段去頭尾空白, 不略過空段(如'ctrl+'、'ctrl++a'之空段使主鍵或修飾鍵被悄悄改成別的按鍵)
    let tokens = input.split('+').map((v) => trim(v))
    if (tokens.every((v) => v === '')) {
        throw genErr(`empty input`)
    }
    if (tokens.some((v) => v === '')) {
        throw genErr(`invalid input: must be keys joined by '+' without empty segments`)
    }

    let mainKey = tokens[tokens.length - 1]
    let mods = tokens.slice(0, -1)

    let prefix = ''
    for (let m of mods) {
        let p = pick(MODIFIERS, m.toLowerCase())
        if (!p) {
            throw genErr(`unknown modifier`)
        }
        prefix += p
    }

    let mainAhk
    if (mainKey.length === 1) {
        //單ASCII字元(英數符號), 直接使用; 於Send語法內另有意義者(修飾鍵符號與大括號)須置於大括號內才是該字元之按鍵
        mainAhk = '^+!#{}'.includes(mainKey) ? `{${mainKey}}` : mainKey
    }
    else {
        let special = pick(SPECIALS, mainKey.toLowerCase())
        if (special) {
            mainAhk = `{${special}}`
        }
        else {
            //未知多字元名稱, 包進大括號讓AHK嘗試解析: 只收英數與底線(AutoHotkey之鍵名字元), 其餘(空白、大括號、分號、百分號、非ASCII等)置於大括號內即成為Send語法而非鍵名(如'{Enter 1000}'為連按1000次), 一律拒絕且訊息不含給定值(dspec K9)
            if (!/^[A-Za-z0-9_]+$/.test(mainKey)) {
                throw genErr(`invalid input: must be a key name of letters, digits and underscores`)
            }
            mainAhk = `{${mainKey}}`
        }
    }

    return prefix + mainAhk
}


let obj = {
    xdotoolToAhk,
}


export default obj
