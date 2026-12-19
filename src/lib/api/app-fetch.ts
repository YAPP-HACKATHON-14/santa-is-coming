// Only the local server can opt the rendered page into the in-tab simulator.
export function isBrowserPreview() {
  return process.env.NODE_ENV === "development" && typeof document !== "undefined"
    && document.body.dataset.localPreview === "true";
}

export async function appFetch(path: string, options: RequestInit) {
  if (isBrowserPreview()) {
    const { previewRequest } = await import("../preview/requests");
    options.signal?.throwIfAborted();
    return previewRequest(path, options);
  }
  return fetch(path, options);
}
