import { cpSync, mkdirSync } from "node:fs";

const src = "node_modules/onnxruntime-web/dist";
const dest = "public/ort";
mkdirSync(dest, { recursive: true });
for (const f of ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"]) {
  cpSync(`${src}/${f}`, `${dest}/${f}`);
}
