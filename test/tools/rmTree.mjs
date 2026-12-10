import fs from 'fs'


//測試暫存之刪除參數: Windows負載下(防毒掃描、索引、剛結束之子行程仍持有檔案)遞迴刪除會偶發ENOTEMPTY、EBUSY、EPERM,
//一律帶重試(Node依retryDelay線性退避, 只在recursive為true時生效); 值同本repo既有之寫法(最多重試10次, 每次加300毫秒)
export const RM_RETRY = Object.freeze({ maxRetries: 10, retryDelay: 300 })


//rmTree, 刪除測試之暫存夾或暫存檔(遞迴, 不存在不報錯, 帶重試); 夾內有目錄連結者須先拆除連結(見dirLink.mjs之close)才呼叫
export function rmTree(fp) {
    fs.rmSync(fp, { recursive: true, force: true, ...RM_RETRY })
}
