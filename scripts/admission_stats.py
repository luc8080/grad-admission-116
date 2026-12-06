#!/usr/bin/env python3
"""Build data/admission_stats.csv from hand-transcribed official statistics.

Every figure below was transcribed from an official *.edu.tw statistics table
(never from 錄取名單/榜單). The PDFs live in raw/downloads/admstats_<code>/
(gitignored); `--verify DIR` re-reads the pdftotext output there and checks
that each row's numbers appear, in order, on the matching table line.

Usage:
    python3 -I scripts/admission_stats.py data/admission_stats.csv
    python3 -I scripts/admission_stats.py --verify raw/downloads
"""
import csv
import os
import re
import sys
import unicodedata
from urllib.parse import quote

FIELDS = ["code", "program", "year", "quota", "applicants", "admitted",
          "admit_rate", "min_score", "source_url", "table", "note"]


def u(url):
    """Percent-encode non-ASCII characters of a URL (keeps it clickable)."""
    return quote(url, safe=":/()%?=&,_-.~")


# ---------------------------------------------------------------- NTU
NTU_BASE = "https://www.aca.ntu.edu.tw/WebUPD/aca/LocalAdmissionClass/"
NTU_SRC = {
    111: ("111學年度碩士班招生錄取情況一覽表.pdf", "111學年度碩士班招生【第2梯次放榜】錄取情況一覽表", "rate_111.txt"),
    112: ("112學年度碩士班招生錄取情況一覽表.pdf", "112學年度碩士班招生【第2梯次放榜】錄取情況一覽表", "rate_112.txt"),
    113: ("113學年度碩士班招生錄取情況一覽表.pdf", "113學年度碩士班招生錄取情況一覽表", "rate_113.txt"),
    114: ("114學年度碩士班招生錄取情況一覽表(2).pdf", "114學年度碩士班招生錄取情況一覽表", "rate_114b.txt"),
    115: ("附件3_115學年度碩士班招生錄取情況一覽表.pdf", "115學年度碩士班招生錄取情況一覽表", "rate_115.txt"),
}
NTU_PROG = {
    "甲": ("心理學系碩士班一般心理學甲組", r"一般心理學甲組"),
    "乙": ("心理學系碩士班一般心理學乙組", r"一般心理學乙組"),
    "丙": ("心理學系碩士班一般心理學丙組", r"一般心理學丙組"),
    "臨": ("心理學系碩士班臨床心理學組", r"臨床心理學組"),
    "腦": ("腦與心智科學研究所碩士班", r"腦與心智科學研究所"),
}
# year, key, 報名, 簡章名額, 甄試流用後名額, 錄取, 錄取率, 最低錄取分數, 錄取情況
NTU = [
    (111, "甲", 19, 4, 4, 4, "21.05", "147.00", ""),
    (111, "乙", 32, 4, 4, 3, "9.38", "128.00", "缺額1"),
    (111, "丙", 43, 3, 3, 4, "9.30", "142.00", "流用1"),
    (111, "臨", 223, 7, 6, 6, "2.69", "181.20", ""),
    (111, "腦", 17, 4, 4, 4, "23.53", "84.63", ""),
    (112, "甲", 23, 4, 4, 4, "17.39", "206.00", ""),
    (112, "乙", 28, 4, 4, 4, "14.29", "152.00", ""),
    (112, "丙", 35, 3, 3, 3, "8.57", "144.00", ""),
    (112, "臨", 155, 7, 6, 6, "3.87", "180.10", ""),
    (112, "腦", 13, 4, 4, 4, "30.77", "83.65", ""),
    (113, "甲", 34, 4, 4, 5, "14.71", "147.00", "流用1"),
    (113, "乙", 35, 4, 4, 3, "8.57", "133.00", "缺額1"),
    (113, "丙", 38, 3, 3, 3, "7.89", "124.00", ""),
    (113, "臨", 174, 6, 6, 6, "3.45", "189.90", ""),
    (113, "腦", 10, 4, 4, 6, "60.00", "86.50", "同分2"),
    (114, "甲", 29, 4, 4, 4, "13.79", "141.00", ""),
    (114, "乙", 32, 4, 4, 4, "12.50", "133.50", ""),
    (114, "丙", 39, 3, 3, 3, "7.69", "155.00", ""),
    (114, "臨", 179, 6, 5, 5, "2.79", "186.45", ""),
    (114, "腦", 20, 4, 6, 8, "40.00", "85.00", "同分增2"),
    (115, "甲", 36, 4, 5, 5, "13.89", "163.50", ""),
    (115, "乙", 34, 4, 4, 4, "11.76", "121.50", ""),
    (115, "丙", 18, 3, 3, 3, "16.67", "141.00", ""),
    (115, "臨", 201, 6, 5, 5, "2.49", "168.00", ""),
    (115, "腦", 10, 4, 5, 5, "50.00", "84.80", ""),
]

# ---------------------------------------------------------------- NCCU
NCCU_SRC = {
    111: "/exam/111/stat/04_111碩士班招生情統計表.pdf",
    112: "/exam/112/stat/04_112碩士班招生情況統計表.pdf",
    113: "/exam/113/stat/04_113碩士班招生情況統計.pdf",
    114: "/exam/114/stat/04_114碩士班招生情況統計1141010(公告版)NEW.pdf",
    115: "/exam/115/stat/04_115碩士班招生情況統計_1150915.pdf",
}
NCCU_PROG = {
    "輔": ("輔導與諮商碩士學位學程", r"^1641 輔導與諮商碩士學位學程一般生"),
    "實": ("心理學系碩士班實驗與發展組", r"^8121 心理學系實驗與發展組一般生"),
    "社": ("心理學系碩士班社會與人格組", r"^8122 心理學系社會與人格組一般生"),
    "工": ("心理學系碩士班工業與組織組", r"^8123 心理學系工業與組織組一般生"),
    "臨": ("心理學系碩士班臨床組", r"^8124 心理學系臨床組一般生"),
}
# year, key, 簡章名額 (114+ only, else None), 招生名額(E/F), 報名(A), 正取(B), 錄取率
NCCU = [
    (111, "輔", None, 8, 132, 8, "6.06"),
    (111, "實", None, 6, 17, 6, "35.29"),
    (111, "社", None, 2, 20, 2, "10.00"),
    (111, "工", None, 3, 40, 3, "7.50"),
    (111, "臨", None, 4, 258, 4, "1.55"),
    (112, "輔", None, 8, 244, 8, "3.28"),
    (112, "實", None, 5, 14, 5, "35.71"),
    (112, "社", None, 2, 18, 2, "11.11"),
    (112, "工", None, 3, 23, 3, "13.04"),
    (112, "臨", None, 7, 184, 7, "3.80"),
    (113, "輔", None, 8, 208, 8, "3.85"),
    (113, "實", None, 4, 20, 4, "20.00"),
    (113, "社", None, 4, 17, 3, "17.65"),
    (113, "工", None, 3, 37, 4, "10.81"),
    (113, "臨", None, 6, 197, 6, "3.05"),
    (114, "輔", 8, 8, 243, 8, "3.29"),
    (114, "實", 4, 6, 16, 6, "37.50"),
    (114, "社", 2, 2, 22, 2, "9.09"),
    (114, "工", 3, 3, 34, 3, "8.82"),
    (114, "臨", 4, 4, 156, 4, "2.56"),
    (115, "輔", 8, 8, 219, 8, "3.65"),
    (115, "實", 4, 4, 23, 4, "17.39"),
    (115, "社", 2, 2, 15, 2, "13.33"),
    (115, "工", 3, 3, 21, 3, "14.29"),
    (115, "臨", 4, 4, 207, 4, "1.93"),
]

# ---------------------------------------------------------------- NTNU
NTNU_URL = {
    111: "https://www.aa.ntnu.edu.tw/uploads/bulletin_file/file/636c8833843f75649a4f544d/111%E5%AD%B8%E5%B9%B4%E5%BA%A6%E7%A2%A9%E5%A3%AB%E7%8F%AD%E6%8B%9B%E7%94%9F%E8%80%83%E8%A9%A6%E5%A0%B1%E5%90%8D%E4%BA%BA%E6%95%B8%E7%B5%B1%E8%A8%88%E8%A1%A8.pdf",
    112: "https://www.aa.ntnu.edu.tw/uploads/bulletin_file/file/6ac45b15843f75024e8a898a/112%E7%A2%A9-%E8%B3%87%E5%AF%A9%E5%90%88%E6%A0%BC%E4%BA%BA%E6%95%B8_%E5%85%AC%E5%91%8A%E7%94%A8_.pdf",
    113: "https://www.aa.ntnu.edu.tw/uploads/bulletin_file/file/6ac45ae7843f754d46b1bd83/113%E7%A2%A9-%E8%B3%87%E5%AF%A9%E5%90%88%E6%A0%BC%E4%BA%BA%E6%95%B8_%E5%85%AC%E5%91%8A%E7%94%A8_.pdf",
    114: "https://www.aa.ntnu.edu.tw/uploads/bulletin_file/file/6ac45aa5843f754d46b1bd45/114%E7%A2%A9-%E5%A0%B1%E8%80%83%E4%BA%BA%E6%95%B8%E7%B5%B1%E8%A8%88%E5%85%AC%E5%91%8A.pdf",
    115: "https://www.aa.ntnu.edu.tw/uploads/bulletin_file/file/6ac45a6b843f754d46b1bd25/115%E7%A2%A9-%E5%A0%B1%E8%80%83%E4%BA%BA%E6%95%B8%E7%B5%B1%E8%A8%88%E5%85%AC%E5%91%8A.pdf",
}
NTNU_EP = "教育心理與輔導學系碩士班教育心理學組"
NTNU_CO = "教育心理與輔導學系碩士班諮商心理學組"
NTNU_RC = "復健諮商與高齡福祉研究所碩士班(復健諮商組)"
# year, program, label regex in table, applicants, extra note
NTNU = [
    (111, NTNU_EP, r"^教育心理與輔導學系教育心理學組", 25, ""),
    (111, NTNU_CO, r"^教育心理與輔導學系諮商心理學組", 373, ""),
    (111, NTNU_RC, r"^復健諮商研究所", 6, "表列「復健諮商研究所」(改名前舊所名)，對應現行復健諮商組。"),
    (112, NTNU_EP, r"^教育心理與輔導學系教育心理學組", 25, ""),
    (112, NTNU_CO, r"^教育心理與輔導學系諮商心理學組", 246, ""),
    (112, NTNU_RC, r"^復健諮商研究所", 6, "表列「復健諮商研究所」(改名前舊所名)，對應現行復健諮商組。"),
    (113, NTNU_EP, r"^教育心理與輔導學系教育心理學組", 20, ""),
    (113, NTNU_CO, r"^教育心理與輔導學系諮商心理學組", 370, ""),
    (113, NTNU_RC, r"^復健諮商與高齡福祉研究所復健諮商組", 5, ""),
    (114, NTNU_EP, r"^教育心理與輔導學系教育心理學組", 25, ""),
    (114, NTNU_CO, r"^教育心理與輔導學系諮商心理學組", 354, ""),
    (114, NTNU_RC, r"^復健諮商與高齡福祉研究所復健諮商組", 1, ""),
    (115, NTNU_EP, r"^教育心理與輔導學系教育心理學組", 21, ""),
    (115, NTNU_CO, r"^教育心理與輔導學系諮商心理學組", 332, ""),
    (115, NTNU_RC, r"^復健諮商與高齡福祉研究所 ", 5,
     "115學年度該所不分組招生(115簡章：名額2，審查含復健諮商/高齡福祉)，表列「復健諮商與高齡福祉研究所」整所人數，含高齡福祉方向考生，非僅復健諮商組。"),
]

# ---------------------------------------------------------------- NDHU
NDHU_URL = {
    111: ("https://exam.ndhu.edu.tw/var/file/104/1104/img/4047/111mas_count.pdf", "c111.txt"),
    112: ("https://exam.ndhu.edu.tw/var/file/104/1104/img/4047/112mas_count.pdf", "c112.txt"),
    113: ("https://exam.ndhu.edu.tw/var/file/104/1104/img/4047/113mas_count.pdf", "c113.txt"),
    114: ("https://exam.ndhu.edu.tw/var/file/104/1104/attach/74/pta_146041_321093_66633.pdf", "c114.txt"),
    115: ("https://exam.ndhu.edu.tw/var/file/104/1104/attach/51/pta_150350_5111645_80171.pdf", "c115.txt"),
}
NDHU_P = ["諮商與臨床心理學系碩士班諮商心理學組",
          "諮商與臨床心理學系碩士班臨床心理學組",
          "諮商與臨床心理學系碩士班心理科學研究與應用組"]
# year: (甲, 乙, 丙) 一般生 counts; 在職生 all 0
NDHU = {111: (115, 62, 1), 112: (141, 63, 4), 113: (96, 55, 4), 114: (64, 43, 8), 115: (73, 38, 4)}
# 考試入學 一般生名額 per group (甲, 乙, 丙) from each year's brochure (r<year>.txt, 分則
# 「招生名額 一般生：N 名，在職生：0 名」). 113 brochure host resets the connection: left blank.
NDHU_QUOTA = {111: (6, 5, 3), 112: (6, 5, 3), 114: (6, 5, 3), 115: (6, 5, 3)}
NDHU_QUOTA_GROUP = ["諮商心理學組", "臨床心理學組", "心理科學研究與應用組"]
NDHU_REG = {111: "https://exam.ndhu.edu.tw/var/file/104/1104/img/4047/111mas_reg.pdf",
            112: "https://exam.ndhu.edu.tw/var/file/104/1104/img/4047/112mas_reg.pdf",
            114: "https://exam.ndhu.edu.tw/var/file/104/1104/attach/74/pta_146042_9960516_66633.pdf",
            115: "https://exam.ndhu.edu.tw/var/file/104/1104/attach/31/pta_151092_1455393_72399.pdf"}

# ---------------------------------------------------------------- NCNU
NCNU_SRC = {
    111: ("/var/file/55/1055/attach/63/pta_7506_495482_54608.pdf", "111學年度碩士班考試入學各系所報名人數統計表", "a111.txt", "111簡章名額(含碩甄回流)"),
    112: ("/var/file/55/1055/attach/7/pta_7284_7798904_49597.pdf", "112學年度碩士班入學考試報名人數統計表", "a112.txt", "112簡章名額(含碩甄回流)"),
    113: ("/var/file/55/1055/attach/19/pta_12220_9713507_31175.pdf", "國立暨南國際大113學年度碩士班入學考試各系所報名人數統計表", "a113.txt", "113招生名額(表頭未註明是否含碩甄回流)"),
    114: ("/var/file/55/1055/attach/51/pta_17216_110118_15697.pdf", "國立暨南國際大學114學年度碩士班入學考試各系所(學位學程)報名人數統計表", "a114.txt", "招生名額(表頭未註明是否含碩甄回流)"),
    115: ("/var/file/55/1055/attach/66/pta_23512_3406465_84705.pdf", "國立暨南國際大學115學年度碩士班入學考試各系所(學位學程)報名人數統計表", "a115.txt", "115簡章名額(含碩甄回流)"),
}
NCNU = {111: (14, 137), 112: (12, 121), 113: (10, 91), 114: (8, 140), 115: (9, 143)}

# ---------------------------------------------------------------- CCU
CCU_BASE = "https://exams.ccu.edu.tw/var/file/32/1032/img/1131/signup_no_gs{}.pdf"
CCU_TITLE = {
    111: "國立中正大學111學年度碩士班招生各系所報名人數統計表",
    112: "國立中正大學112學年度碩士班招生各系所報名人數統計表",
    113: "國立中正大學113學年度碩士班招生各系所報名人數統計表",
    114: "國立中正大學114學年度碩士班招生 - 報名人數一覽表",
    115: "國立中正大學115學年度碩士班招生 - 報名人數一覽表",
}
# year, program, regex, 一般生, 在職生, 小計, verify-tokens
CCU = [
    # 111 is a scanned image with no text layer: read by eye from a 150 dpi render on 2026-12-06, twice independently.
    (111, "心理學系碩士班", None, 33, 1, 34, [15, 1, 16, 18, 0, 18, 33, 1, 34]),
    (111, "心理學系臨床心理學碩士班", None, 220, 0, 220, [83, 0, 83, 137, 0, 137, 220, 0, 220]),
    (112, "心理學系碩士班", r"^心理學系 ", 26, 0, 26, [11, 0, 11, 15, 0, 15, 26, 0, 26]),
    (112, "心理學系臨床心理學碩士班", r"^心理學系臨床心理學", 173, 2, 175, [67, 1, 68, 106, 1, 107, 173, 2, 175]),
    (113, "心理學系碩士班", r"^心理學系 ", 29, 1, 30, [18, 0, 18, 11, 1, 12, 29, 1, 30]),
    (113, "心理學系臨床心理學碩士班", r"^心理學系臨床心理學", 195, 4, 199, [74, 1, 75, 121, 3, 124, 195, 4, 199]),
    (114, "心理學系碩士班", r"^\s*心理學系 ", 34, 2, 36, [11, 1, 23, 1, 36]),
    (114, "心理學系臨床心理學碩士班", r"^\s*心理學系臨床心理學", 231, 4, 235, [102, 1, 129, 3, 235]),
    (115, "心理學系碩士班", r"^\s*心理學系 ", 31, 3, 34, [14, 3, 17, 0, 34]),
    (115, "心理學系臨床心理學碩士班", r"^\s*心理學系臨床心理學", 237, 3, 240, [110, 3, 127, 0, 240]),
]

# ---------------------------------------------------------------- NTHU
NTHU_SRC = {
    111: ("342/561592382.pdf", "111學年度 碩士班考試入學合格人數統計表", "a_111.txt"),
    112: ("229204538.pdf", "一一二學年度 碩士班考試入學報名人數統計表", "a_112.txt"),
    113: ("342/390811088.pdf", "一一三學年度 碩士班考試入學報名人數統計表", "a_113.txt"),
    114: ("342/625051925.pdf", "一一四學年度 碩士班考試入學報名人數統計表", "a_114.txt"),
    115: ("342/648689657.pdf", "一一五學年度 碩士班考試入學報名人數統計表", "a_115.txt"),
}
NTHU_P = {"甲": "教育心理與諮商學系碩士班甲組(諮商心理組)",
          "乙": "教育心理與諮商學系碩士班乙組(基礎心理組)",
          "丙": "教育心理與諮商學系碩士班丙組(工商心理組)"}
# year, group, 一般生, 在職生 (None = blank cell), 小計
NTHU = [
    (111, "甲", 210, 9, 219), (111, "乙", 8, None, 8), (111, "丙", 27, None, 27),
    (112, "甲", 271, 5, 276), (112, "乙", 9, None, 9), (112, "丙", 19, None, 19),
    (113, "甲", 226, 2, 228), (113, "乙", 9, None, 9), (113, "丙", 23, None, 23),
    (114, "甲", 227, None, 227), (114, "乙", 9, None, 9), (114, "丙", 37, None, 37),
    (115, "甲", 296, None, 296), (115, "乙", 8, None, 8), (115, "丙", 27, None, 27),
]
# 考試入學名額 (一般生, 在職生) from the department's admissions table, second
# column of each year (first column is 甄試); cross-checked with each year's brochure.
NTHU_QUOTA_URL = "https://psy.site.nthu.edu.tw/p/412-1135-29.php"
NTHU_QUOTA_NAME = {"甲": "諮商心理組", "乙": "基礎心理組", "丙": "工商心理組"}
NTHU_QUOTA = {
    (111, "甲"): (8, 1), (111, "乙"): (2, None), (111, "丙"): (5, None),
    (112, "甲"): (8, 1), (112, "乙"): (2, None), (112, "丙"): (5, None),
    (113, "甲"): (8, 1), (113, "乙"): (3, None), (113, "丙"): (4, None),
    (114, "甲"): (9, None), (114, "乙"): (3, None), (114, "丙"): (4, None),
    (115, "甲"): (9, None), (115, "乙"): (3, None), (115, "丙"): (3, None),
}

# 考試入學 一般生名額 from each year's brochure 系所規定事項 (raw/downloads/quota_<code>_brochure/).
# (year, program) -> (quota, file, heading, column index on the 一般生 line, url key)
NTNU_B = "https://www.aa.ntnu.edu.tw/uploads/bulletin_file/file/"
NTNU_BURL = {
    "b112": NTNU_B + "636ca077843f7520d8ed92d2/112%E7%A2%A9%E5%A3%AB%E7%8F%AD%E6%8B%9B%E7%94%9F%E7%B0%A1%E7%AB%A0_%E5%85%AC%E5%91%8A%E7%89%88_.pdf",
    "b113_u": NTNU_B + "65444de4843f75b897b55df0/113%E7%A2%A9%E5%A3%AB%E7%8F%AD%E6%8B%9B%E7%94%9F%E7%B0%A1%E7%AB%A0_%E7%A2%A9%E7%94%84%E9%81%9E%E8%A3%9C%E7%BC%BA%E9%A1%8D%E6%B5%81%E7%94%A8%E7%89%88_.pdf",
    "b114_u": NTNU_B + "672443d2843f7539e77caf6b/114%E7%A2%A9%E5%A3%AB%E7%8F%AD%E6%8B%9B%E7%94%9F%E7%B0%A1%E7%AB%A0-%E7%A2%A9%E7%94%84%E9%81%9E%E8%A3%9C%E7%BC%BA%E9%A1%8D%E6%B5%81%E7%94%A8%E7%89%88.pdf",
    "b115": NTNU_B + "69040599843f7574b9cb90d3/115%E7%A2%A9%E5%A3%AB%E7%8F%AD%E6%8B%9B%E7%94%9F%E7%B0%A1%E7%AB%A0-%E5%85%AC%E5%91%8A%E7%89%881103%E4%BF%AE%E6%AD%A3.pdf",
}
NTNU_QUOTA = {}
for _y, _f in [(112, "b112"), (113, "b113_u"), (114, "b114_u"), (115, "b115")]:
    NTNU_QUOTA[(_y, NTNU_EP)] = (3, _f, "教育心理與輔導學系", 0)
    NTNU_QUOTA[(_y, NTNU_CO)] = (8, _f, "教育心理與輔導學系", 1)
NTNU_QUOTA[(112, NTNU_RC)] = (2, "b112", "復健諮商研究所", 0)
NTNU_QUOTA[(113, NTNU_RC)] = (1, "b113_u", "復健諮商與高齡福祉研究所", 0)
NTNU_QUOTA[(114, NTNU_RC)] = (1, "b114_u", "復健諮商與高齡福祉研究所", 0)
NTNU_QUOTA[(115, NTNU_RC)] = (2, "b115", "復健諮商與高齡福祉研究所", 0)
NTNU_QUOTA_EXTRA = {
    (112, NTNU_RC): "112簡章為整個復健諮商研究所(不分組)名額",
    (113, NTNU_RC): "復健諮商組1名(另高齡福祉組1名)",
    (114, NTNU_RC): "復健諮商組1名(另高齡福祉組1名)",
    (115, NTNU_RC): "115不分組，為整所名額；115碩士班考試招生名額流用情形表：復健諮商組碩甄缺額1名回流，整所招生名額3名",
}
# ccu: only the 115 brochure is still online (歷年簡章「僅供參考」版); 111-114 removed.
CCU_BURL = "https://exams.ccu.edu.tw/var/file/32/1032/img/1131/s1_115history.pdf"
CCU_QUOTA = {(115, "心理學系碩士班"): (7, 2), (115, "心理學系臨床心理學碩士班"): (5, 1)}

# ---------------------------------------------------------------- UTaipei
UTAIPEI_URL = "https://admission.utaipei.edu.tw/var/file/33/1033/img/1874/130147285.pdf"
UTAIPEI_TITLE = "臺北市立大學 115學年度 碩士班考試入學招生 報名人次"


def build():
    """Return list of (row_dict, verify_spec). verify_spec = (dir, txt, regex, tokens, window)."""
    out = []

    for (y, k, app, q, q2, adm, rate, mn, sit) in NTU:
        fn, title, txt = NTU_SRC[y]
        prog, rx = NTU_PROG[k]
        notes = ["一般生；正取錄取人數(不含備取)；錄取率與最低錄取分數為原表所印"]
        if q2 != q:
            notes.append(f"簡章名額{q}，甄試流用後招生名額{q2}")
        if sit:
            notes.append(f"錄取情況欄「{sit}」")
        if y in (111, 112, 113, 115):
            notes.append("表為第1、2梯次合併之最終版")
        if y == 114:
            notes.append("採含第2梯次之完整版(檔名(2))；另一份114檔僅含第一梯次、缺臨床組與腦心所")
        row = dict(code="ntu", program=prog, year=y, quota=q, applicants=app, admitted=adm,
                   admit_rate=rate, min_score=mn, source_url=u(NTU_BASE + fn), table=title,
                   note="；".join(notes))
        toks = [app, q, q2, adm] + ([rate + "%", mn] if y != 111 else [mn, rate + "%"])
        out.append((row, ("admstats_ntu", txt, r"^\s*\d{3}\s+.*" + rx, toks, 0)))

    for (y, k, qs, qe, app, adm, rate) in NCCU:
        prog, rx = NCCU_PROG[k]
        notes = ["一般生；admitted=正取人數(B)，不含備取遞補；錄取率為原表所印(正取/報名)；未公布最低錄取分數"]
        if qs is None:
            quota = qe
            notes.append("quota=表列「招生名額(E)」，依表註含碩甄流用及資訊領域外加/擴增名額，非簡章原始名額")
            toks = [qe, app, adm, rate + "%"]
        else:
            quota = qs
            notes.append(f"quota=簡章招生名額；含碩甄流用等之招生名額(F)={qe}")
            toks = [qs, qe, app, adm, rate + "%"] if qs != qe else [qs, qe, app, adm, rate + "%"]
        if y == 113 and k == "工":
            notes.append("原表正取4人多於招生名額3，照印")
        if y == 113 and k == "社":
            notes.append("原表正取3人少於招生名額4，照印")
        if y == 114 and k == "實":
            notes.append("碩甄流用名額2")
            toks = [4, 2, 6, app, adm, rate + "%"]
        row = dict(code="nccu", program=prog, year=y, quota=quota, applicants=app, admitted=adm,
                   admit_rate=rate, min_score="", source_url=u("https://aca.nccu.edu.tw" + NCCU_SRC[y]),
                   table=f"國立政治大學{y}學年度碩士班招生情況統計表", note="；".join(notes))
        out.append((row, ("admstats_nccu", f"stat_{y}.txt", rx, toks, 2)))

    for (y, prog, rx, app, extra) in NTNU:
        notes = ["一般生報考人數；僅報名統計，未公布名額/錄取"]
        if y in (112, 113):
            notes.append("檔名為「資審合格人數」，表頭為「報考人數統計」，人數應為通過資格審查者")
        if extra:
            notes.append(extra)
        q = ""
        if (y, prog) in NTNU_QUOTA:
            q, f, _, _ = NTNU_QUOTA[(y, prog)]
            notes[0] = notes[0].replace("未公布名額/錄取", "未公布錄取")
            notes.append(f"quota={y}簡章系所規定事項一般生招生名額({NTNU_BURL[f]})，無在職生名額；簡章名額未含甄試缺額回流")
            if f.endswith("_u"):
                notes.append("官網現存為碩甄遞補缺額流用版(原始公告版已撤下)，公告頁所列名額調整系所不含本系所")
            if (y, prog) in NTNU_QUOTA_EXTRA:
                notes.append(NTNU_QUOTA_EXTRA[(y, prog)])
        elif y == 111:
            notes.append("111簡章附件官網已撤下，名額未填")
        row = dict(code="ntnu", program=prog, year=y, quota=q, applicants=app, admitted="",
                   admit_rate="", min_score="", source_url=NTNU_URL[y],
                   table=f"國立臺灣師範大學{y}學年度碩士班考試報考人數統計", note="；".join(notes))
        out.append((row, ("admstats_ntnu", f"a_{y}.txt", rx, ["一般生", app], 0)))

    for y, vals in NDHU.items():
        url, txt = NDHU_URL[y]
        for i, prog in enumerate(NDHU_P):
            letter = "甲乙丙"[i]
            if y in (111, 112):  # added 2026-12-06: the table's own footnote plus that year's brochure (mas_reg.pdf)
                note = (f"一般生報名人數(在職生0)；表中該系欄位為[{letter}組]；表註「組別名稱若非為甲、乙、丙組者，則依當年度招生簡章出現之組別順序」，"
                        f"{y}簡章({y}mas_reg.pdf)分則順序為諮商心理學組、臨床心理學組、心理科學研究與應用組；僅報名統計")
            else:
                note = (f"一般生報名人數(在職生0)；表中該系欄位為[{letter}組]，依簡章組別排序對應"
                        "(114、115簡章分則已核對順序為諮商心理學組、臨床心理學組、心理科學研究與應用組)；僅報名統計")
            if y == 113:
                note += "；113簡章分則下載失敗(連線被重設)，組別對應依114/115順序推定；名額未填"
            q = ""
            if y in NDHU_QUOTA:
                q = NDHU_QUOTA[y][i]
                note += (f"；quota={y}簡章分則一般生招生名額({NDHU_REG[y]})，在職生0名；"
                         "簡章名額未含甄試缺額回流，考前可能另公告增額")
            row = dict(code="ndhu", program=prog, year=y, quota=q, applicants=vals[i], admitted="",
                       admit_rate="", min_score="", source_url=url,
                       table=f"國立東華大學{y}學年度碩士班、碩士學位學程暨碩士在職專班招生考試報名人數統計表",
                       note=note)
            out.append((row, ("admstats_ndhu", txt, r"^諮商與臨床心理學系碩士班", list(vals) + [sum(vals)], 0)))

    for y, (q, app) in NCNU.items():
        path, title, txt, qlabel = NCNU_SRC[y]
        row = dict(code="ncnu", program="諮商心理與人力資源發展學系輔導與諮商碩士班", year=y, quota=q,
                   applicants=app, admitted="", admit_rate="", min_score="",
                   source_url="https://admission.ncnu.edu.tw" + path, table=title,
                   note=f"一般生；quota=表列「{qlabel}」；僅報名統計，未公布錄取")
        out.append((row, ("admstats_ncnu", txt, r"輔導與諮商碩", [q, app], 3)))

    for (y, prog, rx, gen, job, tot, toks) in CCU:
        if y in (111, 112, 113):
            n = f"一般生報名人數(表列合計欄一般生)；另在職生{job}人，含在職生小計{tot}"
            if rx is None:
                n += f"；原檔為掃描影像無文字層，2026-12-06 依圖片人工判讀(嘉義{toks[0]}、臺北{toks[3]})並經第二次獨立判讀"
        else:
            n = f"一般生報名人數=嘉義+臺北考區一般生相加(表未印一般生合計)；另在職生{job}人，含在職生小計{tot}"
        q = ""
        if (y, prog) in CCU_QUOTA:
            q, qj = CCU_QUOTA[(y, prog)]
            n += "；在職生為同一碩士班之另一名額別；僅報名統計，未公布錄取"
            n += f"；quota={y}簡章一般生招生名額({CCU_BURL}，官網「歷年簡章 僅供參考」版)，另在職生名額{qj}名；簡章名額未含甄試缺額回流"
        else:
            n += "；在職生為同一碩士班之另一名額別；僅報名統計，未公布名額/錄取；當年簡章官網已下架，名額未填"
        row = dict(code="ccu", program=prog, year=y, quota=q, applicants=gen, admitted="",
                   admit_rate="", min_score="", source_url=CCU_BASE.format(y), table=CCU_TITLE[y], note=n)
        out.append((row, ("admstats_ccu", f"gs{y}.txt", rx, toks, 0) if rx else None))

    for (y, g, gen, job, tot) in NTHU:
        path, title, txt = NTHU_SRC[y]
        n = f"一般生；表列「心諮系 {g}組」"
        if job:
            n += f"；另在職生{job}人，小計{tot}"
        if y == 111:
            n += "；111年表為「合格人數」(資格審查合格)而非報名人數"
        q, qj = NTHU_QUOTA[(y, g)]
        n += f"；quota=心諮系網站考試入學招生資料一般生名額({NTHU_QUOTA_URL})，與當年簡章名額相同(簡章名額為暫列，考前可能另公告增額)"
        if qj:
            n += f"；另在職生名額{qj}名"
        n += "；統計表未公布錄取"
        row = dict(code="nthu", program=NTHU_P[g], year=y, quota=q, applicants=gen, admitted="",
                   admit_rate="", min_score="", source_url="https://adms.site.nthu.edu.tw/var/file/207/1207/img/" + path,
                   table=title, note=n)
        toks = [gen] + ([job] if job else []) + [tot]
        out.append((row, ("admstats_nthu", txt, r"^\d{4} 心諮系 " + {"甲": "甲", "乙": "(乙|㇠)", "丙": "丙"}[g] + "組", toks, 0)))

    for prog, app, rx in [("心理與諮商學系碩士班教育心理組", 7, r"^\s+教育心理組"),
                          ("心理與諮商學系碩士班諮商組", 263, r"^\s+諮商組")]:
        row = dict(code="utaipei", program=prog, year=115, quota="", applicants=app, admitted="",
                   admit_rate="", min_score="", source_url=UTAIPEI_URL, table=UTAIPEI_TITLE,
                   note="報名人次(通過報考資格審核)；僅115學年度可取得(114以前公告頁已下架)；僅報名統計")
        out.append((row, ("admstats_utaipei", "a115.txt", rx, [app], 0)))

    order = {c: i for i, c in enumerate(["ntu", "nccu", "ntnu", "nthu", "ccu", "ndhu", "ncnu", "utaipei"])}
    out.sort(key=lambda r: (order[r[0]["code"]], r[0]["program"], r[0]["year"]))
    return out


def num_tokens(line):
    return re.findall(r"\d+(?:\.\d+)?%?|一般生", line)


def verify(root):
    bad = 0
    for row, spec in build():
        if spec is None:
            print("SKIP (scanned, read by eye)", row["code"], row["year"], row["program"])
            continue
        d, txt, rx, toks, window = spec
        text = open(os.path.join(root, d, txt), encoding="utf-8").read()
        lines = unicodedata.normalize("NFKC", text).splitlines()  # PDFs use CJK compatibility ideographs
        hits = [i for i, l in enumerate(lines) if re.search(rx, l)]
        ok = False
        for i in hits:
            seg = " ".join(lines[i:i + 1 + window])
            seg = re.sub(r"^\s*\d{3,4}\s", " ", seg)  # drop leading row code
            got = num_tokens(seg)
            want = [str(t) for t in toks]
            it = iter(got)
            if all(w in it for w in want):
                ok = True
                break
        if not ok:
            bad += 1
            print("MISMATCH", row["code"], row["year"], row["program"], toks, "hits:", len(hits))
    bad += verify_nthu_quota(root)
    bad += verify_ndhu_quota(root)
    bad += verify_brochure_quota(root)
    print("verify:", "OK" if bad == 0 else f"{bad} mismatches")
    return bad


def verify_nthu_quota(root):
    """Each year block on the dept page: 甄試 column, 招生簡章, 考試 column, 招生簡章."""
    lines = open(os.path.join(root, "quota_nthu_dept", "p29.txt"), encoding="utf-8").read().splitlines()
    bad = 0
    for (y, g), (q, qj) in NTHU_QUOTA.items():
        start = next(i for i, l in enumerate(lines) if l.startswith(f"{y}學年度"))
        cuts = [i for i in range(start, len(lines)) if lines[i].startswith("招生簡章")][:2]
        exam = lines[cuts[0] + 1:cuts[1]]
        want = f"{NTHU_QUOTA_NAME[g]}：一般生{q}名" + (f"、在職生{qj}名" if qj else "")
        if want not in exam:
            bad += 1
            print("MISMATCH nthu quota", y, g, want, exam)
    return bad


def verify_ndhu_quota(root):
    """Brochure 分則: 系所名稱 line, then 組別 <group>, then 招生名額 一般生：N 名."""
    bad = 0
    for y, qs in NDHU_QUOTA.items():
        text = open(os.path.join(root, "admstats_ndhu", f"r{y}.txt"), encoding="utf-8").read()
        lines = [re.sub(r"[\s\u00ad\u200b-\u200f\ufeff]+", "", l) for l in unicodedata.normalize("NFKC", text).split("\n")]
        for i, g in enumerate(NDHU_QUOTA_GROUP):
            want = f"招生名額一般生:{qs[i]}名,在職生:0名"  # NFKC turns ：，into :,
            ok = any(lines[j] == "系所名稱諮商與臨床心理學系碩士班" and f"組別{g}" in lines[j:j + 4]
                     and want in lines[j:j + 6] for j in range(len(lines)))
            if not ok:
                bad += 1
                print("MISMATCH ndhu quota", y, g, want)
    return bad


def _clean_lines(path):
    text = unicodedata.normalize("NFKC", open(path, encoding="utf-8").read())
    return [re.sub(r"[\s\u00ad\u200b-\u200f\ufeff]+", "", l) for l in text.split("\n")]


def verify_brochure_quota(root):
    """ntnu: heading line, then the first 一般生 line within 4 lines, value at column idx.
    ccu: 系所組別<program>, then 招生名額一般生N名在職生M名 within 3 lines."""
    bad = 0
    for (y, prog), (q, f, head, idx) in NTNU_QUOTA.items():
        lines = _clean_lines(os.path.join(root, "quota_ntnu_brochure", f + ".txt"))
        ok = False
        for j, l in enumerate(lines):
            if l == head:
                got = next((re.findall(r"一般生(\d+)名", m) for m in lines[j + 1:j + 5] if "一般生" in m), [])
                ok = ok or (len(got) > idx and got[idx] == str(q))
        if not ok:
            bad += 1
            print("MISMATCH ntnu quota", y, prog, q)
    lines = _clean_lines(os.path.join(root, "quota_ccu_brochure", "b115.txt"))
    for (y, prog), (q, qj) in CCU_QUOTA.items():
        want = f"招生名額一般生{q}名在職生{qj}名"
        if not any(l == "系所組別" + prog and any(m.startswith(want) for m in lines[j + 1:j + 4])
                   for j, l in enumerate(lines)):
            bad += 1
            print("MISMATCH ccu quota", y, prog, want)
    return bad


def main(argv):
    if len(argv) == 3 and argv[1] == "--verify":
        sys.exit(1 if verify(argv[2]) else 0)
    if len(argv) != 2:
        sys.exit(__doc__)
    rows = [r for r, _ in build()]
    with open(argv[1], "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator="\n", quoting=csv.QUOTE_MINIMAL)
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} rows to {argv[1]}")


if __name__ == "__main__":
    main(sys.argv)
