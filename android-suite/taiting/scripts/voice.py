"""Generate the local tonal pronunciation table and expose the decoder's frame boundaries."""
import json,runpy,re
from pathlib import Path
import onnx
from onnx import helper,TensorProto
root=Path('.cache/voice')
path=root/'paradee_thai'
fast=next(root.glob('FastThaiG2P-*'))
out=Path('build/models')
out.mkdir(parents=True,exist_ok=True)
model=onnx.load(path/'paradee_thai.onnx')
# Preserve the model's own integer duration of each phoneme (600 PCM samples/frame).
assert any(n.op_type=='CumSum' and n.input[0]=='/Cast_output_0' for n in model.graph.node)
model.graph.output.append(helper.make_tensor_value_info('/Cast_output_0', TensorProto.INT64,['tokens']))
onnx.checker.check_model(model)
onnx.save(model,out/'thai24.onnx')
voc=json.loads((path/'config.json').read_text())['vocab']
alphabet=['_']*(max(voc.values())+1)
for k,v in voc.items():alphabet[v]=k
(out/'phonemes.txt').write_text(''.join(alphabet))
convert=runpy.run_path(str(fast/'fastthaig2p/kokoro.py'))['ipa_to_kokoro']
items={}
for word,pron in json.loads((fast/'data/ipa.json').read_text()).items():
    if not re.fullmatch('[ก-๎]+',word): continue
    p=convert(pron)
    if len(p)>0 and set(p)<=set(voc): items[word]=p
print(len(items),'tonal entries')
Path('assets/lexicon.js').write_text('// FastThaiG2P IPA adapted to MakHam Thai, see THAI-NOTICE.txt\nconst sounds='+json.dumps(items,separators=(',',':'),ensure_ascii=False)+';\n')
Path('assets/APACHE-2.0.txt').write_bytes((fast/'LICENSE').read_bytes())
