import assert from 'assert'
import ks from '../src/keySyntax.mjs'


describe('keySyntax.xdotoolToAhk', function () {

    it('單字元', function () {
        assert.strictEqual(ks.xdotoolToAhk('a'), 'a')
        assert.strictEqual(ks.xdotoolToAhk('Z'), 'Z')
        assert.strictEqual(ks.xdotoolToAhk('1'), '1')
    })

    it('ctrl+v -> ^v', function () {
        assert.strictEqual(ks.xdotoolToAhk('ctrl+v'), '^v')
    })

    it('ctrl+shift+t -> ^+t', function () {
        assert.strictEqual(ks.xdotoolToAhk('ctrl+shift+t'), '^+t')
    })

    it('alt+F4 -> !{F4}', function () {
        assert.strictEqual(ks.xdotoolToAhk('alt+F4'), '!{F4}')
    })

    it('Return -> {Enter}', function () {
        assert.strictEqual(ks.xdotoolToAhk('Return'), '{Enter}')
    })

    it('Enter -> {Enter}', function () {
        assert.strictEqual(ks.xdotoolToAhk('Enter'), '{Enter}')
    })

    it('Escape / Esc -> {Escape}', function () {
        assert.strictEqual(ks.xdotoolToAhk('Escape'), '{Escape}')
        assert.strictEqual(ks.xdotoolToAhk('Esc'), '{Escape}')
    })

    it('BackSpace / Delete', function () {
        assert.strictEqual(ks.xdotoolToAhk('BackSpace'), '{Backspace}')
        assert.strictEqual(ks.xdotoolToAhk('Delete'), '{Delete}')
    })

    it('方向鍵', function () {
        assert.strictEqual(ks.xdotoolToAhk('Up'), '{Up}')
        assert.strictEqual(ks.xdotoolToAhk('Down'), '{Down}')
        assert.strictEqual(ks.xdotoolToAhk('Left'), '{Left}')
        assert.strictEqual(ks.xdotoolToAhk('Right'), '{Right}')
    })

    it('super/win修飾鍵', function () {
        assert.strictEqual(ks.xdotoolToAhk('super+l'), '#l')
        assert.strictEqual(ks.xdotoolToAhk('win+r'), '#r')
    })

    it('修飾鍵單獨作為主鍵與Scroll_Lock: 轉為AutoHotkey之鍵名, 不分大小寫; 作為修飾鍵時照舊轉為符號', function () {
        //spec: AutoHotkey之鍵名為LWin、RWin、LCtrl、RCtrl、LShift、RShift、LAlt、RAlt、ScrollLock, 無super、meta、win、control_l、scroll_lock等名稱
        let want = [
            ['super', '{LWin}', '#'],
            ['super_l', '{LWin}', '#'],
            ['super_r', '{RWin}', '#'],
            ['meta', '{LWin}', '#'],
            ['win', '{LWin}', '#'],
            ['control_l', '{LCtrl}', '^'],
            ['control_r', '{RCtrl}', '^'],
            ['shift_l', '{LShift}', '+'],
            ['shift_r', '{RShift}', '+'],
            ['alt_l', '{LAlt}', '!'],
            ['alt_r', '{RAlt}', '!'],
        ]
        for (let [k, v, sym] of want) {
            assert.strictEqual(ks.xdotoolToAhk(k), v, k)
            assert.strictEqual(ks.xdotoolToAhk(k.toUpperCase()), v, k)
            assert.strictEqual(ks.xdotoolToAhk(`ctrl+${k}`), `^${v}`, k)
            assert.strictEqual(ks.xdotoolToAhk(`${k}+l`), `${sym}l`, k)
        }
        assert.strictEqual(ks.xdotoolToAhk('Scroll_Lock'), '{ScrollLock}')
        assert.strictEqual(ks.xdotoolToAhk('ScrollLock'), '{ScrollLock}')
        assert.strictEqual(ks.xdotoolToAhk('ctrl+Scroll_Lock'), '^{ScrollLock}')
    })

    it('Page_Up / Page_Down -> {PgUp} / {PgDn}', function () {
        assert.strictEqual(ks.xdotoolToAhk('Page_Up'), '{PgUp}')
        assert.strictEqual(ks.xdotoolToAhk('Page_Down'), '{PgDn}')
    })

    it('F1 ~ F24', function () {
        assert.strictEqual(ks.xdotoolToAhk('F1'), '{F1}')
        assert.strictEqual(ks.xdotoolToAhk('F24'), '{F24}')
    })

    it('組合鍵+特殊鍵', function () {
        assert.strictEqual(ks.xdotoolToAhk('ctrl+Return'), '^{Enter}')
        assert.strictEqual(ks.xdotoolToAhk('ctrl+shift+Tab'), '^+{Tab}')
    })

    it('分割: 各段去頭尾空白(含換行與全形空白)', function () {
        //spec: 以'+'分割後各段去頭尾空白
        assert.strictEqual(ks.xdotoolToAhk(' ctrl +  v '), '^v')
        assert.strictEqual(ks.xdotoolToAhk('ctrl+\n shift　+t'), '^+t')
    })

    it('空段拒絕: 不悄悄改成別的按鍵(MK4)', function () {
        //spec MK4: 'ctrl+'會被當成只按ctrl(實為使用者漏寫主鍵)、'ctrl++v+'會被當成'^v'皆為悄悄改義; 訊息為固定詞彙且不含給定值(K9)
        let msg = `xdotoolToAhk: invalid input: must be keys joined by '+' without empty segments`
        for (let v of ['ctrl+', '+ctrl', 'ctrl+ +a', 'ctrl++v', 'ctrl++v+', ' ctrl + ', 'ctrl+\n+a', 'ctrl+　+a', 'ctrl+shift+', 'a+']) {
            assert.throws(() => ks.xdotoolToAhk(v), { message: msg }, JSON.stringify(v))
        }
    })

    it('僅分隔字元與空白拋錯', function () {
        assert.throws(() => ks.xdotoolToAhk('+'), /empty input/)
        assert.throws(() => ks.xdotoolToAhk(' + + '), /empty input/)
        assert.throws(() => ks.xdotoolToAhk('+++'), /empty input/)
    })

    it('未知modifier拋錯', function () {
        assert.throws(() => ks.xdotoolToAhk('xyz+v'), /unknown modifier/)
    })

    it('原型鏈上之鍵名不當修飾鍵或特殊鍵(MK2): 只認表之自有屬性', function () {
        //spec MK2: MODIFIERS['constructor']等取到Object.prototype之函數而非undefined, 修飾鍵檢查被繞過, 前綴成為函數原始碼
        for (let k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', 'isPrototypeOf', 'Constructor', 'TOSTRING']) {
            assert.throws(() => ks.xdotoolToAhk(`${k}+v`), { message: 'xdotoolToAhk: unknown modifier' }, k)
            assert.throws(() => ks.xdotoolToAhk(`ctrl+${k}+v`), { message: 'xdotoolToAhk: unknown modifier' }, `ctrl+${k}`)
        }
    })

    it('原型鏈上之鍵名作主鍵: 不採原型上之函數, 照未知多字元名稱包進大括號(MK2)', function () {
        //spec MK2: SPECIALS['constructor']等不得取到函數(否則輸出為'{function Object() { [native code] }}'類之原始碼字串)
        //註: 查表前先轉小寫, 故實際會命中原型鏈者為'constructor'、'__proto__'(含其大小寫變體), 其餘為不可能命中之對照
        for (let k of ['constructor', 'Constructor', 'CONSTRUCTOR', 'toString', 'hasOwnProperty', '__proto__']) {
            assert.strictEqual(ks.xdotoolToAhk(k), `{${k}}`, k)
            assert.strictEqual(ks.xdotoolToAhk(`ctrl+${k}`), `^{${k}}`, `ctrl+${k}`)
        }
    })

    it('未知多字元主鍵只收英數與底線(MK9): 其餘拒絕, 訊息固定且不含給定值', function () {
        //spec MK9: 主鍵不在表內時會以{name}包進AutoHotkey之Send語法, 空白(如'Enter 1000'為連按1000次)、大括號、非ASCII等進入大括號即成為語法而非鍵名; 包裝前限白名單^[A-Za-z0-9_]+$
        let msg = 'xdotoolToAhk: invalid input: must be a key name of letters, digits and underscores'
        let bads = [
            'Enter 1000', 'a b', 'Page Up', 'Num Lock', //空白(連按次數與雙詞)
            '{}', '{a}', 'a}', '}{', 'ab{', //大括號
            'ab;', ';ab', '%ab', 'a%b', //分號、百分號
            'Foo-Bar', 'a.b', 'a,b', 'a/b', 'a\\b', 'a^b', 'a!b', 'a#b', //標點與AutoHotkey修飾符號
            '中文', '😀', 'Ab中', 'ñö', //非ASCII(含補充平面,length為2)
            'a\0b', 'a\nb', 'a\tb', //NUL與內部換行、定位
            'Down{Down 100}', //另一種大括號夾帶
        ]
        for (let v of bads) {
            assert.throws(() => ks.xdotoolToAhk(v), { message: msg }, JSON.stringify(v))
            assert.throws(() => ks.xdotoolToAhk(`ctrl+shift+${v}`), { message: msg }, `ctrl+shift+${JSON.stringify(v)}`)
        }
        //訊息不含給定值(K9)
        let err = null
        try {
            ks.xdotoolToAhk('ctrl+SECRET99 1000')
        }
        catch (e) {
            err = e
        }
        assert.ok(err instanceof Error && err.message === msg && !err.message.includes('SECRET99'), '訊息不得含給定值')
    })

    it('未知多字元主鍵(英數與底線)仍照舊包進大括號(MK9正向對照: 既有合法組合之輸出不變)', function () {
        //spec: AutoHotkey之鍵名只含英數與底線, 白名單不得擋到之; 以下為不在SPECIALS表內而經此分支輸出者
        for (let k of ['Numpad0', 'NumpadAdd', 'NumpadEnter', 'Browser_Back', 'Volume_Up', 'Media_Play_Pause', 'AppsKey', 'LWin', 'RAlt', 'vk41', 'sc01E', 'F25', 'ctrl', 'shift', 'XF86AudioPlay', 'a1', 'A_B_9', 'ab']) {
            assert.strictEqual(ks.xdotoolToAhk(k), `{${k}}`, k)
            assert.strictEqual(ks.xdotoolToAhk(`ctrl+alt+${k}`), `^!{${k}}`, `ctrl+alt+${k}`)
        }
        //主鍵前後之空白先去除(分割後各段去頭尾空白), 不影響白名單判定
        assert.strictEqual(ks.xdotoolToAhk('ctrl+ Numpad0 '), '^{Numpad0}')
    })

    it('經keyAlias正規化後之按鍵名稱(特殊鍵名)輸出不變(MK9正向對照)', function () {
        //spec: 下游(w-screenctl之keyAlias.normalizeKey)輸出之特殊鍵名為X11 keysym標準寫法(Return、BackSpace、Page_Up、Caps_Lock等), 查表之結果不得因白名單改變
        let want = [
            ['Return', '{Enter}'],
            ['Escape', '{Escape}'],
            ['BackSpace', '{Backspace}'],
            ['Delete', '{Delete}'],
            ['Insert', '{Insert}'],
            ['Tab', '{Tab}'],
            ['Home', '{Home}'],
            ['End', '{End}'],
            ['Page_Up', '{PgUp}'],
            ['Page_Down', '{PgDn}'],
            ['Up', '{Up}'],
            ['Down', '{Down}'],
            ['Left', '{Left}'],
            ['Right', '{Right}'],
            ['space', '{Space}'],
            ['Caps_Lock', '{CapsLock}'],
            ['Num_Lock', '{NumLock}'],
            ['Print', '{PrintScreen}'],
            ['Pause', '{Pause}'],
        ]
        for (let [k, v] of want) {
            assert.strictEqual(ks.xdotoolToAhk(k), v, k)
            assert.strictEqual(ks.xdotoolToAhk(`ctrl+${k}`), `^${v}`, `ctrl+${k}`)
        }
        for (let i = 1; i <= 24; i++) {
            assert.strictEqual(ks.xdotoolToAhk(`F${i}`), `{F${i}}`, `F${i}`)
        }
    })

    it('單一字元主鍵於Send語法內另有意義者(^、!、#、{、}): 置於大括號內', function () {
        //spec: AutoHotkey之Send語法以{!}、{#}、{^}、{{}、{}}表示該字元之按鍵; 不加大括號者被當成修飾鍵或語法, 得不到該鍵
        for (let k of ['^', '!', '#', '{', '}']) {
            assert.strictEqual(ks.xdotoolToAhk(k), `{${k}}`, k)
            assert.strictEqual(ks.xdotoolToAhk(`ctrl+${k}`), `^{${k}}`, k)
        }
    })

    it('單一字元主鍵不受白名單影響(MK9: 白名單只管包進大括號之名稱), 標點照原樣輸出', function () {
        //spec: 單一字元主鍵直接輸出; 'ctrl+;'、'ctrl+/'等標點組合為正當輸入, 不得被拒絕
        for (let k of [';', ',', '.', '/', '[', ']', '-', '=', '\'', '`', '\\', '%', '0', 'z', 'Q']) {
            assert.strictEqual(ks.xdotoolToAhk(`ctrl+${k}`), `^${k}`, k)
        }
    })

    it('修飾鍵與特殊鍵之自有屬性仍照舊採用(MK2正向對照)', function () {
        assert.strictEqual(ks.xdotoolToAhk('Ctrl+Alt+Delete'), '^!{Delete}')
        assert.strictEqual(ks.xdotoolToAhk('SUPER+Page_Down'), '#{PgDn}')
        assert.strictEqual(ks.xdotoolToAhk('shift_l+f12'), '+{F12}')
    })

    it('錯誤訊息固定、不含給定值(K9)', function () {
        //spec dspec K9/V20: 訊息不得回顯輸入; 以標記字串當輸入, 訊息不得含它
        let secret = 'SECRET99'
        for (let v of [`${secret}+v`, `ctrl+${secret}+`, `${secret}+`, `+${secret}`, `ctrl+ +${secret}`]) {
            let err = null
            try {
                ks.xdotoolToAhk(v)
            }
            catch (e) {
                err = e
            }
            assert.ok(err instanceof Error, JSON.stringify(v))
            assert.ok(!err.message.includes(secret), '訊息不得含給定值')
        }
    })

    it('錯誤之code固定為E_ARG: 五種無效輸入皆然', function () {
        //spec: 供呼叫端以code辨識鍵名錯誤, 不必比對訊息(經mousekey.sendCombo者見unit-execBin)
        for (let v of ['', '+', 'ctrl+', 'xyz+v', 'a b']) {
            assert.throws(() => ks.xdotoolToAhk(v), { name: 'Error', code: 'E_ARG', message: /^xdotoolToAhk: / }, JSON.stringify(v))
        }
    })

    it('空字串/非字串拋錯', function () {
        //spec: 非非空字串即以invalid input拒絕(與分割後無任何按鍵之empty input區分)
        for (let v of ['', null, undefined, 5, true, {}, ['a']]) {
            assert.throws(() => ks.xdotoolToAhk(v), /invalid input/, String(v))
        }
    })

})
