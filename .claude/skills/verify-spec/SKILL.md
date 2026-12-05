---
name: verify-spec
description: 逐條核對一份規格的驗收條件：跑型別檢查與全部測試，再請 spec-reviewer 確認每條都有對應的測試、並且通過，且改動沒有超出範圍。
argument-hint: <spec slug，例如 offers>
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Bash, Agent
---
# /verify-spec $ARGUMENTS

1. 讀 `specs/$ARGUMENTS.md`，列出所有驗收條件的編號。
2. 在 `site/` 依序執行下列指令，每一個都記下指令本身、exit code，以及失敗的摘要：
   - `npx astro check`
   - `npm test`
   - `TZ=America/New_York npm test`
   - 如果規格提到畫面或互動：`npm run e2e`
3. 對每個驗收條件編號執行 `grep -rn "<ID>" site/tests site/e2e`，找出對應的測試。
4. 用 Agent 呼叫 `spec-reviewer` subagent。交給它這三樣東西：規格路徑、`git diff`（或指定的 commit 範圍）、步驟 2 和 3 的結果。**不要附上你自己的判斷**。
5. 用表格回報：驗收條件編號｜對應的測試｜結果（通過／失敗／沒有測試）｜reviewer 的意見。接著列出超出範圍的改動，以及需要使用者決定的事項。
6. 全部通過，而且沒有超出範圍時，再建議把規格狀態改成 `done`。這一步由使用者確認。
