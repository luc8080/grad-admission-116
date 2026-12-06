# 剩餘資料獨立核對紀錄（2026-12-06）

- 範圍：先前沒有逐列獨立核對過的資料。
  - `careers/licensing_exam.csv` 36 列、`careers/practitioners.csv` 66 列
  - `schedule.csv` 中 written_exam、other、brochure_release、waitlist_deadline 117 列
  - `key_dates.csv` 31 列、`schools.csv` 31 列
- 處理方式：兩個 Codex（`codex exec -s read-only`）平行核對，只拿 CSV 與本機官方原檔（`text/<code>.txt`、`raw/downloads/careers_*`），要它不採信 note 欄、自行判定。標出的列由主線回原文確認。
- 這次沒查（需要連網或無法重現）：`careers/openings.csv`（API 當日快照）、`careers/outcome_links_*.csv`（網址狀態）。

## 結果

| 檔案 | OK | WRONG | UNCLEAR |
|---|---|---|---|
| careers/licensing_exam.csv + practitioners.csv | 102 | 0 | 0 |
| schedule.csv（上述事件） | 94 | 4 | 19 |
| key_dates.csv | 22 | 6 | 3 |
| schools.csv | 2 | 1 | 28 |

## 不一致處與判定

### schedule.csv

| 列 | Codex | 判定 |
|---|---|---|
| 149 ntust、356／362 ntcu | WRONG：原文 24:00，CSV 23:59 | 不改。全資料一律用 23:59 表示當天結束（同 ntu 12/8「晚上12時」） |
| 164 ust 筆試 1/31 | UNCLEAR：簡章寫 1/30 或 1/31 擇一 | 不改。依 2026-11-19 台聯大公告定為 1/31，附註已寫明 |
| 279 ncue 公告面試時段 | WRONG：原文是「3/2 17:00 前」公告，不是 17:00 開始 | 不改。這類事件網站不讀；語意差異已記錄 |
| 19 列備取遞補截止 | UNCLEAR：原文只寫「開學日／開始上課日」 | 刻意留白，附註保留原文說法，不推測日期 |
| 309 nknu 簡章公告 | UNCLEAR：原文「即日起」 | 刻意留白 |

### key_dates.csv（網站不讀，只用於 grad-admission-116.xlsx）

| 列 | Codex | 判定 |
|---|---|---|
| 9 ccu final_results | WRONG：漏了「僅有筆試系所 3/12」 | 成立，已改。心理系碩士班（只考筆試）正是 3/12；網站用的 psych_programs.csv 已正確 |
| 30 cgu written_results 3/11 | WRONG：一般面試時間表 2/24 | 不改。3/11 是職能治療學系行為科學碩士班臨床心理組的公告日，正是本站收錄的組 |
| 3 nycu、12 ust、25 nptu、28 tcu | WRONG：初試結果欄寫法不完整或寫「無」 | 不改。這些是全校總表或單階段系所的成績單日期，key_dates 的「初試放榜」欄不收；系所層級以 psych_programs.csv 為準 |
| 13 tku、15 cycu、26 nhu | UNCLEAR | 同上，單階段 |

### schools.csv

| 列 | Codex | 判定 |
|---|---|---|
| 12 ust name_zh | WRONG：簡章寫「台灣聯合大學系統」 | 成立，已改為「台」。ust 沒有心理系所，網站不顯示 |
| 28 列 name_en／簡稱 | UNCLEAR：簡章沒有英文校名或簡稱 | 預期中。英文校名與簡稱不是從簡章抽取的，屬一般用法 |

## careers/salary.csv（同日補做）

- 來源：勞動部《職類別薪資調查報告》112、113、114 年 PDF（https statdb.mol.gov.tw，存於 `raw/downloads/careers_mol_svy{12,13,14}/`，不進 repo）。
- 處理方式：一個 general-purpose subagent 只拿 CSV 與三份 PDF，不採信 note，逐列找表 3（工業及服務業）與表 18（醫療保健及社會工作服務業）的儲存格。113、114 年 PDF 文字層錯位，改為轉圖目視判讀；表 18 右頁沒有職類名稱，以列位置對應，並以「醫療保健業＋社會工作服務業＝總計」驗證（112：3,093＋1,735＝4,828；113：3,095＋1,904＝4,999；114：3,098＋1,954＝5,052）。
- 頁碼（PDF 實體頁）：表 3 本職類 112 p.29、113／114 p.31；表 18 總計欄 112 p.162、113／114 p.164，分業欄 112 p.163、113／114 p.165。
- year 欄：全年薪資所得為調查前一年，經常性薪資與月底受僱員工人數為調查年 7 月，CSV 全部一致。
- 結果：OK 36、WRONG 0、UNCLEAR 0。主線另以 114 年 p.165 圖檔目視複核「社工師、心理專業人員」列（3,098／45,282／65.7；1,954／46,406／63.1），相符。
