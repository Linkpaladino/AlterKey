// A small, padded alpha mask can be passed to SkSL without a texture or upload.
export const MASK_SIZE = 30;
const PADDING = 3;
const SCAN_SIZE = 256;
const ALPHA_THRESHOLD = 20;
export const CACHE_LIMIT = 128;
const inFlight = new Map();
const cache = new Map();

function canvas(width, height) {
  const result = document.createElement("canvas");
  result.width = width;
  result.height = height;
  return result;
}

async function loadImage(url) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      finish(new Error("Image load timed out"));
      image.removeAttribute("src");
    }, 8000);
    function finish(error) {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (error) reject(error);
      else resolve();
    }
    image.onload = () => finish();
    image.onerror = () => finish(new Error("Image unavailable or blocked by CORS"));
    image.src = url;
  });
  return image;
}

export function findAlphaBounds(data, width, height) {
  let left = width, top = height, right = -1, bottom = -1;
  let hasTransparency = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < ALPHA_THRESHOLD) hasTransparency = true;
      if (alpha < ALPHA_THRESHOLD) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || !hasTransparency) {
    throw new Error("A visible image with a transparent background is required");
  }
  return { left, top, right: right + 1, bottom: bottom + 1 };
}

function blurAlpha(data, size) {
  const result = new Uint8Array(size * size);
  const weights = [1, 2, 1];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const px = x + dx, py = y + dy;
          if (px < 0 || px >= size || py < 0 || py >= size) continue;
          sum += data[(py * size + px) * 4 + 3] * weights[dx + 1] * weights[dy + 1];
        }
      }
      result[y * size + x] = Math.round(sum / 16 / 255 * 15);
    }
  }
  return result;
}

export function extractMask(image) {
  const ratio = Math.min(1, SCAN_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * ratio));
  const height = Math.max(1, Math.round(image.naturalHeight * ratio));
  const scan = canvas(width, height);
  const scanContext = scan.getContext("2d", { willReadFrequently: true });
  scanContext.drawImage(image, 0, 0, width, height);
  const bounds = findAlphaBounds(scanContext.getImageData(0, 0, width, height).data, width, height);
  const mask = canvas(MASK_SIZE, MASK_SIZE);
  const context = mask.getContext("2d", { willReadFrequently: true });
  const innerSize = MASK_SIZE - 2 * PADDING;
  context.drawImage(scan, bounds.left, bounds.top, bounds.right - bounds.left,
    bounds.bottom - bounds.top, PADDING, PADDING, innerSize, innerSize);
  return {
    bounds: {
      left: bounds.left / width, top: bounds.top / height,
      right: bounds.right / width, bottom: bounds.bottom / height,
    },
    alpha: blurAlpha(context.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data, MASK_SIZE),
  };
}

export function getShadowMask(url) {
  if (cache.has(url)) {
    const pending = cache.get(url);
    cache.delete(url);
    cache.set(url, pending); // Keep recently used silhouettes in the cache.
    return pending;
  }
  if (inFlight.has(url)) return inFlight.get(url);
  const pending = loadImage(url).then(extractMask);
  inFlight.set(url, pending);
  pending.then(() => {
    inFlight.delete(url);
    cache.set(url, pending);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  }, () => inFlight.delete(url));
  return pending;
}
