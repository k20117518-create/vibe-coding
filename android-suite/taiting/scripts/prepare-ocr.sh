#!/usr/bin/env bash
set -eu
mkdir -p .cache/ocr build/models
repo="https://huggingface.co/snowfluke/ppu-paddle-ocr-models/resolve/b703cc4d45acb2fd6efa0f1de1abc2c6d2938730"
ocr_asset() {
    local path=".cache/ocr/${1##*/}"
    if ! test -f "$path"; then
        curl --fail --location --retry 3 "$repo/$1" -o "$path.part"
        printf '%s  %s\n' "$2" "$path.part" | shasum -a 256 -c -
        mv "$path.part" "$path"
    fi
    printf '%s  %s\n' "$2" "$path" | shasum -a 256 -c -
    cp "$path" "build/models/$3"
}
ocr_asset detection/PP-OCRv5_mobile_det_infer.onnx d7fe3ea74652890722c0f4d02458b7261d9f5ae6c92904d05707c9eb155c7924 text-det.onnx
ocr_asset recognition/multi/th/v5/th_PP-OCRv5_mobile_rec_infer.onnx 6f07aa2af58713da04b4bdaf1524588d8051fc734db5a1ad7b7a65c1e7c7ec18 thai-rec.onnx
ocr_asset recognition/multi/th/v5/ppocrv5_th_dict.txt eaacae5cf9b0808d9078ce1152c9ea5c6099d1f563750e66b93c12854acea31a thai-ocr.txt
