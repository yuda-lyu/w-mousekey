import { spawn } from 'child_process'
import get from 'lodash-es/get.js'
import split from 'lodash-es/split.js'
import size from 'lodash-es/size.js'
import cint from 'wsemi/src/cint.mjs'
import fsWriteJson from 'wsemi/src/fsWriteJson.mjs'
import chkFsResult from 'wsemi/src/chkFsResult.mjs'
import ensureBins from './ensureBins.mjs'


//AutoHotkey v2執行檔與錄製腳本之名稱(須同bin/manifest.json之name)
let AHK_EXE = 'AutoHotkey64.exe'
let AHK_RECORD = 'zrecord.ahk'


let recScp = async (fp) => {

    //首次使用時自動下載AutoHotkey與錄製腳本並驗證, 腳本以絕對路徑交給AutoHotkey
    let bins = await ensureBins({ names: [AHK_EXE, AHK_RECORD] })

    let child = spawn(bins[AHK_EXE], ['/force', bins[AHK_RECORD]])

    let steps = []
    let lastTime = Date.now()

    child.stdout.on('data', (data) => {
        // console.log('data', data)
        let text = data.toString().trim()
        // console.log('text', text)
        let lines = text.split('\\')
        for (let line of lines) {
            if (line.startsWith('Click')) {
                // console.log('line', line)
                let parts = split(line, ' ')
                // console.log('parts', parts)
                if (size(parts) >= 3) {
                    let x = cint(get(parts, 1))
                    let y = cint(get(parts, 2))
                    let now = Date.now()
                    let delay = now - lastTime
                    lastTime = now
                    let step = { x, y, delay }
                    steps.push(step)
                    console.log(`recorded: click at (${x}, ${y}), delay: ${delay}ms`)
                }
            }
        }
    })

    child.stderr.on('data', (data) => {
        console.error('AHK Error:', data.toString())
    })

    //監聽中止(Ctrl+C)事件
    process.on('SIGINT', async () => {
        console.log('\nstopping recording...')

        //kill
        child.kill()

        //fsWriteJson, 寫檔失敗以非0離開
        try {
            chkFsResult(fsWriteJson(fp, { steps }, { useFormat: true }), 'recScp: failed to write the script file')
        }
        catch (err) {
            console.error(err.code ? `${err.message} (${err.code})` : err.message)
            process.exit(1)
        }

        //exit
        process.exit(0)

    })

    //強制等待, 須通過process.exit停止
    await new Promise(() => { })

}


export default recScp
