"""Check an embedded GGUF can be mapped in place and has the pinned digest."""
import hashlib
import struct
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as apk, open(sys.argv[1], 'rb') as raw:
    info = apk.getinfo('assets/mt3.gguf')
    raw.seek(info.header_offset + 26)
    offset = info.header_offset + 30 + sum(struct.unpack('<HH', raw.read(4)))
    assert info.compress_type == zipfile.ZIP_STORED
    assert info.file_size == 1348432160 and offset % 32 == 0
    raw.seek(offset)
    assert raw.read(4) == b'GGUF'
    with apk.open(info) as weights:
        assert hashlib.file_digest(weights, 'sha256').hexdigest() == 'bae6e591103654ff43ef0de7d1492f6e6df1f955505f6bb2cc52e86fc399a942'
    print(f'Hy-MT3 verified in APK at byte {offset}')
