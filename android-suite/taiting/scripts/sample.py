"""Produce comparison clips from the same renderer and native sample rate as Android."""
from pathlib import Path
import wave

RATE = 22050
VOICES = ('th_f_2', 'th_m_1')


def sample(path, segments):
    with wave.open(str(path), 'wb') as out:
        out.setparams((1, 2, RATE, 0, 'NONE', 'NONE'))
        for i, (profile, index) in enumerate(segments):
            if i:
                out.writeframes(bytes(2 * (RATE * 3 // 5)))
            out.writeframes(Path(f'build/{profile}-{index}.pcm').read_bytes())


sample('泰听-1.11-女声2和男声1试听.wav',
       [(voice, n) for n in (0, 14, 1) for voice in VOICES])
for voice in VOICES:
    for pcm in Path('build').glob(f'{voice}-*.pcm'):
        sample(pcm.with_suffix('.wav'), [(voice, int(pcm.stem.split('-')[-1]))])
