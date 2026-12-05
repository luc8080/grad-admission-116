# 准考證列印期間：擷取與獨立核對（2026-12-05～06）

範圍：schools.csv 各校 116 學年度碩士班考試入學（一般生）准考證／應考證／應試號碼的列印、下載或查詢期間。來源為各校簡章文字檔（text/，不入庫）。規格見 specs/ticket-window.md。

## 流程
1. 擷取：兩組獨立擷取（A：nthu nycu nccu ntnu ncku ncu nchu ccu ntpu ntust ust tku fju cycu ndhu；B：ncnu ncyu ncue nknu ntue utaipei ntcu nutn nptu ntunhs tcu ntu cgu mcu nhu fgu）。每列都回到簡章原文行號核對；schedule.csv 只用來找位置（_parts/ticket_A.csv、_parts/ticket_B.csv）。
2. 核對：原本交給 Codex（唯讀），但執行一整晚沒有產出，已中止。改由另一個 subagent 核對，只給它 CSV 與 text/*.txt。它逐列開啟 evidence 行號，並逐校搜尋「准考證」「應考證」「應試號碼」「列印」「下載」，找漏掉的截止。
   結果：30 列中 WRONG 0、UNCLEAR 5，沒有漏掉的列印截止（_parts/ticket_check.md）。

## 擷取時與 schedule.csv 不一致處
| 列 | 發現 | 判定 |
|---|---|---|
| ntpu | 本文寫「116 年 1 月 8 日上午 10 時至 116 年 3 月 22 日下午 5 時止」（text/ntpu.txt:886–889），schedule.csv 沒有迄日 | 改 schedule.csv：end 補 2027-03-22 17:00 |
| ncue | 日程表寫「晚上12時」，本文只寫「至116年3月26日止」 | 不改：保留 23:59，與 waitlist_steps 中 ntu「24 時」的處理方式相同 |
| mcu | 除了二階段考試學系 3/8，另有「全部系所（含二階段考試學系複試考科）」3/19 17:00 起（text/mcu.txt:107–109, 246） | 收進 ticket_windows.csv，scope 寫原文；schedule.csv 不加（不另成一步） |

## 核對意見與判定
| 列 | 核對意見 | 判定 |
|---|---|---|
| nccu scope | 附表寫「須參加筆試之考生」 | 保留「全部」（載入時以 scope=全部 與 schedule.csv 比對），note 補上原文 |
| ncu scope | 無筆試的系所組沒有准考證（text/ncu.txt:973） | 保留「全部」，note 已有原文。清單內 ncu 只有口試，規則 3 用口試日 |
| cycu start | 日程表寫「轉帳成功 30 分鐘後」可列印，Q2 與步驟 5 寫 1/15 09:00 | 保留 1/15 09:00，note 已寫兩處不一致 |
| ntunhs start | 10:00 只見於日程表的「報考資格審查公告」 | 保留，note 已寫 |
| ncue end_text | 原本寫成兩處引文的說明 | 改：end_text 只放日程表原文「116.03.26(五)晚上12時」，本文寫法移到 note |
| ntpu evidence | 漏了 889 行 | 改：886–889 |
| 多列 evidence | 第二段行號缺 `text/<code>.txt:` 前綴 | 改：補齊 |

## 不收的
- nhu、fgu：簡章沒有准考證列印期間。nhu 只在試場規則提到准考證；fgu 憑國民身分證入場（text/fgu.txt:63）。
- cgu「准考證號查詢」2/22 09:00 起（text/cgu.txt:193）：只是查詢，不是列印期間，不另成一列。

## 留給之後處理
- fju 取消應考證、憑身分證入場，2/1 起只是查詢應考號碼；tku、ntue 也只是查詢應試號碼或應考資訊。待辦清單仍寫「列印准考證」。這不在本規格範圍內，待使用者決定是否另立規格。
