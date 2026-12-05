# 備取生遞補意願登記：擷取與獨立核對（2026-12-05）

範圍：psych_programs.csv 列出的 27 校心理相關碩士班「考試入學」一般生，備取生必須辦理的遞補意願登記（register）、簡章明寫免登記（none）、遞補作業最後一天（last）。來源為各校 116 學年度簡章文字檔（text/，不入庫）。規格見 specs/waitlist-enrolment.md。

## 流程
1. 擷取：三組獨立擷取（A：nthu nycu nccu ntnu ncku ncu ccu；B：tku fju cycu ndhu ncnu ncyu ncue nknu ntue；C：utaipei ntcu nutn nptu nhu ntunhs tcu ntu cgu mcu fgu），每列回到簡章原文行號核對，enrollment_rules.csv、schedule.csv 只用來找位置（_parts/waitlist_[ABC].csv 與各組 notes）。nchu、ntpu、ntust、ust 在 psych_programs.csv 沒有系所，不收。
2. 核對：Codex（唯讀）只拿 CSV 與 text/*.txt，逐列開啟 evidence 行號，並逐校搜尋「備取」「遞補」「意願」找漏列。
   43 列：OK 37、WRONG 5、UNCLEAR 1；漏列建議 2 項。
3. 主線人工開啟原文確認 ntue 第一梯次（text/ntue.txt:37–45, 427–433）、ccu「預定」公告（text/ccu.txt:59–61, 83–85）、nccu 驗證對象（text/nccu.txt:944–967）、nutn 未載日期（text/nutn.txt:1658–1684）。

## 不一致處與判定
| 列 | 核對意見 | 判定 |
|---|---|---|
| ccu register ×2 | note 把「預定」3/25、4/27 公告寫成確定 | 改：note 補「預定」 |
| nccu register | note 寫「須辦理現場驗證始完成報到」，但驗證只給已報到正取生與經公告可遞補的備取生 | 改：note 寫明驗證對象。MBA 另行辦理，不在心理系所清單內，不影響 |
| ncue register | 生物學系兩班免網路登錄、另有 4/23 到場 | 不改：兩班不在 psych_programs.csv，「全部」只展開到清單內的系所 |
| ntu register | 原文「4 月 1 日 24 時止」，CSV 記 23:59 | 不改：保留 23:59（早一分鐘，對考生較保險，也避免顯示成 4/2 0:00），note 已寫原文 |
| nycu register（神經所乙組） | UNCLEAR：分則列出意願登記期限，但沒寫未登記的後果 | 保留：分則明列「至報到系統登錄就讀意願」與期限，屬必辦步驟；note 已寫「分則未明寫未登記意願之後果」 |
| 其他各列 note | 開頭的「原文：」 | 改：刪除前綴，內容不變 |

## 漏列建議
- ntue 第一梯次（3/5–3/11 17:30）：不收。原文明寫第一梯次是「除心理與諮商學系碩士班以外之碩士班」（text/ntue.txt:38–41），清單內 ntue 只有心諮系。
- nccu「接獲通知二日內回復遞補意願」（text/nccu.txt:1024–1025）：不收。沒有固定日期，屬被通知後才辦的步驟，規格不做。

## 原文不清楚而不收的
- nycu 教育研究所甲、乙組：分則只列正取生 4/16 報到，沒提備取生登記，前台顯示「簡章未載備取登記步驟」。
- ncu、tku、ndhu、ncnu、ncyu、nknu、ntcu、tcu、cgu、fgu、nhu、ntunhs：只有「公告遞補名單或個別通知後報到」，沒有意願登記步驟，也沒有明寫免登記；只收 last。
- fju「備取生報到」（甲類 3/18–3/23、乙類 4/19–4/21）：只給已公告遞補上的備取生，屬遞補後的報到，不收。
- ntue「接獲通知次日起 72 小時內登入系統完成遞補」：沒有固定日期，不收。

## 有規定但沒寫日期（規格 WAIT-12）
- nutn：「備取生請於各學系規定期限內完成網路報到意願登記，逾期取消遞補資格」（text/nutn.txt:1668–1671）。register 列 end 留空，前台寫「簡章未載日期，期限看學系公告」，不進待辦與行事曆。

## 結果
43 列：register 15（含 nutn 未載日期 1）、none 1、last 27（有日期 3：nccu 8/31、nhu 9/2、ntunhs 8/31）。
