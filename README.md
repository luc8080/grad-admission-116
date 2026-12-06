# grad-admission-116

**116 學年度（2027 年入學）心理、諮商、臨床心理相關碩士班考試入學**的日程整理與查詢網站（非官方）。

- 網站：查各系所的報名、筆試、口試、放榜日期；把想考的系所加入清單，檢查跨校筆試撞期；分享清單、訂閱行事曆。
- 資料：31 所學校的全校日程，以及 62 個心理相關系所組的日期、名額、各科筆試時段。全部整理自各校官方招生簡章，並經程式比對原文與 Codex 交叉核對。

> 本專案非官方網站。日期、名額、考科請以各校最新公告為準。發現錯誤請[回報](../../issues/new?template=correction.yml)，並附上官方來源。

## 結構

```
data/      結構化資料（網站與 Excel 都從這裡產生）
           schools.csv：學校代碼 ↔ 中英文校名
           schedule.csv：各校完整日程（長格式 code,event,start,end,note；只有截止日的項目 start 留空）
           key_dates.csv：各校報名／筆試／筆試放榜／口試／口試放榜摘要
           psych_programs.csv：心理相關碩士班 62 組的名額、筆試、初試放榜、口試、放榜
           exam_timetable.csv：上述系所各科筆試時段
           exam_components.csv：各系所成績組成（筆試／口試／書面審查的權重、考科、門檻）
           program_requirements.csv：口試資格、應繳資料、推薦信、報名費、簡章頁碼
           admission_stats.csv：歷年報名、錄取人數（只收學校公布的統計表，不從榜單計算；見 SOURCES_admission_stats.md）
           past_papers.csv：各校官方考古題頁面（只放連結，不收錄試題；`url2`／`label2` 是同校另一個相關系所的考古題頁，有 `url2` 時用 `label` 寫明主連結是哪個系所）
           english_papers.csv：113–115 學年度英文筆試考古題的結構（台大英文(A)、(B) 都收）（每列一個大題：類型、題數、配分、作答方式；只記卷面印出的，不收題目；考卷只在本機 `raw/papers_en/`）
           english_trends.csv：英文出題趨勢的文字說法（跨校 `all` 或某校某卷 `code|卷名`），每句附考卷頁碼並經獨立核對
           program_eligibility.csv：跨考生與在職者規定（背景要求、補修、同等學力、在職生），每列附簡章行號
           school_links.csv：各校 116 學年度簡章的官方網頁（僅 *.edu.tw，附查證日期與頁面摘錄）
           waitlist_steps.csv：備取生遞補意願登記（register，附截止時間）、簡章明寫免登記（none）、遞補作業最後一天（last），每列附簡章行號；核對紀錄見 waitlist_steps_audit_*.md
           ticket_windows.csv：各校准考證列印期間（開放、簡章寫的結束時間與原文、是否寄紙本；form 為 print 要列印、query 只查詢應考號碼），每列附簡章行號；與 schedule.csv 的准考證列不一致時建置失敗；核對紀錄見 ticket_windows_audit_*.md
           step_modes.csv：成績複查（review）與錄取報到（enrol）的辦理方式：online、online+（線上之外另有必辦事項，寫在 extra）、offline，每列附簡章行號；核對紀錄見 step_modes_audit_*.md
           exam_sites.csv：各系所筆試考區（sites 以 | 分隔；choose 為 yes 時 lock 寫選定後何時不能更改：confirm／pay／submit／deadline；簡章沒寫怎麼選的為 unclear），每列附簡章行號；核對紀錄見 exam_sites_audit_*.md
           sources.md：補抓簡章的官方來源網址
           careers/：出路與執照頁的政府統計（只取 *.gov.tw、*.edu.tw，見 SOURCES_*.md）
             practitioners.csv：衛福部，臨床／諮商心理師執業人數（全國與各縣市）
             licensing_exam.csv：考選部，心理師考試到考、及格人數與及格率
             salary.csv：勞動部職類別薪資調查（職類「社工師、心理專業人員」，非僅心理師）
             openings.csv：台灣就業通開放資料的職缺數彙總（只存數量，不存職缺內容）
             outcome_links_*.csv：各校公開的畢業生流向頁面
           *_audit_*.md、corrections_check_*.md：核對紀錄（Codex 逐欄核對、各校更正公告檢查）
site/      網站（Astro + Preact，部署到 Cloudflare Pages）
scripts/   資料處理腳本（extract_text.sh、build_excel.py、build_ics.py）；watch.mjs 檢查新簡章、更正公告與失效連結（每週排程尚未啟用，目前手動執行）
calendar/  預先產生的行事曆 .ics（全部、諮商、臨床）
grad-admission-116.xlsx  彙整 Excel
```

各校簡章 PDF 與抽出的全文屬各校文件，不收錄在 repo。請到各校招生網站下載，補抓的來源列在 `data/sources.md`。

## 網站

```bash
cd site
npm install
npm run dev        # http://localhost:4321
npm test           # 單元測試：資料驗證、撞期判斷、行事曆產生、訂閱 API
npm run e2e        # 端對端測試（桌機與手機）
npm run build      # 產生 dist/
```

- 建置時讀 `../data/*.csv`，用 zod 檢查欄位格式，格式錯誤會直接讓建置失敗。
- 頁面：首頁 `/`、系所列表 `/list`、我的清單 `/plan`、關於與資料說明 `/about`，以及系所頁 `/p/<代碼>` 和學校頁 `/s/<學校>`。系所頁含 schema.org 結構化資料。
- 分享圖：`npm run build` 會用 Playwright（系統 Chrome）把 `/og/<代碼>` 截成 1200×630 PNG。
- 「我的清單」只存在瀏覽器的 localStorage，不需註冊、不蒐集個資。
  - 分享網址：`/plan?l=<代碼>-<代碼>`
  - 訂閱行事曆：`/ics?l=<代碼>-<代碼>`，由 `site/functions/ics.ts` 產生（Cloudflare Pages Function）。
- 系所代碼是「學校代碼＋系所名稱雜湊」，資料增減時，舊的分享網址不會失效。
- 支援 PWA：可以安裝到手機桌面，離線也能看。

部署：`SITE_URL=https://<網域> npm run deploy`（需先執行 `npx wrangler login`）。

## 資料說明

- 年份：簡章用民國年，115 = 2026，116 = 2027。
- 名額是一般生考試入學名額。簡章名額含甄試名額的，已扣除甄試名額（見各列 note）。
- 成大、市北的簡章含在職專班；中教大含博士班；台聯大是系統聯招。
- 東華：原本的簡章只是節錄，已改用官網全文。
- 台大、長庚、銘傳、佛光：簡章由官網補抓（見 `data/sources.md`）。
- 出路與執照：薪資數字是社工師與心理師合併的平均；台灣就業通的心理師職缺很少，網站不列出職缺數。不使用民間人力銀行資料。
- 尚未公告 116 簡章：高醫、東吳、中山醫、文化、亞洲、玄奘。

## 授權

程式碼採 MIT 授權。資料是從各校公開簡章整理出的事實資訊，引用時請註明出處，並提醒讀者以學校公告為準。
