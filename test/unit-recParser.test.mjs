import assert from 'assert'
import createRecParser from '../src/recParser.mjs'

//recScp之錄製輸出解析函數(內部模組src/recParser.mjs): 純函數, 不需桌面、外部程式與網路
//錄製腳本(bin/zrecord.ahk)每次點擊輸出'Click <x> <y>\'加換行(LF或CRLF); 標準輸出為串流, 一次讀取可含多段、一段亦可被切成多次讀取
//recScp串接解析器後之整體行為(寫出之腳本檔、delay、stderr)見unit-recScpChunks.test.mjs

describe('createRecParser: 錄製輸出之解析', function () {

    //feed, 依序餵入各片段, 回傳全部點擊與略過個數
    let feed = (pieces) => {
        let p = createRecParser()
        let clicks = []
        let ignored = 0
        for (let t of pieces) {
            let r = p.push(t)
            clicks.push(...r.clicks)
            ignored += r.ignored
        }
        return { clicks, ignored }
    }

    it('一段完整之點擊: 結尾\\加LF或CRLF皆可, 回傳安全整數座標', function () {
        assert.deepStrictEqual(feed(['Click 10 20\\\n']), { clicks: [{ x: 10, y: 20 }], ignored: 0 })
        assert.deepStrictEqual(feed(['Click 10 20\\\r\n']), { clicks: [{ x: 10, y: 20 }], ignored: 0 })
        //段之間無換行(同stubRec之輸出)
        assert.deepStrictEqual(feed(['Click 10 20\\Click 30 40\\']), { clicks: [{ x: 10, y: 20 }, { x: 30, y: 40 }], ignored: 0 })
    })

    it('一次讀取含多段, 第二段以後開頭為換行亦記錄(原trim後只剩第一段開頭可為Click)', function () {
        assert.deepStrictEqual(feed(['Click 1 2\\\nClick 3 4\\\nClick 5 6\\\n']).clicks, [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }])
        assert.deepStrictEqual(feed(['Click 1 2\\\r\nClick 3 4\\\r\n']).clicks, [{ x: 1, y: 2 }, { x: 3, y: 4 }])
    })

    it('負座標(多螢幕)、0與-0: -0取0, 超出安全整數者不收', function () {
        let r = feed(['Click -1920 -1080\\\nClick 0 -0\\\nClick -0 0\\\n'])
        assert.deepStrictEqual(r.clicks, [{ x: -1920, y: -1080 }, { x: 0, y: 0 }, { x: 0, y: 0 }])
        for (let c of r.clicks) {
            assert.ok(!Object.is(c.x, -0) && !Object.is(c.y, -0), '-0須取0')
        }
        //安全整數界值: 2**53-1收, 2**53與超長數字不收(Number轉換後非安全整數)
        assert.deepStrictEqual(feed([`Click ${Number.MAX_SAFE_INTEGER} ${-Number.MAX_SAFE_INTEGER}\\\n`]).clicks, [{ x: Number.MAX_SAFE_INTEGER, y: -Number.MAX_SAFE_INTEGER }])
        for (let s of ['Click 9007199254740992 1', 'Click 1 -9007199254740992', `Click ${'9'.repeat(400)} 1`]) {
            assert.deepStrictEqual(feed([`${s}\\\n`]), { clicks: [], ignored: 1 }, s.slice(0, 40))
        }
    })

    it('格式不符之完整段不記錄(原cint得0而照記)並計入ignored: 非數字、缺座標、多餘欄位、小數、符號、大小寫、空白位置', function () {
        //spec: 只收'Click <整數> <整數>'(單一空白分隔)
        let bad = ['Click a b', 'Click 10 b', 'Click 10', 'Click', 'Click 10 20 30', 'Click 1.5 2', 'Click 1e3 2', 'Click +1 2', 'Click 0x10 2', 'Click  1 2', 'Click 1  2', 'Click\t1 2', 'click 1 2', 'Clicks 1 2', 'XClick 1 2', 'Click 1 2x', 'Click -- 1', 'Click - 1', 'garbage', 'Click 1 2 Click 3 4']
        for (let s of bad) {
            assert.deepStrictEqual(feed([`${s}\\\n`]), { clicks: [], ignored: 1 }, s)
        }
        //有效與無效相鄰: 有效者照記, 無效者計入
        assert.deepStrictEqual(feed(['Click a b\\\nClick 5 6\\\nClick 7\\\n']), { clicks: [{ x: 5, y: 6 }], ignored: 2 })
    })

    it('空白段(結尾\\之後之換行、連續之\\)不是點擊也不計入ignored', function () {
        assert.deepStrictEqual(feed(['\\\n\\\r\n \\ \\\n']), { clicks: [], ignored: 0 })
        assert.deepStrictEqual(feed(['\n', '\r\n', '']), { clicks: [], ignored: 0 })
    })

    it('未完之尾段保留至其後餵入之文字接合: 切在任何位置皆得同一結果(窮舉單點與雙點切分)', function () {
        let S = 'Click 10 20\\\nClick -30 40\\\r\nClick 0 6\\\nClick a b\\\nClick 7 -8\\\n'
        let whole = feed([S])
        assert.deepStrictEqual(whole.clicks, [{ x: 10, y: 20 }, { x: -30, y: 40 }, { x: 0, y: 6 }, { x: 7, y: -8 }])
        assert.strictEqual(whole.ignored, 1)
        let n = 0
        for (let i = 0; i <= S.length; i++) {
            assert.deepStrictEqual(feed([S.slice(0, i), S.slice(i)]), whole, `split at ${i}`)
            for (let j = i; j <= S.length; j++) {
                assert.deepStrictEqual(feed([S.slice(0, i), S.slice(i, j), S.slice(j)]), whole, `split at ${i}, ${j}`)
                n++
            }
        }
        //前提: 確實測了大量切分(含逐字元餵入)
        assert.ok(n > 500, `${n}`)
        assert.deepStrictEqual(feed(S.split('')), whole, 'one char at a time')
    })

    it('尚未見到結尾\\之尾段不產出點擊也不計ignored; 其後接上才產出', function () {
        let p = createRecParser()
        assert.deepStrictEqual(p.push('Click 1'), { clicks: [], ignored: 0 })
        assert.deepStrictEqual(p.push(' 2'), { clicks: [], ignored: 0 })
        assert.deepStrictEqual(p.push('\\'), { clicks: [{ x: 1, y: 2 }], ignored: 0 })
        assert.deepStrictEqual(p.push('\nClick 3 4'), { clicks: [], ignored: 0 })
        assert.deepStrictEqual(p.push('\\\n'), { clicks: [{ x: 3, y: 4 }], ignored: 0 })
    })

    it('超長之尾段(無結尾\\之雜訊)捨棄並計1次ignored, 其後之點擊不受影響; 上限內之尾段不捨棄', function () {
        let p = createRecParser()
        assert.deepStrictEqual(p.push('x'.repeat(300)), { clicks: [], ignored: 1 })
        assert.deepStrictEqual(p.push('Click 1 2\\\n'), { clicks: [{ x: 1, y: 2 }], ignored: 0 })
        //上限(256字元)內之尾段保留: 256字元之前綴雜訊加其後完整一段 → 雜訊與點擊接為同一段而不符格式(計1次)
        let q = createRecParser()
        assert.deepStrictEqual(q.push('y'.repeat(256)), { clicks: [], ignored: 0 })
        assert.deepStrictEqual(q.push('\\'), { clicks: [], ignored: 1 })
        //上限之邊界: 256字元之尾段保留(上一行), 257字元即捨棄(上限為256, 非257以上)
        let e = createRecParser()
        assert.deepStrictEqual(e.push('w'.repeat(257)), { clicks: [], ignored: 1 })
        assert.deepStrictEqual(e.push('Click 8 9\\'), { clicks: [{ x: 8, y: 9 }], ignored: 0 }, '捨棄後之尾段已清空, 不與其後接合')
        //緩衝無限增長之防護: 連續餵入大量無\之文字, 每超過上限即捨棄(個數隨餵入量增加, 不累積成單一大字串)
        let r = createRecParser()
        let total = 0
        for (let i = 0; i < 100; i++) {
            total += r.push('z'.repeat(100)).ignored
        }
        assert.strictEqual(total, 33, '每餵入3片(300字元)超過上限而捨棄一次, 100片共33次')
    })

    it('以隨機切分驗證等價(固定種子): 任意切分之結果同整段餵入', function () {
        //固定種子之偽隨機, 產生含有效、無效、空白段與兩種換行之串流, 再隨機切成1~8片
        let seed = 12345
        let rnd = () => {
            seed = (seed * 1103515245 + 12345) & 0x7fffffff
            return seed / 0x7fffffff
        }
        let pieces = ['Click 1 2', 'Click -3 -4', 'Click 0 0', 'Click a 1', 'Click 5', 'noise', 'Click 100000 200000', '']
        let kinds = new Set()
        for (let k = 0; k < 200; k++) {
            let S = ''
            let m = 1 + Math.floor(rnd() * 8)
            for (let i = 0; i < m; i++) {
                S += pieces[Math.floor(rnd() * pieces.length)] + '\\' + (rnd() < 0.5 ? '\n' : '\r\n')
            }
            let cuts = []
            let c = Math.floor(rnd() * 8)
            for (let i = 0; i < c; i++) {
                cuts.push(Math.floor(rnd() * (S.length + 1)))
            }
            cuts.sort((a, b) => a - b)
            let parts = []
            let at = 0
            for (let cut of cuts) {
                parts.push(S.slice(at, cut))
                at = cut
            }
            parts.push(S.slice(at))
            let whole = feed([S])
            assert.deepStrictEqual(feed(parts), whole, JSON.stringify(parts))
            kinds.add(`${whole.clicks.length}/${whole.ignored}`)
        }
        //前提: 隨機串流之(點擊數/略過數)組合夠多樣(非全為同一結果)
        assert.ok(kinds.size >= 8, `${kinds.size}`)
    })
})
