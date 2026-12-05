# 各校辦理步驟的官方系統網址：擷取與核對（2026-12-05）

用途：我的清單「備考進度」各步驟旁的「前往系統／線上查詢」連結。只收簡章明寫、且專供該步驟使用的網址；只收 https 的 *.edu.tw。

## 流程
1. 擷取（_parts/action_links.csv，71 列）：從 text/<code>.txt 找報名、准考證、成績、報到、放榜系統網址，修復 PDF 斷行與全形字（fju https：//、nknu 595–596 斷行、ntnu //Enroll），每個網址以 curl 測試（不略過 TLS）。
2. 核對（_parts/action_links_verify.csv）：逐列開啟引用行並重測，另分類 system（在該頁辦理或登入）、portal（還要再點選的入口或首頁）、query（只能查狀態）。原 71 列全部 OK：system 44、portal 25、query 2；另補出 32 列。
3. 補出的 system／query 列以程式比對網址主機名確實出現在引用行附近，通過 7 列（cycu、fju、nptu、ntcu、ntnu、ntu 准考證；ntunhs 放榜查詢）才加入；其餘 8 列是簡章寫「於報名系統列印」，網站在准考證步驟本來就改連該校報名系統。
4. portal 列保留在資料表但網站不顯示（學校招生頁已由 school_links.csv 提供）。ndhu 三個推斷網址、只給學校首頁的列都未採用。

query 兩列（ncu、ncyu 報到）只能查報到與遞補情形，網站標為「線上查詢」，不寫成前往報到。
mcu、tcu 簡章沒有任何系統網址；ntu 報到系統、utaipei 網路報到專區只有名稱沒有網址。

結果：data/action_links.csv 78 列，網站使用 system／query 共 53 列。
