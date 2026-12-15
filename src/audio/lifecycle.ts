interface Listenable {
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
}

/** Calls `onHidden` once when the page is backgrounded or unloaded (mobile browsers pause audio capture then). */
export function watchPageHidden(
  onHidden: () => void,
  doc: Listenable & { visibilityState: string } = document,
  win: Listenable = window,
): () => void {
  let fired = false;
  const fire = () => {
    if (fired) return;
    fired = true;
    onHidden();
  };
  const onVisibility = () => {
    if (doc.visibilityState === "hidden") fire();
  };
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("pagehide", fire);
  return () => {
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("pagehide", fire);
  };
}

/** Keeps the screen on while recording where supported; always safe to call. */
export async function keepScreenOn(
  nav: { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } } = navigator,
): Promise<() => void> {
  try {
    const lock = await nav.wakeLock?.request("screen");
    return () => void lock?.release().catch(() => {});
  } catch {
    return () => {};
  }
}
