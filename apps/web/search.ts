import type { Answer } from "./places";

// The list is long, so another thread reads and searches it.
let worker: Worker | undefined;
type Reply = { ready: true } | { failed: true } | Answer;
export function connect(receive: (reply: Reply) => void) {
  const current = (worker ??= new Worker(
    new URL("./search.worker.ts", import.meta.url),
    { type: "module" },
  ));
  const failed = () => {
    current.terminate();
    if (worker === current) worker = undefined;
    receive({ failed: true });
  };
  const listen = ({ data }: MessageEvent<Reply>) =>
    "failed" in data ? failed() : receive(data);
  current.addEventListener("message", listen);
  current.addEventListener("error", failed);
  current.postMessage({ url: new URL("places.json", document.baseURI).href });
  return {
    ask: (query: string) => current.postMessage({ query }),
    close: () => {
      current.removeEventListener("message", listen);
      current.removeEventListener("error", failed);
    },
  };
}
