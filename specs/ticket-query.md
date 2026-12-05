# 只查詢應考號碼的學校

狀態：approved｜前綴：QUERY｜對應程式：`site/src/lib/progress.ts` 的 `tasksOf`、`site/src/lib/model.ts` 的 `upcomingEvents`／`ticketHint`、`site/src/lib/ics.ts`、`site/src/lib/load.ts`、`site/src/pages/s/[code].astro`

## 問題
輔大這次取消應考證，考生憑國民身分證入場；淡江和北教大也只開放上網查詢號碼與考場，沒有要列印的准考證。網站卻對這三所都寫「列印准考證」，考生可能白找一張不存在的證件，或以為漏了步驟。

## 範圍
- 做：
  - 在 `data/ticket_windows.csv` 記下每校是要列印准考證，還是只查詢號碼
  - 只查詢的學校，待辦清單、首頁、ICS、系所頁都改稱「查詢應考號碼」，並提醒帶身分證件正本
- 不做：
  - 改變這一步的期間（沿用 `specs/ticket-window.md` 的規則）
  - 改勾選鍵或 ICS UID：已勾選的紀錄照舊
  - 應試卡的「准考證號」欄位名稱
  - 北護、台聯大：北護看起來會寄紙本、台聯大要自行列印（只是「非應試必要文件」），都維持「列印准考證」

## 資料
資料工作：`data/ticket_windows.csv` 加欄位 `form`，照 `.claude/rules/data.md` 處理（標記 → 獨立核對 → 補進 `data/ticket_windows_audit_<日期>.md`）。

| 值 | 意思 |
|---|---|
| `print` | 簡章要考生自行列印、下載或領取准考證（含寄紙本） |
| `query` | 簡章只寫查詢應考號碼、試場，沒有要列印的准考證，或明寫取消准考證 |

- 預期 `query`：fju（`text/fju.txt:411`，取消應考證見 `:77`、`:145`）、tku（`text/tku.txt:448–449`）、ntue（`text/ntue.txt:356`）。其餘逐校核對後決定。
- 看不出是哪一種的，標 `print`（維持現狀），並寫進核對紀錄。
- `load.ts` 的 zod 驗證加上 `form`；`TicketWindow` 加 `form`；`README.md` 補說明。

## 規則
- 一列准考證對應到的 `ticket_windows.csv` 列（同校、同 `start`、`end`）`form` 為 `query` 時：
  - 待辦清單標題：「查詢應考號碼」（取代「列印准考證」）
  - 提示：「簡章未要求列印准考證，記下號碼與試場，帶身分證件正本應試」。期間的提醒改成「考試前查好」，取代「考試前印好」。
  - 首頁（`upcomingEvents`）標籤：「查詢應考號碼」
  - ICS 標題：「【查詢應考號碼】<校> 碩士班」，說明欄同上提示；UID 不變
  - 系所頁：項目名稱「查詢應考號碼」，不顯示「請在考試前印好」與「不寄紙本，請自行列印」，改顯示提示文字
- 找不到對應列，或 `form` 為 `print`：維持現狀。
- 期間、勾選鍵（`${c}|admission_ticket|i`）、「前往系統」連結都不變。

## 驗收條件
- QUERY-01 輔大的待辦清單沒有「列印准考證」，有「查詢應考號碼」，勾選鍵仍是 `fju|admission_ticket|0`。
- QUERY-02 淡江的提示寫「考試前查好」並提到帶身分證件，不寫「考試前印好」。
- QUERY-03 臺大仍是「列印准考證」。
- QUERY-04 首頁在 2/5 列出輔大「查詢應考號碼」。
- QUERY-05 ICS 的輔大事件標題為「【查詢應考號碼】輔大 碩士班」，UID 與改版前相同。
- QUERY-06 輔大系所頁顯示「查詢應考號碼」，不出現「請自行列印」或「考試前印好」。
- QUERY-07 `ticket_windows.csv` 的 `form` 只能是 `print` 或 `query`，否則建置失敗。
- TICKET-01～10 保持通過。

## 呈現
待辦清單、/plan 整季總覽的標籤、首頁「接下來」、ICS、系所頁「准考證、試場與放榜後」。

## 未決
無。
