interface ConnectionInfo {
  saveData?: boolean;
  type?: string;
  effectiveType?: string;
}

/** True when the browser reports cellular, data-saver or a slow connection. Unknown (no API) counts as not metered. */
export function isMeteredConnection(nav: { connection?: ConnectionInfo } = navigator as { connection?: ConnectionInfo }): boolean {
  const c = nav.connection;
  if (!c) return false;
  return c.saveData === true || c.type === "cellular" || /^(slow-2g|2g|3g)$/.test(c.effectiveType ?? "");
}
