import type { ProfileId } from "../workers/protocol";

export interface DeviceSignals {
  /** Mobile or tablet user agent (including Android tablets). */
  mobileUa: boolean;
  /** iPhone, iPad or iPadOS desktop-class Safari. */
  ios: boolean;
  /** The primary pointer is touch. */
  coarsePointer: boolean;
  /** `navigator.deviceMemory` in GB (Chromium only, capped at 8). */
  deviceMemory?: number;
  webgpu: boolean;
}

const KEY = "avanegar.profile";

export const isTouchDevice = (s: DeviceSignals): boolean => s.mobileUa || s.ios || s.coarsePointer;

export function chooseDefaultProfile(s: DeviceSignals): ProfileId {
  const touchDevice = isTouchDevice(s);
  const lowMemory = s.deviceMemory !== undefined && s.deviceMemory <= 4;
  return touchDevice || lowMemory || !s.webgpu ? "lite" : "large";
}

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

export function readStoredProfile(store: KeyValueStore | undefined): ProfileId | null {
  try {
    const v = store?.getItem(KEY);
    return v === "large" || v === "lite" ? v : null;
  } catch {
    return null;
  }
}

export function writeStoredProfile(store: KeyValueStore | undefined, id: ProfileId): void {
  try {
    store?.setItem(KEY, id);
  } catch {
    // storage may be blocked (private mode); the choice then lasts only for this session
  }
}

/** A remembered user choice always wins over the automatic default. */
export function resolveProfile(signals: DeviceSignals, store: KeyValueStore | undefined): ProfileId {
  return readStoredProfile(store) ?? chooseDefaultProfile(signals);
}

export async function readDeviceSignals(): Promise<DeviceSignals> {
  const nav = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
    deviceMemory?: number;
    gpu?: { requestAdapter(): Promise<unknown> };
  };
  const ua = nav.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  const mobileUa = nav.userAgentData?.mobile === true || /Android|Mobile/.test(ua);
  const coarsePointer = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  let webgpu = false;
  try {
    webgpu = !!(await nav.gpu?.requestAdapter());
  } catch {
    // no usable adapter
  }
  return { mobileUa, ios, coarsePointer, deviceMemory: nav.deviceMemory, webgpu };
}
