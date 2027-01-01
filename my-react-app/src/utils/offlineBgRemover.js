/**
 * Free 100% client-side offline background remover using HTML5 Canvas.
 * Uses perimeter color clustering + edge-seeded breadth-first flood fill
 * with gradient boundary protection and smooth edge feathering.
 */

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function loadBitmapFromUrl(url, fetchViaProxy) {
  const isSameOriginOrLocal =
    url.startsWith("/") ||
    url.startsWith("data:") ||
    url.startsWith("blob:") ||
    (typeof window !== "undefined" && url.startsWith(window.location.origin));

  const resolveBlobUrl = async () => {
    if (isSameOriginOrLocal) {
      return { src: url, revoke: false };
    }
    try {
      const directRes = await fetch(url, { mode: "cors" });
      if (directRes.ok) {
        const blob = await directRes.blob();
        return { src: URL.createObjectURL(blob), revoke: true };
      }
    } catch {
      // Fallback to authenticated backend proxy for CORS-restricted hosts
    }
    if (fetchViaProxy) {
      const proxyRes = await fetchViaProxy(url);
      if (proxyRes?.ok) {
        const blob = await proxyRes.blob();
        return { src: URL.createObjectURL(blob), revoke: true };
      }
    }
    throw new Error("Could not load image pixels for offline background removal.");
  };

  return resolveBlobUrl().then(
    ({ src, revoke }) =>
      new Promise((resolve, reject) => {
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          if (revoke) URL.revokeObjectURL(src);
          resolve(img);
        };
        img.onerror = () => {
          if (revoke) URL.revokeObjectURL(src);
          reject(new Error("Failed to decode image for background removal."));
        };
        img.src = src;
      })
  );
}

function sampleBorderPalette(data, w, h) {
  const samples = [];
  const stepX = Math.max(1, Math.floor(w / 24));
  const stepY = Math.max(1, Math.floor(h / 24));

  const pushSample = (x, y) => {
    const idx = (y * w + x) * 4;
    if (data[idx + 3] < 20) return;
    samples.push([data[idx], data[idx + 1], data[idx + 2]]);
  };

  for (let x = 0; x < w; x += stepX) {
    pushSample(x, 0);
    pushSample(x, Math.min(h - 1, 2));
    pushSample(x, h - 1);
    pushSample(x, Math.max(0, h - 3));
  }
  for (let y = 0; y < h; y += stepY) {
    pushSample(0, y);
    pushSample(Math.min(w - 1, 2), y);
    pushSample(w - 1, y);
    pushSample(Math.max(0, w - 3), y);
  }
  return samples;
}

function minDistToPalette(r, g, b, palette) {
  let best = 9999;
  for (let i = 0; i < palette.length; i++) {
    const [pr, pg, pb] = palette[i];
    const d = colorDistance(r, g, b, pr, pg, pb);
    if (d < best) best = d;
  }
  return best;
}

export async function removeBackgroundOffline(sourceUrl, fetchViaProxy) {
  if (!sourceUrl) {
    throw new Error("Source image URL is required.");
  }

  const img = await loadBitmapFromUrl(sourceUrl, fetchViaProxy);
  const maxDim = 920;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(16, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(16, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  const palette = sampleBorderPalette(data, w, h);
  if (!palette.length) {
    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    return new File([blob], "bg-removed.png", { type: "image/png" });
  }

  // BFS flood-fill starting strictly from image perimeter pixels
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const bgPaletteTol = 64;
  const neighborStepTol = 34;

  const enqueueBorder = (x, y) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    visited[pos] = 1;
    const idx = pos * 4;
    if (data[idx + 3] < 20 || minDistToPalette(data[idx], data[idx + 1], data[idx + 2], palette) <= bgPaletteTol) {
      isBg[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueBorder(x, 0);
    enqueueBorder(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueueBorder(0, y);
    enqueueBorder(w - 1, y);
  }

  const dirs = [-1, 1, -w, w];
  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    const cr = data[idx];
    const cg = data[idx + 1];
    const cb = data[idx + 2];
    const x = pos % w;
    const y = (pos - x) / w;

    for (let d = 0; d < 4; d++) {
      if (d === 0 && x === 0) continue;
      if (d === 1 && x === w - 1) continue;
      if (d === 2 && y === 0) continue;
      if (d === 3 && y === h - 1) continue;

      const nPos = pos + dirs[d];
      if (visited[nPos]) continue;

      const nIdx = nPos * 4;
      const nr = data[nIdx];
      const ng = data[nIdx + 1];
      const nb = data[nIdx + 2];
      const na = data[nIdx + 3];

      const stepDist = colorDistance(cr, cg, cb, nr, ng, nb);
      const palDist = minDistToPalette(nr, ng, nb, palette);
      if (na < 20 || (palDist <= bgPaletteTol && stepDist <= neighborStepTol)) {
        visited[nPos] = 1;
        isBg[nPos] = 1;
        queue[tail++] = nPos;
      }
    }
  }

  // Soft feather pass on immediate boundary pixels adjacent to background
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pos = y * w + x;
      const idx = pos * 4;
      if (isBg[pos]) {
        data[idx + 3] = 0;
        continue;
      }
      const touchesBg =
        (x > 0 && isBg[pos - 1]) ||
        (x < w - 1 && isBg[pos + 1]) ||
        (y > 0 && isBg[pos - w]) ||
        (y < h - 1 && isBg[pos + w]);

      if (touchesBg) {
        const palDist = minDistToPalette(data[idx], data[idx + 1], data[idx + 2], palette);
        if (palDist < bgPaletteTol * 1.35) {
          const factor = Math.max(0.15, Math.min(1, (palDist - bgPaletteTol * 0.5) / (bgPaletteTol * 0.85)));
          data[idx + 3] = Math.round(data[idx + 3] * factor);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const pngBlob = await new Promise((res) => canvas.toBlob(res, "image/png"));
  if (!pngBlob) {
    throw new Error("Could not export transparent PNG.");
  }
  return new File([pngBlob], `meltora-nobg-${Date.now()}.png`, { type: "image/png" });
}
