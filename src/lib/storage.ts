/** Asks the browser not to evict cached model files; safe to call when unsupported. */
export async function requestPersistentStorage(storage: Pick<StorageManager, "persist"> | undefined): Promise<boolean> {
  try {
    return (await storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
