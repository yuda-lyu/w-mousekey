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


function xdotoolToAhk(input) {
    if (!isestr(input)) {
        throw new Error(`xdotoolToAhk: invalid input: must be a non-empty string`)
    }

    //以'+'分割後各段去頭尾空白, 不略過空段(如'ctrl+'、'ctrl++a'之空段使主鍵或修飾鍵被悄悄改成別的按鍵)
    let tokens = input.split('+').map((v) => trim(v))
    if (tokens.every((v) => v === '')) {
        throw new Error(`xdotoolToAhk: empty input`)
    }
    if (tokens.some((v) => v === '')) {
        throw new Error(`xdotoolToAhk: invalid input: must be keys joined by '+' without empty segments`)
    }

    let mainKey = tokens[tokens.length - 1]
    let mods = tokens.slice(0, -1)

    let prefix = ''
    for (let m of mods) {
        let p = pick(MODIFIERS, m.toLowerCase())
        if (!p) {
            throw new Error(`xdotoolToAhk: unknown modifier`)
        }
        prefix += p
    }

    let mainAhk
    if (mainKey.length === 1) {
        //單ASCII字元(英數符號), 直接使用
        mainAhk = mainKey
    }
    else {
        let special = pick(SPECIALS, mainKey.toLowerCase())
        if (special) {
            mainAhk = `{${special}}`
        }
        else {
            //未知多字元名稱, 包進大括號讓AHK嘗試解析: 只收英數與底線(AutoHotkey之鍵名字元), 其餘(空白、大括號、分號、百分號、非ASCII等)置於大括號內即成為Send語法而非鍵名(如'{Enter 1000}'為連按1000次), 一律拒絕且訊息不含給定值(dspec K9)
            if (!/^[A-Za-z0-9_]+$/.test(mainKey)) {
                throw new Error(`xdotoolToAhk: invalid input: must be a key name of letters, digits and underscores`)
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
