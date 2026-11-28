import { env, AutoTokenizer, AutoProcessor, SiglipTextModel, SiglipVisionModel, RawImage } from '@huggingface/transformers';
const MODEL_ID = 'Xenova/siglip-base-patch16-224';
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/models/';
const wasm = env.backends.onnx?.wasm;
if (wasm) {
  wasm.numThreads = 1;
  wasm.wasmPaths = new URL(
    '/wasm/',
    self.location.href
  ).href;
}
const options = { device: 'wasm', dtype: 'q8' } as const;
async function load() {
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
  const processor = await AutoProcessor.from_pretrained(MODEL_ID);
  const text = await SiglipTextModel.from_pretrained(MODEL_ID, options);
  const vision = await SiglipVisionModel.from_pretrained(MODEL_ID, options);
  return { tokenizer, processor, text, vision };
}
let loading: ReturnType<typeof load> | undefined;
self.addEventListener('message', async (event: MessageEvent<{ file: File; missing: { id: string; description: string }[] }>) => {
  try {
    const { file, missing } = event.data;
    loading ??= load().catch(error => { loading = undefined; throw error; });
    const { tokenizer, processor, text, vision } = await loading;
    const embeddings: Record<string, { description: string; vector: number[] }> = {};
    for (const item of missing) {
      const inputs = await tokenizer(item.description, { padding: 'max_length', truncation: true });
      const output = await text(inputs);
      embeddings[item.id] = { description: item.description, vector: Array.from(output.pooler_output.data as Float32Array) };
    }
    self.postMessage({ type: 'text', embeddings });
    const url = URL.createObjectURL(file);
    try {
      const image = await RawImage.read(url);
      const inputs = await processor(image);
      const output = await vision(inputs);
      self.postMessage({ type: 'image', vector: Array.from(output.pooler_output.data as Float32Array) });
    } finally { URL.revokeObjectURL(url); }
  } catch (error) { self.postMessage({ type: 'error', message: String(error) }); }
});
