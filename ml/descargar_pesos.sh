#!/usr/bin/env bash
# Descarga a datos/modelos/ (no se versiona) los pesos preentrenados que usa la prueba en CPU
# y verifica su sha256 contra el publicado por el autor.
set -euo pipefail
cd "$(dirname "$0")/.."

destino=datos/modelos/sku110k-yolo11
base=https://huggingface.co/chistopat/sku110k-yolo11-object-detector/resolve/main
mkdir -p "$destino"
curl -sSL -o "$destino/sku110k-yolo11-s640.onnx" "$base/weights/sku110k-yolo11-s640.onnx"
echo "e8bc019d4241cf9486c4b6aaf50d51b652b3a0d641fce1189fbba12136794cd1  $destino/sku110k-yolo11-s640.onnx" | sha256sum -c -
