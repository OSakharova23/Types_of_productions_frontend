$ErrorActionPreference = 'Stop'
$root = 'public/models/Xenova/siglip-base-patch16-224'
$files = @('config.json','tokenizer.json','tokenizer_config.json','preprocessor_config.json','special_tokens_map.json','spiece.model','onnx/text_model_quantized.onnx','onnx/vision_model_quantized.onnx')
foreach ($file in $files) {
  $dest = Join-Path $root $file
  New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
  if (!(Test-Path $dest)) {
    curl.exe -fL "https://huggingface.co/Xenova/siglip-base-patch16-224/resolve/4649052661e53c7000355844105f8a1792088239/$file" -o "$dest.part"
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $file" }
    Move-Item "$dest.part" $dest -Force
  }
}
New-Item -ItemType Directory -Force public/wasm | Out-Null
Get-ChildItem node_modules/onnxruntime-web/dist -File | Where-Object { $_.Extension -in '.wasm','.mjs' } | Copy-Item -Destination public/wasm -Force
if (!(Get-ChildItem public/wasm -Filter '*.wasm')) { throw 'WASM files missing' }
