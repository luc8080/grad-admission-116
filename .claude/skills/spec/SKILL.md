---
name: spec
description: 先訪談需求，再寫出一份帶編號驗收條件的功能規格（specs/<slug>.md）。只寫規格，不寫程式。
argument-hint: <功能名稱或一句話需求>
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Write, Edit, AskUserQuestion, Agent
---
# /spec $ARGUMENTS

目標：為「$ARGUMENTS」寫一份規格，放在 `specs/<slug>.md`。這次**不改 `site/`、`data/` 底下的任何檔案**。

## 1. 先查現況（不必問使用者）
- 讀 `specs/README.md`，看有沒有相關的規格。如果有，就改那份規格，不要另開新的。
- 找出相關的 `site/src/lib/*.ts`（看檔案頂端的規則註解）、測試、`data/*.csv` 和核對紀錄。
- 確認需要的資料是否已經存在、有沒有附行號證據。缺資料的話，在規格裡列為「資料工作」，照 `.claude/rules/data.md` 的流程處理。

## 2. 訪談
用 AskUserQuestion 問清楚程式碼回答不了的事。每次 1–4 題，每題都附上建議的選項。主題包括：
- 這個功能要解決誰的什麼問題，在什麼情境下會用到
- 範圍內做什麼、明確不做什麼
- 邊界情況：資料缺漏、原文寫得不清楚、同校有多組、時區、使用者已標記的結果
- 要出現在哪裡：/plan 的哪個區塊、待辦清單、ICS、系所頁
問到你能寫出每一條驗收條件為止。不要自己替使用者決定產品取捨。

## 3. 寫規格
複製 `specs/README.md` 裡的範本。重點如下：
- 驗收條件的編號用大寫前綴加流水號（`WAIT-01`）。每條都要能用一個測試判定，最好附上一個真實資料的例子（學校、日期、簡章行號）。
- 「不做」要寫明，`spec-reviewer` 會用它判斷改動有沒有超出範圍。
- 狀態設為 `draft`，並在 `specs/README.md` 的索引表加上一列。

## 4. 結束
列出規格的路徑、驗收條件的數量，以及還沒解決的問題。告訴使用者下一步：核准規格後，開一個新的 session，用 plan mode 照規格實作。
