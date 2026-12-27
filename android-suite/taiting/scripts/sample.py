from pathlib import Path
import wave
def sample(name,numbers):
    with wave.open(name,'wb') as out:
        out.setparams((1,2,24000,0,'NONE','NONE'))
        for i,n in enumerate(numbers):
            if i:out.writeframes(bytes(27600))
            out.writeframes(Path(f'build/demo{n}.pcm').read_bytes())
sample('泰听-1.2-那空沙旺试听.wav',[10,11])
for n in range(12):sample(f'build/voice{n}.wav',[n])
