#!/usr/bin/env python3
"""Build an iCalendar (.ics) file of key dates for psychology-related programs.

Usage:
  python3 scripts/build_ics.py                    # all programs -> calendar/psych-116.ics
  python3 scripts/build_ics.py --codes ntnu,nthu  # only these schools
  python3 scripts/build_ics.py --match 諮商       # only programs whose name contains 諮商
"""
import argparse
import csv
import hashlib
import re
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

FIELDS = [  # csv column, label
    ("written_exam", "筆試"),
    ("written_results", "筆試放榜/複試名單"),
    ("interview", "口試"),
    ("final_results", "放榜"),
]
DISCLAIMER = "資料整理自各校 116 學年度碩士班招生簡章，實際日期以各校最新公告為準。"


def read(name):
    with open(DATA / name, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def parse_span(value):
    """'2027-03-05' / '2027-03-11~2027-03-22' -> (date, date) or None."""
    ds = re.findall(r"\d{4}-\d{2}-\d{2}", value or "")
    if not ds:
        return None
    s = date.fromisoformat(ds[0])
    e = date.fromisoformat(ds[-1])
    return s, e


def esc(text):
    return (text.replace("\\", "\\\\").replace(";", "\\;")
            .replace(",", "\\,").replace("\n", "\\n"))


def fold(line):
    """Fold to 75 octets per RFC 5545."""
    out, cur = [], b""
    for ch in line:
        b = ch.encode("utf-8")
        if len(cur) + len(b) > 74:
            out.append(cur.decode("utf-8"))
            cur = b" " + b
        else:
            cur += b
    out.append(cur.decode("utf-8"))
    return "\r\n".join(out)


def vevent(summary, start, end, desc, category, alarm_days=None):
    uid = hashlib.sha1(f"{summary}|{start}|{end}".encode()).hexdigest()[:16]
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VEVENT",
        f"UID:{uid}@grad-admission-116",
        f"DTSTAMP:{stamp}",
        f"DTSTART;VALUE=DATE:{start:%Y%m%d}",
        f"DTEND;VALUE=DATE:{end + timedelta(days=1):%Y%m%d}",
        f"SUMMARY:{esc(summary)}",
        f"DESCRIPTION:{esc(desc)}",
        f"CATEGORIES:{esc(category)}",
        "TRANSP:TRANSPARENT",
    ]
    if alarm_days:
        lines += ["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{esc(summary)}",
                  f"TRIGGER:-P{alarm_days}D", "END:VALARM"]
    lines.append("END:VEVENT")
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--codes", help="comma-separated school codes")
    ap.add_argument("--match", help="substring of program name")
    ap.add_argument("-o", "--out", default=str(ROOT / "calendar" / "psych-116.ics"))
    args = ap.parse_args()

    progs = read("psych_programs.csv")
    if args.codes:
        keep = set(args.codes.split(","))
        progs = [p for p in progs if p["code"] in keep]
    if args.match:
        progs = [p for p in progs if args.match in p["program"]]
    schools = {r["code"]: r for r in read("schools.csv")}
    sched = read("schedule.csv")

    events = []
    # registration windows + deadline reminders (one per school)
    for code in dict.fromkeys(p["code"] for p in progs):
        name = schools[code]["name_zh_short"]
        plist = "\n".join(f"・{p['program']}" for p in progs if p["code"] == code)
        for r in sched:
            if r["code"] == code and r["event"] == "registration":
                span = parse_span(f"{r['start']} {r['end']}")
                if not span:
                    continue
                times = f"{r['start']} ～ {r['end']}"
                desc = f"網路報名：{times}\n{r['note']}\n\n相關系所：\n{plist}\n\n{DISCLAIMER}"
                events.append(vevent(f"【報名期間】{name} 碩士班", span[0], span[1], desc, "報名"))
                events.append(vevent(f"【報名截止】{name} 碩士班（{r['end'][11:] or '當日'}）",
                                     span[1], span[1], desc, "報名", alarm_days=3))

    # per-program dates, merged when the same school/type/date is shared
    groups = defaultdict(list)
    for p in progs:
        for col, label in FIELDS:
            span = parse_span(p[col])
            if span:
                groups[(p["code"], label, span)].append(p)
    for (code, label, (s, e)), ps in sorted(groups.items(), key=lambda kv: kv[0][2]):
        name = schools[code]["name_zh_short"]
        short = "、".join(p["program"] for p in ps)
        if len(short) > 40:
            short = f"{ps[0]['program']} 等 {len(ps)} 組"
        detail = "\n\n".join(f"・{p['program']}（名額 {p['quota'] or '未載明'}）\n  {p['note']}" for p in ps)
        desc = f"{detail}\n\n{DISCLAIMER}"
        alarm = 2 if label in ("筆試", "口試") else None
        events.append(vevent(f"【{label}】{name} {short}", s, e, desc, label, alarm_days=alarm))

    cal = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//grad-admission-116//psych//ZH-TW",
           "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
           "X-WR-CALNAME:116 心理相關碩士班考試", "X-WR-TIMEZONE:Asia/Taipei"]
    for ev in events:
        cal += ev
    cal.append("END:VCALENDAR")

    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\r\n".join(fold(l) for l in cal) + "\r\n", encoding="utf-8")
    n = sum(1 for l in cal if l == "BEGIN:VEVENT")
    print(f"wrote {out.relative_to(ROOT)}: {n} events, {len(progs)} programs")


if __name__ == "__main__":
    main()
