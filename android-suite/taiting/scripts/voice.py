"""Generate the local tonal pronunciation table for both Vachana voices."""
import json,runpy,re
from pathlib import Path
fast=Path('.cache/voice/FastThaiG2P-main')
convert=runpy.run_path(str(fast/'fastthaig2p/kokoro.py'))['ipa_to_kokoro']
items={}
for word,pron in json.loads((fast/'data/ipa.json').read_text()).items():
    if not re.fullmatch('[ก-๎]+',word): continue
    p=convert(pron)
    if p: items[word]=p
print(len(items),'tonal entries')
Path('assets/lexicon.js').write_text('// FastThaiG2P Thai IPA and tone marks, see THAI-NOTICE.txt\nconst sounds='+json.dumps(items,separators=(',',':'),ensure_ascii=False)+';\n')
Path('assets/APACHE-2.0.txt').write_bytes((fast/'LICENSE').read_bytes())
