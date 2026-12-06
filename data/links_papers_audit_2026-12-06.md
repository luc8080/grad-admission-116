# school_links.csv、past_papers.csv 獨立核對（2026-12-06）

方法：兩個獨立子代理逐列以 HTTPS（不略過 TLS）抓取頁面、引用原文比對；新增或改動的列再由主流程抽查 ncue、cgu、ntcu、nhu。

## school_links.csv（27 列）
- 25 列網址與證據文字相符，HTTP 200、無轉址。
- nutn：頁面是碩士班歷年簡章清單（含 116 考試、116 甄試、112–115），kind landing → office_index。
- nhu：頁面是全校招生考試日程，kind landing → office_index（簡章 PDF 封面為「116 學年度…碩士班招生簡章」）。
- 備註（未改）：ncu 頁面「下載」只回到列表；fju 連往 exam.fju.edu.tw 需 JavaScript 且憑證鏈不完整；ntue 對簡短 UA 會斷線；mcu 頁上簡章為 http 連結（https 同檔可開）。nycu、ncku、ntu、tku、cgu 為每年沿用網址，117 學年度要重查。

## past_papers.csv（27 列）
18 列相符，9 列更正：
- ntnu 100–115 → 88–115（96 以前為教育心理輔導研究所）。
- cycu 83–115 → 78–115（缺 111）。
- ncnu 91–115 → 91–95、101–115（96–100 僅博士班；壓縮檔 zip/7z，非每年一檔）。
- ncyu 93–115 → 101–115（100 以前只列科目無檔）。
- ncue：原網址伺服器錯誤；圖書館頁「自108年起圖書館不存考古題…已刪去所有舊資料…該項業務歸各系所辦公室自行處理」→ not_public，刪除「olis 仍有 100–107 PDF」。主流程抽查相符。
- ntcu 95–115 → 92–115，改用篩選網址 cate=44（「諮商與應用心理學系碩士班 目前共 24 筆」92–115），scope department。主流程抽查相符。
- nutn unverified → ok：首頁先選「碩士班考試」後，諮商與輔導學系碩士班 111–115 有「考古題下載」。
- nhu not_found → ok：https 機構典藏（圖書館 > 考古題，生死學系）85–115；生死教育與諮商組 99–103、107–115。主流程抽查 97–115 相關列相符。
- cgu not_found → ok：圖書館頁「放置本校近5年內碩士班入學考試題」，medicine114.html 列「職能治療學系行為科學碩士班(臨床心理學組) 心理學 114…110／心理學方法 114…110」。主流程抽查相符；115 尚未上架。

仍找不到：ccu、ndhu、tcu；nthu 試題不公開；nycu 一覽表為 Google 試算表（非 edu.tw）。
