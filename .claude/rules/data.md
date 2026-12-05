---
paths:
  - "data/**"
  - "scripts/**"
---
# 資料規則

- 每列資料都要能回溯到官方簡章：寫上 `evidence`（例如 `text/ncue.txt:812–815`）或頁碼，並記下查證日期。
- 新資料集的流程：
  1. 抽取
  2. 至少一次獨立核對：另開一個 subagent 或用 Codex，只給它原文和 CSV，不給先前的結論
  3. 寫核對紀錄 `data/<name>_audit_<YYYY-MM-DD>.md`
- 核對紀錄的格式參考 `data/enrollment_audit_2026-12-05.md`、`data/score_review_audit_2026-12-05.md`：開頭寫範圍與處理方式，列出不一致處和最後的判定。
- 原文寫得不清楚的列（例如 `ncyu` 初試成績複查）就不收，並在核對紀錄中寫明原因。不要用推測補上。
- 改了 CSV 的欄位，要同步更新 `site/src/lib/load.ts` 的 zod 驗證和 `README.md` 的資料表說明。
- `data/_parts/` 是中間產物，已被 gitignore。`raw/`、`text/` 永遠不進 repo。
