# 報名、繳費、上傳截止：獨立核對（2026-12-06）

範圍：schedule.csv 中 event 為 registration、payment、document_upload 的 75 列（31 校）。2026-12-04 的 Codex 核對（new_data_audit_codex_2026-12-04.md）只涵蓋 cgu、fgu、mcu、ndhu、ntu，其餘 26 校這三類截止從未獨立核對。來源為各校簡章文字檔（text/，不入庫）。

## 流程
1. 核對：兩個 subagent 分組（A：ccu cycu fju nccu nchu ncku ncnu ncu ncue ncyu nhu nknu nptu；B：其餘 18 校），只拿 CSV 與原文，不看先前紀錄，逐列查日期、時刻、事件類型、附註，並找出簡章有寫但 CSV 沒有的截止。
2. 複查：主線回到下列行號逐一確認後才修改。

## 修改
| 列 | 原本 | 原文 | 修改 |
|---|---|---|---|
| fju payment | 空白 → 12/28（整天） | fju.txt:318–322、382–383「12 月 28 日下午 10 時止」；327 郵局臨櫃當日 15:00 前；日程表 75 只寫日期 | 12/15 10:00 → 12/28 22:00，附註寫郵局 15:00 |
| fju document_upload | 附註「與網路報名同期」 | fju.txt:346–349、408–410 系所規定紙本者截止日前寄送（郵戳為憑） | 補附註 |
| ncue document_upload | 附註寫同等學力資料郵戳為憑 | ncue.txt:172 日程表「郵戳為憑」；509「須於報名截止前…寄（送）達」 | 簡章前後不一，附註寫明兩種說法並建議提早寄 |
| ncu document_upload | 起始空白 | ncu.txt:674「11 月 17 日上午 9:00 至 11 月 26 日下午 5:00」 | 補起始 |
| nknu document_upload | 只有日期 | nknu.txt:408「12 月 07 日 9 時起至 12 月 31 日 23 時 59 分止」 | 補時刻 |
| nthu registration | 只有日期 | nthu.txt:442「11 月 24 日上午 10 時至 12 月 1 日下午 5 時止」 | 補時刻 |
| nthu document_upload（資格） | 起始無時刻 | nthu.txt:442 | 補 10:00；截止 17:00 維持（線上上傳與送達；郵寄郵戳當日已寫在附註） |
| nthu document_upload（系所） | 空白 → 12/11 23:59 | nthu.txt:51「23:59 前」；650「12 月 11 日 23 時前」 | 簡章前後不一，取較早的 23:00，附註寫明；起始補 11/24 10:00 |
| ntunhs document_upload（無筆試） | 起始空白 | ntunhs.txt:309「115年12月01日起至116年01月11日止」 | 補起始 |
| ntunhs document_upload（有筆試） | 3/2 12:00 | ntunhs.txt:80–81 日程表 12:00；466–468 正文 3/2 前郵寄郵戳為憑 | 維持 12:00（簡報上傳 12:00 無疑義），附註寫明兩種說法 |
| ntust document_upload | 起始空白 | ntust.txt:185「11 月 27 日上午 9:00 起」 | 補起始 |
| tcu payment | 附註空白 | tcu.txt:177–179 跨行通匯「中午 12:00 前止」；日程表 26–27 合併寫 15:30 | 附註寫明通匯 12:00 |
| mcu payment | 沒有這一列 | mcu.txt:135–141 繳費期限 1/6～2/23，ATM「僅開放至截止日下午 3：30 之前」 | 新增 1/6 → 2/23 15:30，附註寫超商與臨櫃 |
| mcu document_upload | 起始無時刻 | mcu.txt:206「116 年 1 月 6 日 9:00 起」 | 補 09:00 |
| fgu registration | 附註未提紙本 | fgu.txt:903–904 紙本報名至 2/23（郵戳為憑） | 補附註 |
| candidate_steps.csv nccu | 沒有境外學歷寄件 | nccu.txt:550–554 境外學歷聲明書「115 年 12 月 8 日前，以郵戳為憑」 | 新增條件式步驟（只在系所頁顯示） |

## 核對意見但不改的
- cycu 1/5 同等學力、ncyu 12/23、nptu 12/24：candidate_steps.csv 已有。
- nchu 境外學歷、nchu／ntpu／ust 的其他截止：這幾校不在心理類系所清單，網站不使用。
- ndhu payment 是「索取繳費帳號」截止（ndhu.txt:274），附註已寫，簡章沒有另訂繳費截止。
- tku document_upload 2/18 16:00：日程表 66 與正文 321 一致；249「於報名期限內上傳」較含糊，維持。
- 非心理類系所的截止（清大台北政經學院、北教大音樂系、北市大競技所、北大第二梯次面試費）不收。
- ntu、ndhu 口試／複試報名費沒有固定日期（口試前一天、複試前），不收。
