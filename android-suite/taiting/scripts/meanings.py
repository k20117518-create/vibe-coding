"""Regenerate assets/meanings.js from a local Chinese Wiktionary extract.
Use opencc-python-reimplemented==0.1.7 and the gzip linked on
https://kaikki.org/zhwiktionary/rawdata.html (December 2026 snapshot).
The APK includes the generated file. Nothing is fetched at runtime.
"""
import gzip
import json
from pathlib import Path
import re
from opencc import OpenCC

convert = OpenCC("t2s").convert
glosses = {}
places = {}
with gzip.open(".cache/zhwiktionary.jsonl.gz", "rb") as lines:
    for line in lines:
        if b'"lang_code": "th"' not in line:
            continue
        entry = json.loads(line)
        word = entry["word"]
        if entry["lang_code"] != "th" or not re.fullmatch("[ก-๎]{2,}", word):
            continue
        if entry["pos"] in ("abbrev", "character", "prefix", "unknown", "romanization"):
            continue
        for sense in entry.get("senses", []):
            if set(sense.get("tags", ())) & {"obsolete", "archaic", "rare", "form-of", "alt-of", "historical"}:
                continue
            for raw in sense.get("glosses", []):
                value = re.sub(r"（[^）]*）|\([^)]*\)", "", raw).strip()
                value = re.split(r"[，。、；／：\n,;]", value)[0].strip()
                if not re.fullmatch(r"[一-鿿]{1,6}", value):
                    continue
                simple = convert(value)
                if simple in ("缩写", "见下", "参见", "用作", "一种") or simple.endswith(("的缩写", "的别名", "的简称", "的变体")):
                    continue
                glosses.setdefault(word, simple)
                if entry["pos"] == "name" and any(
                    re.search("國家$|首都$|城市$|島嶼$|地點$", c) for c in sense.get("categories", [])
                ) and glosses[word] == simple:
                    places[word] = simple
for word in places:
    del glosses[word]
credits = """// Adapted from Chinese Wiktionary contributors, via Kaikki.org / Wiktextract.
// Source data https://kaikki.org/zhwiktionary/rawdata.html (2026-12-01 dump).
// Entry and contributor history https://zh.wiktionary.org/wiki/<Thai headword>?action=history
// Filtered, shortened, grouped and converted to Simplified Chinese.
// This dictionary file is licensed under CC BY-SA 4.0.
// https://creativecommons.org/licenses/by-sa/4.0/
"""
with Path("assets/meanings.js").open("w", encoding="utf-8") as out:
    out.write(credits)
    for name, data in [("wordMeanings", glosses), ("placeMeanings", places)]:
        out.write("const " + name + "=" + json.dumps(data, ensure_ascii=False, sort_keys=True, indent=1) + ";\n")
print(len(glosses), "meanings and", len(places), "place names")
