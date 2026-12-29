#!/bin/bash
set -eu
export PATH="$PWD/.cache/py/bin:$PATH"
base="$PWD/.cache/llm"
build="$base/${1:-android}"
flags=(-DCMAKE_BUILD_TYPE=Release)
if [[ ${1:-android} == android ]]; then
  ndk="${ANDROID_NDK:-$PWD/.tools/android-ndk-r27c}"
  flags+=("-DCMAKE_TOOLCHAIN_FILE=$ndk/build/cmake/android.toolchain.cmake" -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-26 -DANDROID_STL=c++_static -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON)
fi
cmake -S native -B "$build" -G Ninja -DLLAMA_DIR="$base/llama.cpp-b13731" "${flags[@]}"
cmake --build "$build" --parallel 5 --target "${2:-taiting}"
