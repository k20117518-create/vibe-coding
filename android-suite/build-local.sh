#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${JAVA_HOME:?Set JAVA_HOME to JDK 17}"
: "${ANDROID_JAR:?Set ANDROID_JAR to SDK platform 36 android.jar}"
: "${BUILD_TOOLS:?Set BUILD_TOOLS to SDK build tools 36 directory}"
: "${KEYSTORE:?Set KEYSTORE to your private signing file outside this source directory}"
: "${KEYSTORE_PASSWORD:?Set KEYSTORE_PASSWORD privately}"
export PATH="$JAVA_HOME/bin:$PATH"
for module in netwatch connection-check; do
  if [ "$module" = netwatch ]; then package=cn.zhixin.netwatch.rebuilt; code=20; version=0.2.0; else package=cn.zhixin.connectioncheck; code=1; version=0.1.0; fi
  mkdir -p "$module/build/generated" "$module/build/classes" "$module/build/dex"
  sed "s/<manifest /<manifest package=\"$package\" /" "$module/AndroidManifest.xml" > "$module/build/AndroidManifest.xml"
  "$BUILD_TOOLS/aapt2" compile --dir common/res -o "$module/build/resources.zip"
  "$BUILD_TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest "$module/build/AndroidManifest.xml" --version-code "$code" --version-name "$version" --java "$module/build/generated" -o "$module/build/base.apk" "$module/build/resources.zip"
  find common/src "$module/src" "$module/build/generated" -name '*.java' > "$module/build/sources.txt"
  javac -encoding UTF-8 --release 8 -classpath "$ANDROID_JAR" -d "$module/build/classes" @"$module/build/sources.txt"
  jar cf "$module/build/classes.jar" -C "$module/build/classes" .
  "$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 29 --output "$module/build/dex" "$module/build/classes.jar"
  cp "$module/build/base.apk" "$module/build/unsigned.apk"
  (cd "$module/build/dex" && zip -q -u ../unsigned.apk classes*.dex)
  "$BUILD_TOOLS/zipalign" -f -p 4 "$module/build/unsigned.apk" "$module/build/aligned.apk"
  "$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-key-alias connectiontools --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEYSTORE_PASSWORD --out "$module/build/$module.apk" "$module/build/aligned.apk"
  "$BUILD_TOOLS/apksigner" verify --verbose "$module/build/$module.apk"
done
