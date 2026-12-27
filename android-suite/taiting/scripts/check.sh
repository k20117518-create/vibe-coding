#!/bin/bash
set -eu
export JAVA_HOME="$PWD/.tools/jdk/Contents/Home"
mkdir -p build/check
node tests/reader.cjs
"$JAVA_HOME/bin/javac" -encoding UTF-8 -cp .cache/desktop.jar -d build/check src/cn/liutalk/thai/{Models,ThaiSpeech}.java tests/Run.java
"$JAVA_HOME/bin/java" -cp .cache/desktop.jar:build/check cn.liutalk.thai.Run "$@"
