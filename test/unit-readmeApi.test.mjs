import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import WMousekey from '../src/WMousekey.mjs'
import { repoDir } from './tools/binEnv.mjs'

//README〈API 一覽〉由各函數之JSDoc產生(node toolg/modifyReadme.mjs): 已匯出之函數須皆列於表內, 缺JSDoc或未列入標記之files者即漏列
describe('README: API一覽', function () {

    //names, WMousekey之全部函數名稱(物件者為'<鍵>.<函數>'); action為待開發之空殼, 不列
    let names = []
    for (let [k, v] of Object.entries(WMousekey)) {
        if (k === 'action') {
            continue
        }
        if (typeof v === 'function') {
            names.push(k)
            continue
        }
        for (let [kk, vv] of Object.entries(v)) {
            if (typeof vv === 'function') {
                names.push(`${k}.${kk}`)
            }
        }
    }

    let table = () => {
        let text = fs.readFileSync(path.join(repoDir, 'README.md'), 'utf8')
        let m = /<!-- wpt:api:start [^>]*-->([\s\S]*?)<!-- wpt:api:end -->/.exec(text)
        assert.ok(m, 'README須有API一覽之標記')
        return m[1].split(/\r?\n/).filter((s) => s.startsWith('| ')).map((s) => s.split('|').slice(1, -1).map((v) => v.trim())).slice(2)
    }

    it('已匯出之函數皆列於表內且有說明, 表內無已不存在者', function () {
        let rows = table()
        assert.ok(names.length > 15, '前提: 取得已匯出之函數')
        assert.deepEqual(rows.map((r) => r[0]).sort(), names.sort())
        for (let r of rows) {
            assert.notEqual(r[2], '', r[0])
        }
    })

})
