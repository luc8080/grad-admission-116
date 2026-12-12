# 功能規格

每一份規格描述一個功能「應該怎麼運作」，並列出帶編號的驗收條件。測試名稱開頭會放上對應的編號，例如 `it('OFFER-02 …')`。用 `grep -rn OFFER-02 site/tests site/e2e` 就能找到驗證某條規則的測試。

規則有變更時，先改規格，再改程式（例如第 7 輪把「同校同科同時段」從不算撞期改成算撞期）。

| slug | 狀態 | 前綴 | 對應程式 |
|---|---|---|---|
| [clash](clash.md) | done（補寫） | CLASH | `site/src/lib/model.ts`：`clashes`、`overlaps`、`SHARED_OK`、`ivClashes` |
| [offers](offers.md) | done（補寫） | OFFER | `site/src/lib/offers.ts` |
| [status](status.md) | done（補寫） | STATUS | `site/src/lib/store.ts` 的 `STATUSES`、`site/src/lib/progress.ts` 的 `cutAfter`／`fitsStatus`／`tasksOf` |
| [ics](ics.md) | done（補寫） | ICS | `site/src/lib/ics.ts`、`site/functions/ics.ts` |
| [waitlist-enrolment](waitlist-enrolment.md) | done | WAIT | `site/src/lib/waitlist.ts`（新）、`progress.ts` 的 `tasksOf`、`ics.ts`、`load.ts` |
| [ticket-window](ticket-window.md) | done | TICKET | `progress.ts` 的 `tasksOf`／`endsAt`、`model.ts` 的 `upcomingEvents`、`ics.ts`、`load.ts` |
| [ticket-query](ticket-query.md) | done | QUERY | `progress.ts` 的 `tasksOf`、`model.ts` 的 `upcomingEvents`／`ticketHint`、`ics.ts`、`load.ts`、`s/[code].astro` |
| [step-links](step-links.md) | done | LINK | `modes.ts`（新）、`Plan.tsx` 的 `linkOf`、`progress.ts` 的 `tasksOf`、`load.ts` |
| [plan-phase](plan-phase.md) | done | PLAN | `Plan.tsx`、`model.ts` 的 `listPhase`／`foldedOf`、`store.ts`（`ga116.subscribed`） |
| [undo-toast](undo-toast.md) | done | TOAST | `toast.ts`（新）、`Toast.tsx`（新）、`Base.astro`、`store.ts` 的 `toggleKey`、`Plan.tsx` |
| [add-flow](add-flow.md) | done | ADD | `AddButton.tsx`、`s/[code].astro`、`p/[k].astro`、`Subjects.tsx`、`Compare.tsx`、`List.tsx` |
| [nav-copy](nav-copy.md) | done | NAV | `SubNav.astro`（新）、`Base.astro`、`list`／`subjects`／`compare`／`guide`／`careers.astro`、`Home.tsx`、`Plan.tsx`、`AddButton.tsx`、`p/[k].astro` |
| [exam-site](exam-site.md) | done | SITE | `model.ts` 的 `siteText`／`siteBase`／`siteNote`、`load.ts` 的 `siteRowError`、`p/[k].astro`、`Plan.tsx` |
| [english](english.md) | done | ENG | `english.ts`（新）、`english.astro`（新）、`subjects.astro`、`p/[k].astro` |
| [english-trends](english-trends.md) | done | TREND | `english.ts` 的 `weightCharts`／`trendsOf`、`english.astro` |
| [home-phase](home-phase.md) | done | HOME | `model.ts` 的 `phaseOf`／`unpubNote`、`Home.tsx`、`load.ts` 的 `UNPUBLISHED` |

狀態：`draft`（訪談中或待核准）→ `approved`（可以開始實作）→ `done`（已上線，而且 `/verify-spec` 全數通過）。

## 範本

```markdown
# <功能名稱>

狀態：draft｜前綴：XXX｜對應程式：`site/src/lib/…`

## 問題
誰在什麼情境下遇到什麼困難（一兩句）。

## 範圍
- 做：…
- 不做：…（spec-reviewer 會用這一節判斷改動有沒有超出範圍）

## 資料
需要的 CSV 欄位、來源簡章與行號證據。還沒有的資料列為「資料工作」，照 `.claude/rules/data.md` 的流程處理。

## 規則
用條列寫判斷邏輯，以及遇到衝突時的優先順序。

## 驗收條件
- XXX-01 <一句可判定的行為>。例：<學校>、<日期>（`text/xxx.txt:行號`）
- XXX-02 …

## 呈現
出現在哪裡（/plan 區塊、待辦清單、ICS、系所頁），文字怎麼寫。

## 未決
還沒解決的問題。規格核准前要清空。
```
