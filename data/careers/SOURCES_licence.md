# Sources: psychologist (心理師) practitioner and licensing-exam statistics

Retrieval date for every source below: **2026-12-04**.
Every number in `practitioners.csv` and `licensing_exam.csv` was read from an official government table: MOHW (衛生福利部統計處) or MOEX (考選部). Nothing was estimated, interpolated or taken from news or blogs.

---

## 1. `practitioners.csv` — practising (執業登記) clinical and counselling psychologists

- **Publisher:** 衛生福利部統計處 (Department of Statistics, Ministry of Health and Welfare)
- **Landing page (series):** 醫事機構服務量調查 — https://dep.mohw.gov.tw/DOS/lp-5099-113.html
  - Each year has its own page, for example 114年醫事機構服務量統計年報: https://dep.mohw.gov.tw/DOS/cp-5099-87296-113.html. The page says 更新日期 115-12-02.
- **Table used (each year's own annual report, .xlsx edition):** 「機構暨人員開(執)業場所執業醫事人員數─按縣市別分」. Its number differs by edition:

| Data year (年底) | Report | Table / sheet | File URL |
|---|---|---|---|
| 2015 (104) | 104年醫事機構服務量統計年報 | 表90 / sheet「90」 | https://www.mohw.gov.tw/dl-70477-ee758afd-f158-450d-bbd4-294b8c368300.html |
| 2016 (105) | 105年醫事機構現況及服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-70473-76357f91-3186-4717-82ad-f670e7a9c39e.html |
| 2017 (106) | 106年醫事機構服務量統計 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-70469-af390ce8-6afc-46b7-80d7-a39d9c73f6d8.html |
| 2018 (107) | 107年醫事機構服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-70465-50d81346-c80a-464a-9606-2809e54eacea.html |
| 2019 (108) | 108年醫事機構服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-70461-2b2761a0-e01a-4b29-b547-bc884c18e287.html |
| 2020 (109) | 109年醫事機構服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-70715-40f7e976-20b2-4941-bc72-77e87145a766.html |
| 2021 (110) | 110年醫事機構服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-78753-d7a2571a-fc83-4812-8f5f-a7ed9d9b5a60.html |
| 2022 (111) | 111年醫事機構服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-84409-a4cc747a-fd44-471d-a1b4-626f502fbb42.html |
| 2023 (112) | 112年醫事機構服務量統計年報 | 表90 / 「90」 | https://www.mohw.gov.tw/dl-89774-ae0755b2-7555-4cc2-a365-cc6650fe3202.html |
| 2024 (113) | 113年醫事機構服務量統計年報 | 表86 / 「86」 | https://www.mohw.gov.tw/dl-96137-a515e022-2c36-46ee-b8f5-7a0d263fefd1.html |
| 2025 (114) | 114年醫事機構服務量統計年報 | 表81 / 「81」 | https://www.mohw.gov.tw/dl-101451-edb3ead7-5658-4ec3-bdd8-38b891082abc.html |

- **Reference date / 資料時間:** year-end (民國 N 年底) for each report.
- **Coverage in the CSV:** national totals (`region=全國`, the table's 「總計」 row) for 2015–2025, which is 11 years. The per-county breakdown covers 22 counties and cities, for 2025 (114年底) only.
- **Definition:** the official statistics background note (統計資料背景說明) for 「機構執業醫事人員數及每萬人口執業醫事人員數」 is at https://www.stat.gov.tw/News_NoticeCalendar_Content.aspx?Ln=1&MetaI_D=39. It defines the statistical population as 「每年年底領有許可執照且有執業登記之醫事人員」, with data source 「衛生福利部醫事管理系統及調查資料」 and publication 《醫事機構服務量統計年報》.

### Caveats
1. **Series break in 2018.** From 107年 onward, every edition of the table carries the footnote 「自民國107年起非醫事機構之定義調整，擴大統計範圍」. The counselling-psychologist jump from 1,801 (2017) to 2,255 (2018) is partly caused by this scope change, so 2015–2017 are not strictly comparable with 2018 onward. Every 2018+ row carries this note in the CSV.
2. **Scope differs from the hospital/clinic-only table.** This table covers *all* 機構暨人員開(執)業場所: hospitals, clinics, 心理治療所/心理諮商所, other medical-affairs institutions and non-medical institutions. The same report's 表5「歷年醫療院所執業醫事人員數」 counts only hospitals and clinics and gives much smaller figures, for example 2025: 臨床 1,459 / 諮商 557. Do not mix the two series.
3. **Single source per year.** Each year's value comes from that year's own report, because this table is a single-year snapshot and no historical series of it exists. Later editions might have revised earlier figures, but the table design does not show revisions.
4. **County names.** Names are copied from the table with the typographic spaces removed (「新 北 市」 → 「新北市」). The CSV keeps the table's own county order. The 22 county values add up exactly to the 總計 row for both kinds (checked by script).
5. **Not covered.** Counts by county for years before 2025 exist in the same tables but were not extracted, because the task asked for the latest year only. Licence holders (發證人數, a different MOHW series) are not included.
6. **Translation note.** 執業登記人數 means registered practising psychologists at year-end, not the total number of licence holders (some licence holders do not practise).

---

## 2. `licensing_exam.csv` — 專技高考心理師 (臨床心理師／諮商心理師): applicants, attendees, passes

- **Publisher:** 考選部 (Ministry of Examination)
- **Landing page:** 考選統計 › 各種考試統計 — https://wwwc.moex.gov.tw/main/ExamReport/wFrmExamStatistics.aspx?menu_id=158. I searched it for 年度 104–115 with 考試名稱 「心理師」.
- **Table used:** within each exam's statistics file (PDF edition), the first table 「<考試全名>報考人數暨錄取或及格率按類科分」. The exact full title is stored in the CSV `table` column. Columns used: 報考人數總計, 到考人數總計, 錄取或及格人數總計, 總及格率 (%).
- **Files:** all are `https://wwwc.moex.gov.tw/main/ExamReport/wHandStatisticsFile.ashx?file_id=<id>`

| Year | Sitting | exam code | file_id (PDF) |
|---|---|---|---|
| 2015 (104) | 第一次 | 104030 | 310 |
| 2015 (104) | 第二次 | 104100 | 292 |
| 2016 (105) | 第一次 | 105030 | 248 |
| 2016 (105) | 第二次 | 105090 | 223 |
| 2017 (106) | 第一次 | 106030 | 164 |
| 2017 (106) | 第二次 | 106110 | 136 |
| 2018 (107) | 第一次 | 107030 | 78 |
| 2018 (107) | 第二次 | 107110 | 47 |
| 2019 (108) | 第一次 | 108020 | 1801 |
| 2019 (108) | 第二次 | 108110 | 1834 |
| 2020 (109) | 第一次 | 109030 | 1897 |
| 2020 (109) | 第二次 | 109110 | 1929 |
| 2021 (110) | 全年一次 | 110111 (listed as 「第二梯次」) | 2018 |
| 2022 (111) | 全年一次 | 111100 | 2125 |
| 2023 (112) | 全年一次 | 112100 | 2226 |
| 2024 (113) | 全年一次 | 113100 | 3336 |
| 2025 (114) | 全年一次 | 114100 | 3444 |
| 2026 (115) | 全年一次 | 115100 | 3547 |

- **Release date:** the files are not individually dated on the listing page. Each file is published after the exam's 榜示.
- **pass_rate:** copied exactly as printed (「總及格率」). For every row, the script confirmed that the printed rate equals 及格人數 ÷ 到考人數 × 100 to 2 decimals. No rate had to be computed.

### Caveats
1. **Two sittings per year through 2020, one per year from 2021.** For 104–109 the psychologist exam appears in both the 第一次 and 第二次 專技高考 statistics. For 110–115, the 考選部 listing shows psychologists in only one file per year: the 「110年／111年…專技高考心理師」 component reported together with that year's 第二次 專技高考 batch. None of the 第一次 files for 110–115 (checked in the listing for 2020–2026) contains 心理師. These rows are coded `sitting=全年一次`.
2. **Different exam groupings.** The psychologist exam is grouped with other exams, and the grouping changes from year to year. In 111 and 112 it was reported with 醫師/牙醫師/職能治療師 and similar exams. Only the 臨床心理師 / 諮商心理師 rows were used; group totals were not.
3. **110 (2021).** 考選部 lists two 「第二梯次」 files for 110年 (file_id 2018 and 2014). The psychologist rows are in file_id 2018. File 2014 covers 語言治療師／聽力師／中醫師第二階段 and repeats the psychologist figures only in a summary table, with identical values (229/194/151, 626/520/354).
4. **Extra column in 2020 and 2021.** The 109年第一次 and 110 tables include an extra 「錄取標準 60.00」 column. It was skipped when reading the figures; the note column says so.
5. **2026 (115).** The 115年 file is already published (exam held mid-2026) and is included. Any later 115年 sitting would not be in it, but no other 115年 file contains 心理師.
6. **Before 2015.** 103年 and earlier files exist (for example file_id 354 and 372) but were not extracted.

---

## 3. Verification (spot-checks, 2026-12-04)

The CSVs were generated by script from the downloaded official files. I then re-downloaded a **separate edition** of each source (the .ods version, not the .xlsx or .pdf the CSV was built from), read it independently, and compared values.

### practitioners.csv (checked against the .ods edition of the MOHW annual reports)
| Row | CSV value | Re-opened source | Result |
|---|---|---|---|
| 2025 全國 臨床心理師 / 諮商心理師 | 2368 / 4436 | 114年年報 .ods (dl-101450), table 81, 總計 | match |
| 2025 臺北市 臨床 / 諮商 | 539 / 1332 | same, 臺北市 row | match |
| 2025 花蓮縣 臨床 / 諮商 | 92 / 79 | same, 花蓮縣 row | match |
| 2025 連江縣 臨床 / 諮商 | 1 / 3 | same, 連江縣 row | match |
| 2024 全國 臨床 / 諮商 | 2187 / 4030 | 113年年報 .ods (dl-96136), table 86, 總計 | match |
| 2020 全國 臨床 / 諮商 | 1622 / 2718 | 109年年報 .ods (dl-70714), table 90, 總計 | match |
| 2025 county sum | 2368 / 4436 | sum of the 22 county rows equals the 總計 row | match |

### licensing_exam.csv (checked against the .ods edition of the MOEX statistics)
| Row | CSV (applicants, attendees, passed, rate) | Re-opened source | Result |
|---|---|---|---|
| 2025 全年一次 臨床心理師 | 265, 240, 200, 83.33 | file_id 3443 (.ods, 114100) | match |
| 2025 全年一次 諮商心理師 | 733, 648, 551, 85.03 | file_id 3443 | match |
| 2020 第一次 臨床心理師 | 128, 108, 66, 61.11 | file_id 1898 (.ods, 109030) | match |
| 2020 第一次 諮商心理師 | 377, 312, 86, 27.56 | file_id 1898 | match |
| 2022 全年一次 臨床心理師 | 204, 173, 125, 72.25 | file_id 2126 (.ods, 111100) | match |
| 2022 全年一次 諮商心理師 | 617, 518, 418, 80.69 | file_id 2126 | match |
| 2021 全年一次 臨床／諮商 | 229/194/151/77.84; 626/520/354/68.08 | file_id 2014 summary table (錄取人員基本統計表) | match |

Downloaded copies are kept under `raw/downloads/careers_*` (gitignored).
