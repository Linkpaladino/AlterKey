// Coalesce height changes and stop measuring as soon as the panel is disposed.
export function observeContentHeight(content, { setHeight, prepare, onPrepared, onError = console.warn }) {
  let active = true, resizing = false, desired = 0, applied = 0;
  let observer;
  let limit = Infinity;

  function stop() {
    if (!active) return;
    active = false;
    window.removeEventListener("pagehide", stop);
    observer?.disconnect();
  }

  async function resize() {
    if (!active || resizing) return;
    resizing = true;
    try {
      while (active && desired && desired !== applied) {
        const height = desired;
        await setHeight(height);
        applied = height;
      }
    } catch (error) {
      if (active) onError(error);
    } finally { resizing = false; }
  }

  function measure() {
    if (!active) return;
    const height = content.getBoundingClientRect().height;
    if (!height) return;
    desired = Math.min(limit, Math.ceil(height) + 2);
    void resize();
  }

  async function start() {
    try {
      if (prepare) {
        const result = await prepare();
        if (!active) return;
        limit = result;
        onPrepared?.(limit);
      }
      if (!active) return;
      observer = new ResizeObserver(measure);
      observer.observe(content);
      measure();
    } catch (error) {
      if (active) onError(error);
      stop();
    }
  }

  window.addEventListener("pagehide", stop, { once: true });
  void start();
  return stop;
}
