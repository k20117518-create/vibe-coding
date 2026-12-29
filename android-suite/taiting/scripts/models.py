"""Filter NLLB-200 BPE embeddings for Mandarin/Thai."""
from pathlib import Path
import re, json, gc
import numpy as np
import onnx
from onnx import numpy_helper as N

cache = Path('.cache')
target = Path('build/models')
target.mkdir(exist_ok=True,parents=True)
tok = json.loads((cache/'tokenizer.json').read_text())
vocab = tok['model']['vocab']
keep = [p for p,i in sorted(vocab.items(),key=lambda kv:kv[1])
        if i<4 or re.search('[\u0e00-\u0e7f\u3400-\u9fff]',p) or
        re.fullmatch(r'[▁\x21-\x7e\u2000-\u206f\u3000-\u303f\uff00-\uffef€£¥…]+',p) and
        (len(p)<=2 or i<16000 or not re.search('[a-zA-Z]',p))]
keep += ['tha_Thai','zho_Hans']
ids = [vocab[p] for p in keep[:-2]]+[256175,256200]
assert ids == sorted(set(ids))
(target/'pieces.txt').write_text('\n'.join(keep)+'\n')
print('Vocabulary',len(ids),flush=True)
def shrink(graph):
    for i in graph.initializer:
        if 256206 in i.dims:
            i.CopyFrom(N.from_array(np.take(N.to_array(i),ids,axis=list(i.dims).index(256206)),i.name))
    for o in list(graph.output)+list(graph.value_info):
        for d in o.type.tensor_type.shape.dim:
            if d.dim_value==256206:d.dim_value=len(ids)
    for n in graph.node:
        for a in n.attribute:
            if a.HasField('g'):shrink(a.g)
for source,name in [('encoder_model_quantized','enc'),('decoder_model_merged_quantized','dec')]:
    model=onnx.load(cache/(source+'.onnx'))
    shrink(model.graph)
    onnx.save(model,target/(name+'.onnx'))
    del model
    gc.collect()
