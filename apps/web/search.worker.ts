import { approximate, createIndex, search, type Index } from "./places";

let loading: Promise<Index> | undefined;
let latest = "";
self.onmessage = async ({
  data,
}: MessageEvent<{ url: string } | { query: string }>) => {
  try {
    if ("url" in data) {
      loading ??= fetch(data.url)
        .then((res) => {
          if (!res.ok) throw Error("Places unavailable");
          return res.json();
        })
        .then((file) => {
          const index = createIndex(file);
          // Prepare the house numbers before the first address.
          approximate(index, "x 1");
          return index;
        });
      await loading;
      self.postMessage({ ready: true });
      return;
    }
    const { query } = data;
    latest = query;
    const index = await loading!;
    // Let newer keystrokes arrive and answer only the last one.
    await new Promise((resolve) => setTimeout(resolve));
    if (query && query === latest) self.postMessage(search(index, query));
  } catch {
    self.postMessage({ failed: true });
  }
};
