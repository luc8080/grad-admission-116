# 成績複查與錄取報到的辦理方式：擷取與獨立核對（2026-12-06）

範圍：psych_programs.csv 各校（27 校），「申請成績複查」（review）與「正取生錄取報到」（enrol）是不是在網路上辦。用途是決定待辦清單這兩步能不能給「前往系統」連結。來源為各校簡章文字檔（text/，不入庫）。規格見 specs/step-links.md。

## 流程
1. 擷取：兩組獨立擷取（A：nthu nycu nccu ntnu ncku ncu ccu tku fju cycu ndhu ncnu ncyu ncue；B：nknu ntue utaipei ntcu nutn nptu ntunhs tcu ntu cgu mcu nhu fgu）。score_review.csv、enrollment_rules.csv、action_links.csv 只用來找位置，每列都回到原文（_parts/modes_A.csv、_parts/modes_B.csv）。
2. 核對：另一個 subagent 只拿 CSV 與原文，逐列自行判定辦理方式，並比對各組分則與「全部」列有沒有矛盾。結果：54 列中 WRONG 0、UNCLEAR 1（_parts/modes_check.md）。

## 歸類原則
- 繳費方式（ATM、網銀、臨櫃）不影響歸類：ntcu、nptu 複查是線上申請，歸為 online，繳費方式寫在 note。
- 用 E-mail 寄申請書的（nycu、cgu 複查），以及先 E-mail 再寄紙本的（ntunhs 複查），都歸為 offline：辦理的地方不是網頁系統。
- 新生註冊時才繳驗正本，不算報到這一步（ntu 報到歸為 online）。但簡章總則明寫報到要繳正本的，歸為 online+（nycu 神經所乙組，nycu.txt:1049–1051）。

## 核對意見與判定
| 列 | 核對意見 | 判定 |
|---|---|---|
| nycu 神經所乙組 enrol | 線上登錄報到之後，核驗正本在「註冊報到時」，沒有日期；ntu 的同類情況歸為 online | 保留 online+：nycu 總則明寫報到時要繳學位證書正本。extra 補上「日期由系所通知」 |
| utaipei review | extra 沒寫期限 | 改：補上「截止日 12:00 前上傳匯票及掛號執據」 |
| ncue enrol 全部 | 總則寫 4/28～5/5，但輔諮、婚家分則訂 5/7，簡章本身前後不一 | 各組列照分則（5/7、4/28～4/29）。全部列的 extra 改為「依各系所訂定日期…（總則寫 4/28～5/5，部分系所另訂）」。清單內三組都有自己的列，所以全部列實際上用不到 |
| ntue enrol | 健康檢查表「於入學報到時繳交」，沒寫方式 | 保留 online，note 已寫 |

## 原文看不出而不收的
- enrol：nthu（只寫依錄取通知規定日期及方式，nthu.txt:857–861）、ncu（由各系所訂定並通知，ncu.txt:1129–1131）、tcu、nhu（只寫依通知報到）、mcu（方式 6/1 才公告）、nutn（意願登記之後向學籍成績組報到，方式未寫）。
- review：tku（總則寫在報名系統送出，tku.txt:1435；附錄申請書卻寫 E-mail 再郵寄正本，tku.txt:2783–2790，前後矛盾）。
- 這些組的複查或報到，網站維持不給連結。

## 結果
data/step_modes.csv 54 列。實際會出現連結的，要同時滿足 action_links.csv 有該校同種步驟的 system 網址（規格 LINK 規則 1～3）：複查有 ncu、nccu、ntnu、cycu、ntcu、nptu、utaipei；報到有 ntnu、ncku、tku、fju、cycu、ncue、nknu、ntue、ntcu、ntunhs、nycu 神經所乙組。
