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

    it('空字串/非字串拋錯', function () {
        //spec: 非非空字串即以invalid input拒絕(與分割後無任何按鍵之empty input區分)
        for (let v of ['', null, undefined, 5, true, {}, ['a']]) {
            assert.throws(() => ks.xdotoolToAhk(v), /invalid input/, String(v))
        }
    })

})
