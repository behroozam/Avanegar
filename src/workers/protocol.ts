export type ProfileId = "large" | "lite";

export interface Profile {
  id: ProfileId;
  modelId: string;
  /** Pinned model revision. */
  revision: string;
  approxBytes: number;
  /** Whether the model can return word timestamps (needs cross-attention outputs). */
  wordTimestamps: boolean;
  /** Whether the profile may use WebGPU; otherwise it runs on WASM `q8`. */
  webgpu: boolean;
}

export const PROFILES: Record<ProfileId, Profile> = {
  large: {
    id: "large",
    modelId: "mehrshadjavid/whisper-large-v3-turbo-persian-ONNX",
    revision: "main",
    approxBytes: 567e6,
    wordTimestamps: true,
    webgpu: true,
  },
  lite: {
    id: "lite",
    modelId: "armantee/whisper-base-persian-onnx",
    revision: "2a29564b0977b04d78a4f546c00d01950917f9ba",
    approxBytes: 110e6,
    wordTimestamps: false,
    webgpu: false,
  },
};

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
  | { type: "load"; profile: ProfileId; force?: BackendConfig }
  | { type: "transcribe"; id: number; audio: Float32Array; options?: TranscribeOptions }
  | { type: "dispose" };

export type ErrorKind = "load" | "gpu-oom" | "inference";

export type WorkerResponse =
  | { type: "progress"; file: string; loaded: number; total: number }
  | { type: "status"; message: string }
  | { type: "cache-unavailable" }
  | {
      type: "ready";
      profile: ProfileId;
      config: BackendConfig;
      loadMs: number;
      fallbackReason?: string;
    }
  | { type: "result"; id: number; text: string; words?: WordChunk[]; inferMs: number }
  | { type: "error"; id?: number; kind: ErrorKind; message: string };
