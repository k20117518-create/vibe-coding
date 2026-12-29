#!/usr/bin/env bash
# Run at repository root after creating .cache/py. Supply Android NDK r27c via ANDROID_NDK.
set -eu
mkdir -p .cache/llm
.cache/py/bin/pip install 'cmake==3.31.6' 'ninja==1.11.1.4'
fetch_verified() {
  local out=".cache/llm/$1"
  if ! test -f "$out"; then
    curl --fail --location --retry 3 "$2" -o "$out.part"
    printf '%s  %s\n' "$3" "$out.part" | shasum -a 256 -c -
    mv "$out.part" "$out"
  else
    printf '%s  %s\n' "$3" "$out" | shasum -a 256 -c -
  fi
}
fetch_verified mt3.gguf https://huggingface.co/tencent/Hy-MT3-1.8B-GGUF/resolve/02969629feae5b30a9c084179517a5de188f8862/Hy-MT3-1.8B-Q4_K_M.gguf bae6e591103654ff43ef0de7d1492f6e6df1f955505f6bb2cc52e86fc399a942
fetch_verified llama.tar.gz https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/b13731 504054df832b591b86cb9ca10d73cc17b99e6de767c37bc9491fc217d4d25ac4
tar -xzf .cache/llm/llama.tar.gz -C .cache/llm
