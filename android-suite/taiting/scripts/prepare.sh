#!/bin/bash
# From the project root, with Python 3.12, curl, unzip and shasum installed.
set -eu
mkdir -p .cache
fetch() {
  if [[ ! -f ".cache/$2" ]]; then
    curl --fail --location --retry 3 "$1" -o ".cache/$2.part"
    mv ".cache/$2.part" ".cache/$2"
  fi
}
nllb=https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main
tts=https://huggingface.co/tranhuyluyen/piper-voices-thai/resolve/main
runtime=https://repo.maven.apache.org/maven2/com/microsoft/onnxruntime
fetch "$nllb/tokenizer.json" tokenizer.json
for name in encoder_model_quantized.onnx decoder_model_merged_quantized.onnx; do fetch "$nllb/onnx/$name" "$name"; done
for name in th_TH-mms_female-medium.onnx th_TH-mms_female-medium.onnx.json; do fetch "$tts/$name" "$name"; done
fetch "$runtime/onnxruntime-android/1.22.0/onnxruntime-android-1.22.0.aar" ort.aar
fetch "$runtime/onnxruntime/1.22.0/onnxruntime-1.22.0.jar" desktop.jar
shasum -a 256 -c scripts/dependencies.sha256
unzip -qo .cache/ort.aar -d .cache/ort
python3.12 -m venv .cache/py
.cache/py/bin/pip install 'numpy==2.5.5' 'onnx==1.24.0'
.cache/py/bin/python scripts/models.py

mkdir -p .cache/voice/paradee_thai .cache/voice/FastThaiG2P-main/{data,fastthaig2p}
ms=https://huggingface.co/pythainlp/MakHamTTS/resolve/cd812941e8848bffe0dcc9182720ba7cc8ddd13e/paradee_thai
for n in config.json paradee_thai.onnx; do fetch "$ms/$n" "voice/paradee_thai/$n"; done
revision=e739b07101fe4bd62ed2efb48361b7680bc3d330
fetch "https://codeload.github.com/awslabs/FastThaiG2P/zip/$revision" voice/g2p-src.zip
for n in data/ipa.json fastthaig2p/kokoro.py LICENSE; do
    unzip -p .cache/voice/g2p-src.zip "FastThaiG2P-$revision/$n" > ".cache/voice/FastThaiG2P-main/$n"
done
shasum -a 256 -c scripts/voice.sha256
.cache/py/bin/python scripts/voice.py
