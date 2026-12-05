---
paths:
  - "site/src/lib/**"
  - "site/tests/**"
  - "site/functions/**"
---
# 程式與測試規則

- `src/lib/*.ts` 盡量寫成純函式，「現在時間」由參數傳入，不在函式裡直接 `new Date()`。localStorage 只能在 `store.ts` 讀寫。
- 每個檔案頂端有註解說明規則。如果改了規則，要一起改註解和對應的 `specs/*.md`。
- 測試名稱開頭放驗收條件編號：`it('OFFER-02 flags a school …')`。一個測試可以涵蓋多個編號：`it('STATUS-01 STATUS-02 …')`。
- 兩種測試都要有：
  - 用小型假資料測邏輯
  - 用 `load()` 讀真實 CSV 測真實案例，例如「1/26 師大諮商撞中原臨床」
- 時區：測試要在 `TZ=America/New_York` 下也通過。截止時間用台灣時間判斷。
- 改了 `ics.ts`，要確認 UID 不含日期，日期更正後 UID 仍保持不變。
