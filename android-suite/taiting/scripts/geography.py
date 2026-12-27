"""Regenerate assets/geo.js under Python with opencc-python-reimplemented.
Input: .cache/ner/{provinces,districts,subdistricts}.json from src/ at
https://github.com/thailand-geography-data/thailand-geography-json/tree/4ae194fbedf8738fa7550e8370ee169600f0896e
and .cache/ner/attractions.csv (CC0), using https://query.wikidata.org/
SELECT DISTINCT ?th ?zh ?lang WHERE {
  ?id wdt:P17 wd:Q869; wdt:P625 []; rdfs:label ?th,?zh.
  FILTER(LANG(?th)="th" && LANGMATCHES(LANG(?zh),"zh"))
  BIND(LANG(?zh) as ?lang)
}
"""
from pathlib import Path
import csv,json,re,collections
from opencc import OpenCC

source=Path('.cache/ner')
def read(name):return json.loads((source/(name+'.json')).read_text())
convert=OpenCC('t2s').convert
zh={}
for r in sorted(csv.DictReader((source/'attractions.csv').open()),key=lambda r:(r['lang']=='zh-hans',r['lang']=='zh',r['zh'])):
    zh[r['th']]=convert(r['zh']).strip()
zh.update({'อำเภอเกาะสมุย':'苏梅岛县','อำเภอปากพลี':'巴披县','อำเภอเกาะพะงัน':'帕岸岛县','อำเภอแม่ริม':'湄林县'})
provinces={p['provinceCode']:p['provinceNameTh'] for p in read('provinces')}
districts=[]
for d in read('districts'):
    bkk=d['provinceCode']==10
    t=('เขต' if bkk else 'อำเภอ')+d['districtNameTh']
    name=zh[t]
    name=re.sub('[县区郡]$','',name)+('区' if bkk else '县')
    districts.append([t,name,provinces[d['provinceCode']],d['districtNameEn']])
landmarks=[]
for t,z in sorted(zh.items()):
    if not re.fullmatch('[ก-๎]{4,36}',t) or not re.fullmatch('[一-鿿]{2,14}',z): continue
    if t.startswith(('วัด','พิพิธภัณฑ์','ศาลเจ้า','อุทยาน','สะพาน','สวน','ตลาด','หาด','พระราชวัง','น้ำตก','ดอย','อนุสาวรีย์')):kind='景点'
    elif t.startswith(('เกาะ','ท่าอากาศยาน','สนามบิน','สถานี','แม่น้ำ','คลอง','มหาวิทยาลัย','โรงพยาบาล','ถนน','เขื่อน','ทะเลสาบ','อ่าว','ภูเขา')):kind='地名'
    else:continue
    landmarks.append([t,z,kind])
# A subdistrict may share its name with many others. Only retain the official
# Latin spelling. Do not infer the province from a bare subdistrict name.
subs={}
for d in read('subdistricts'):
    t=('แขวง' if d['provinceCode']==10 else 'ตำบล')+d['subdistrictNameTh']
    subs.setdefault(t,d['subdistrictNameEn'])
with open('assets/geo.js','w') as f:
    print('// Geography names, MIT (Joe Takara), and Wikidata, CC0. See GEO-NOTICE.txt.',file=f)
    for k,v in [('districtData',districts),('landmarkData',landmarks),('subdistrictData',subs)]:
        print('const '+k+'='+json.dumps(v,separators=(',',':'),ensure_ascii=False)+';',file=f)
print(len(districts),len(landmarks),len(subs))
