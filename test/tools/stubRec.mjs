//測試用替身: 取代常駐之AutoHotkey錄製行程(recScp), 先輸出兩筆Click紀錄(格式同zrecord.ahk: 各筆以反斜線分隔), 之後不結束, 由被測之recScp終止
process.stdout.write('Click 10 20\\Click 30 40\\')
setInterval(() => {}, 1000)
