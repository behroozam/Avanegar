export const MODEL_ID = "mehrshadjavid/whisper-large-v3-turbo-persian-ONNX";

export type Device = "webgpu" | "wasm";
export type Dtype = "q4f16" | "q4" | "q8";

export interface BackendConfig {
  device: Device;
  dtype: Dtype;
}

export interface WordChunk {
  text: string;
  start: number;
  end: number;
}

export interface TranscribeOptions {
  wordTimestamps?: boolean;
  maxNewTokens?: number;
}

export type WorkerRequest =
  | { type: "load"; force?: BackendConfig }
  | { type: "transcribe"; id: number; audio: Float32Array; options?: TranscribeOptions }
  | { type: "dispose" };

export type ErrorKind = "load" | "gpu-oom" | "inference";

export type WorkerResponse =
  | { type: "progress"; file: string; loaded: number; total: number }
  | { type: "status"; message: string }
  | {
      type: "ready";
      config: BackendConfig;
      loadMs: number;
      fallbackReason?: string;
    }
  | { type: "result"; id: number; text: string; words?: WordChunk[]; inferMs: number }
  | { type: "error"; id?: number; kind: ErrorKind; message: string };
