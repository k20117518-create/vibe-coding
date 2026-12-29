"""Build the two offline Vachana voices. Only the build host contacts Hugging Face."""
import hashlib
import json
from pathlib import Path
import subprocess
import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

SOURCE = 'https://huggingface.co/VIZINTZOR/VachanaTTS/resolve/6fa5f03a26f8ec0c0e0582e9e6812efa84d38688/'
CACHE = Path('.cache/vachana')
OUT = Path('build/models')
CACHE.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
MODELS = {
    'th_f_2': '9131b63ef9699e40f59b579be50cd32c688b86a73269394529248274883edb1c',
    'th_m_1': 'c63bedc664d8a2c525181360f4dfa624d2940b3636de6caff141353f72d984bd',
}


def fetch(remote, digest):
    path = CACHE / Path(remote).name
    if not path.is_file():
        partial = path.with_suffix('.part')
        subprocess.run(['curl', '-fsSL', '--retry', '3', SOURCE + remote, '-o', str(partial)], check=True)
        if hashlib.sha256(partial.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Checksum mismatch for {remote}')
        partial.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'Checksum mismatch for {path}')
    return path


def prepare(name, digest):
    src = fetch('voices/' + name + '.onnx', digest)
    model = onnx.load(src)
    graph = model.graph
    # Preserve float32 inference. Store only large constant weights as halves.
    for w in list(graph.initializer):
        if w.data_type != TensorProto.FLOAT or len(w.dims) < 2 or len(w.raw_data) < 4096:
            continue
        dest = w.name
        arr = numpy_helper.to_array(w).astype(np.float16)
        assert np.isfinite(arr).all()
        w.CopyFrom(numpy_helper.from_array(arr, dest + '_fp16'))
        graph.node.insert(0, helper.make_node('Cast', [w.name], [dest], to=TensorProto.FLOAT))
    # Same 256-sample durations the VITS decoder uses for its alignment.
    assert any(n.op_type == 'CumSum' and n.input[0] == '/Ceil_output_0' for n in graph.node)
    graph.output.append(helper.make_tensor_value_info('/Ceil_output_0', TensorProto.FLOAT, [1, 1, 'phonemes']))
    onnx.checker.check_model(model)
    dest = OUT / (name + '.onnx')
    onnx.save(model, dest)
    print(name, dest.stat().st_size, 'bytes')


config = json.loads(fetch('speaker_config.json', '555499f40719ea64da6ddcc78b56002c6cb5be1c9ec592b906fa7afa7c7a00b5').read_text())
assert config['audio']['sample_rate'] == 22050 and config['hop_length'] == 256
table = config['phoneme_id_map']
symbols = ''.join(sorted(table, key=table.get))
assert all(table[c] == [i] for i, c in enumerate(symbols))
assert symbols.startswith('_^$ ')
(OUT / 'vachana.txt').write_text(symbols, encoding='utf-8')
for key, value in MODELS.items():
    prepare(key, value)
