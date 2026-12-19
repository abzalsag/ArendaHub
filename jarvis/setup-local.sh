#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
mkdir -p .models/qwen
cd .models/qwen
base=https://huggingface.co/mlx-community/Qwen2.5-0.5B-Instruct-4bit/resolve/a5339a4131f135d0fdc6a5c8b5bbed2753bbe0f3
for file in model.safetensors config.json model.safetensors.index.json tokenizer.json tokenizer_config.json special_tokens_map.json vocab.json merges.txt added_tokens.json; do
    curl -fsSL --retry 2 "$base/$file" -o "$file.part"
    mv "$file.part" "$file"
done
echo 'ddffab9cbc7bf6dde941c6724841eeca8981fcfa81ca20ff8efff1396326d153  model.safetensors' | shasum -a 256 -c -
