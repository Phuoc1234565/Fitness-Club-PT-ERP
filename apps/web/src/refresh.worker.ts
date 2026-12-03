import { requestRefresh } from './refresh-request';

// A rotating request belongs to the origin, including while a document reloads.
// Keep only the in-flight result. Each subsequent restore revalidates at the API.
let pending: Promise<string> | undefined;
self.addEventListener('connect', event => {
  const [port] = (event as MessageEvent).ports;
  port.onmessage = async () => {
    pending ??= requestRefresh().finally(() => { pending = undefined; });
    try {
      port.postMessage({ accessToken: await pending });
    } catch {
      port.postMessage({ error: true });
    } finally {
      port.close();
    }
  };
});
