#!/usr/bin/env python3
"""Build grad-admission-116.xlsx from the CSVs in data/."""
import csv
import re
from datetime import datetime
from pathlib import Path

import xlsxwriter

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "grad-admission-116.xlsx"

ISO = re.compile(r"^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$")


def read(name):
    with open(DATA / name, encoding="utf-8") as f:
        return list(csv.DictReader(f))


wb = xlsxwriter.Workbook(OUT)
F = {
    "head": wb.add_format({"bold": True, "bg_color": "#1F4E78", "font_color": "white",
                           "border": 1, "text_wrap": True, "valign": "vcenter"}),
    "text": wb.add_format({"border": 1, "valign": "top"}),
    "wrap": wb.add_format({"border": 1, "valign": "top", "text_wrap": True}),
    "date": wb.add_format({"border": 1, "valign": "top", "num_format": "yyyy/m/d"}),
    "dt": wb.add_format({"border": 1, "valign": "top", "num_format": "yyyy/m/d hh:mm"}),
    "none": wb.add_format({"border": 1, "valign": "top", "font_color": "#999999"}),
    "warn": wb.add_format({"border": 1, "valign": "top", "bg_color": "#FCE4D6"}),
    "title": wb.add_format({"bold": True, "font_size": 13}),
    "bad": wb.add_format({"border": 1, "valign": "top", "bg_color": "#F8CBAD"}),
    "unc": wb.add_format({"border": 1, "valign": "top", "bg_color": "#FFF2CC"}),
}


def put(ws, r, c, v, wrap=False):
    if ISO.match(v or ""):
        fmt = "dt" if " " in v else "date"
        ws.write_datetime(r, c, datetime.fromisoformat(v), F[fmt])
    elif v in ("無", ""):
        ws.write(r, c, v, F["none"])
    elif v == "未載明":
        ws.write(r, c, v, F["warn"])
    else:
        ws.write(r, c, v, F["wrap" if wrap else "text"])


def sheet(name, headers, rows, keys, widths, wrap_cols=(), note=None):
    ws = wb.add_worksheet(name)
    start = 0
    if note:
        ws.write(0, 0, note, F["title"])
        start = 2
    for c, h in enumerate(headers):
        ws.write(start, c, h, F["head"])
        ws.set_column(c, c, widths[c])
    for r, row in enumerate(rows, start + 1):
        for c, k in enumerate(keys):
            put(ws, r, c, row.get(k, ""), wrap=c in wrap_cols)
    ws.freeze_panes(start + 1, 2)
    ws.autofilter(start, 0, start + len(rows), len(headers) - 1)
    return ws


schools = {r["code"]: r for r in read("schools.csv")}
key = {r["code"]: r for r in read("key_dates.csv")}

# 1. psychology programs
psy = read("psych_programs.csv")
for r in psy:
    r["registration"] = key[r["code"]]["registration"]
sheet("心理相關系所",
      ["學校", "系所組", "名額", "報名", "筆試", "筆試放榜/複試名單", "口試", "口試放榜(最終)", "備註", "代碼"],
      psy,
      ["school", "program", "quota", "registration", "written_exam", "written_results",
       "interview", "final_results", "note", "code"],
      [8, 40, 7, 22, 12, 16, 18, 14, 70, 8], wrap_cols=(1, 8),
      note="116 學年度 心理相關碩士班 考試入學時程（報名欄為全校共用；年份未註明者報名為 2026，其餘為 2027）")

# 2. per-school summary
ks = read("key_dates.csv")
sheet("各校總表",
      ["代碼", "學校", "報名", "筆試", "筆試放榜", "口試", "口試放榜"],
      ks, ["code", "school", "registration", "written_exam", "written_results", "interview", "final_results"],
      [8, 10, 26, 18, 32, 36, 32], wrap_cols=(4, 5, 6),
      note="31 校全校時程摘要（多梯次以「；」分隔）")

# 3. full schedule
EV = {"brochure_release": "簡章公告", "registration": "網路報名", "payment": "繳費",
      "document_upload": "資料上傳/寄件", "admission_ticket": "准考證", "exam_room_notice": "試場公告",
      "written_exam": "筆試", "interview": "口試/面試", "first_stage_results": "初試放榜",
      "results": "放榜", "score_review": "成績複查", "enrollment": "報到",
      "waitlist_deadline": "備取遞補截止", "other": "其他"}
sch = read("schedule.csv")
for r in sch:
    r["school"] = schools[r["code"]]["name_zh_short"]
    r["event_zh"] = EV.get(r["event"], r["event"])
sheet("完整日程",
      ["代碼", "學校", "項目", "開始", "結束/截止", "說明", "event"],
      sch, ["code", "school", "event_zh", "start", "end", "note", "event"],
      [8, 10, 14, 17, 17, 70, 18], wrap_cols=(5,))

# 4. school list
sheet("學校對照",
      ["代碼", "簡稱", "中文校名", "英文校名", "原始檔名"],
      list(schools.values()), ["code", "name_zh_short", "name_zh", "name_en", "original_file"],
      [9, 8, 22, 52, 16])

# 5. codex audit
audit_path = DATA / "psych_programs_audit_codex.md"
if audit_path.exists():
    lines = [l for l in audit_path.read_text(encoding="utf-8").splitlines()
             if l.count(",") >= 6 and not l.startswith("code,program,field")]
    audit = list(csv.reader(lines))
    ws = wb.add_worksheet("Codex核對")
    ws.write(0, 0, "Codex 逐欄核對結果（WRONG 項已於「心理相關系所」修正）", F["title"])
    hdr = ["代碼", "系所組", "欄位", "CSV 值", "原文值", "判定", "證據"]
    for c, (h, w) in enumerate(zip(hdr, [8, 36, 15, 16, 22, 10, 70])):
        ws.write(2, c, h, F["head"])
        ws.set_column(c, c, w)
    for r, row in enumerate(audit, 3):
        row = (row + [""] * 7)[:7]
        fmt = {"WRONG": "bad", "UNCLEAR": "unc"}.get(row[5], "text")
        for c, v in enumerate(row):
            ws.write(r, c, v, F[fmt] if c == 5 else F["wrap" if c in (1, 6) else "text"])
    ws.freeze_panes(3, 2)
    ws.autofilter(2, 0, 2 + len(audit), 6)

# 6. exam timetable
tt_path = DATA / "exam_timetable.csv"
if tt_path.exists():
    tt = read("exam_timetable.csv")
    sheet("筆試時段",
          ["代碼", "學校", "系所組", "日期", "開始", "結束", "科目", "來源"],
          tt, ["code", "school", "program", "date", "start", "end", "subject", "source"],
          [8, 8, 40, 11, 7, 7, 26, 40], wrap_cols=(2,),
          note="心理相關系所各科筆試時段（「時間表未載於簡章」者待各校另行公告）")

wb.close()
print(f"wrote {OUT.relative_to(ROOT)}")
