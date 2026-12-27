#!/usr/bin/env bash
set -eu
export JAVA_HOME="${JAVA_HOME:-$PWD/.tools/jdk/Contents/Home}"
export PATH="$JAVA_HOME/bin:$PATH"
bt="${BT:-$PWD/.tools/android-15}"
sdk="${ANDROID_JAR:-$PWD/.tools/android-35/android.jar}"
apk="泰听-中泰翻译-1.3.apk"
mkdir -p build/{classes,dex,pack/lib/arm64-v8a,pack/assets} .keys
test -f build/models/voice.onnx || .cache/py/bin/python scripts/models.py
test -f build/models/thai24.onnx || .cache/py/bin/python scripts/voice.py
"$bt/aapt2" compile --dir res -o build/resources.zip
"$bt/aapt2" link -o build/base.apk -I "$sdk" --manifest AndroidManifest.xml -A assets build/resources.zip
javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$sdk:$bt/core-lambda-stubs.jar" -cp .cache/ort/classes.jar -d build/classes src/cn/liutalk/thai/*.java
jar cf build/app.jar -C build/classes .
"$bt/d8" --min-api 26 --lib "$sdk" --output build/dex build/app.jar .cache/ort/classes.jar
cp build/dex/classes.dex build/pack/
cp .cache/ort/jni/arm64-v8a/*.so build/pack/lib/arm64-v8a/
ln -sfn ../../models build/pack/assets/models
(cd build/pack && zip -q -0 ../base.apk classes.dex lib/arm64-v8a/*.so assets/models/*)
"$bt/zipalign" -P 16 -f 4 build/base.apk build/aligned.apk
umask 077
if ! test -f .keys/thaipersonal.jks; then
    openssl rand -hex 24 > .keys/pass
    keytool -genkeypair -keystore .keys/thaipersonal.jks -storepass:file .keys/pass -keypass:file .keys/pass -alias thai -keyalg RSA -keysize 3072 -dname "CN=ThaiTalk Personal" -validity 10000
fi
"$bt/apksigner" sign --ks .keys/thaipersonal.jks --ks-pass file:.keys/pass --v4-signing-enabled false --out "$apk" build/aligned.apk
"$bt/apksigner" verify --verbose "$apk"
ls -lh "$apk"
