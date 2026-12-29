#!/usr/bin/env bash
set -eu
export JAVA_HOME="${JAVA_HOME:-$PWD/.tools/jdk/Contents/Home}"
export PATH="$JAVA_HOME/bin:$PATH"
bt="${BT:-$PWD/.tools/android-15}"
sdk="${ANDROID_JAR:-$PWD/.tools/android-35/android.jar}"
variant="${1:-full}"
case "$variant" in
    full) apk="泰听-中泰翻译-1.12-完整版.apk"
        test -f .cache/llm/mt3.gguf || bash scripts/prepare-llm.sh
        bash scripts/native.sh android ;;
    compact) apk="泰听-中泰翻译-1.12-精简版.apk" ;;
    *) echo "Usage: bash scripts/build.sh [compact|full]" >&2; exit 2 ;;
esac
bash scripts/prepare-ocr.sh
mkdir -p build/{classes,dex,gen,pack/lib/arm64-v8a,pack/assets} .keys
# Drop anonymous classes from older source revisions before making the dex file.
find build/classes -type f -name '*.class' -delete
test -f build/models/pieces.txt || .cache/py/bin/python scripts/models.py
.cache/py/bin/python scripts/vachana.py
"$bt/aapt2" compile --dir res -o build/resources.zip
"$bt/aapt2" link --java build/gen -o build/base.apk -I "$sdk" --manifest AndroidManifest.xml -A assets build/resources.zip
javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$sdk:$bt/core-lambda-stubs.jar" -cp .cache/ort/classes.jar -d build/classes src/cn/liutalk/thai/*.java build/gen/cn/liutalk/thai/R.java
jar cf build/app.jar -C build/classes .
"$bt/d8" --min-api 26 --lib "$sdk" --output build/dex build/app.jar .cache/ort/classes.jar
cp build/dex/classes.dex build/pack/
cp .cache/ort/jni/arm64-v8a/*.so build/pack/lib/arm64-v8a/
ln -sfn ../../models build/pack/assets/models
files=(classes.dex lib/arm64-v8a/libonnxruntime.so lib/arm64-v8a/libonnxruntime4j_jni.so assets/models/{text-det.onnx,thai-rec.onnx,thai-ocr.txt,th_f_2.onnx,th_m_1.onnx,vachana.txt,pieces.txt})
if [[ "$variant" == full ]]; then
    ndk="${ANDROID_NDK:-$PWD/.tools/android-ndk-r27c}"
    "$ndk"/toolchains/llvm/prebuilt/*/bin/llvm-strip -o build/pack/lib/arm64-v8a/libtaiting.so .cache/llm/android/libtaiting.so
    ln -sfn ../../../.cache/llm/mt3.gguf build/pack/assets/mt3.gguf
    files+=(lib/arm64-v8a/libtaiting.so assets/mt3.gguf assets/models/{enc,dec}.onnx)
fi
(cd build/pack && zip -q -0 ../base.apk "${files[@]}")
"$bt/zipalign" -P 16 -f 32 build/base.apk build/aligned.apk
umask 077
if ! test -f .keys/thaipersonal.jks; then
    openssl rand -hex 24 > .keys/pass
    keytool -genkeypair -keystore .keys/thaipersonal.jks -storepass:file .keys/pass -keypass:file .keys/pass -alias thai -keyalg RSA -keysize 3072 -dname "CN=ThaiTalk Personal" -validity 10000
fi
"$bt/apksigner" sign --alignment-preserved true --ks .keys/thaipersonal.jks --ks-pass file:.keys/pass --v4-signing-enabled false --out "$apk" build/aligned.apk
"$bt/apksigner" verify --verbose "$apk"
if [[ "$variant" == full ]]; then .cache/py/bin/python scripts/verify-model.py "$apk"; fi
ls -lh "$apk"
