"use client";

const MAX_WIDTH = 1600;
const MAX_HEIGHT = 1600;
const QUALITY = 0.75;
/** Hard ceiling for the stored data URL (~1.5 MB of text) so localStorage never fills up. */
export const MAX_BACKGROUND_CHARS = 1_500_000;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

/** Resize (max 1600px wide) and JPEG-compress (0.75) an uploaded photo with an HTML5 canvas. */
export async function compressBackground(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (JPG, PNG, HEIC, WebP…).");
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth, MAX_HEIGHT / img.naturalHeight);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("This browser cannot process images.");
  g.fillStyle = "#ffffff"; // flatten transparent PNGs
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  let q = QUALITY;
  let out = canvas.toDataURL("image/jpeg", q);
  // Very detailed photos: step quality down until it fits the budget.
  while (out.length > MAX_BACKGROUND_CHARS && q > 0.4) {
    q -= 0.1;
    out = canvas.toDataURL("image/jpeg", q);
  }
  if (out.length > MAX_BACKGROUND_CHARS) throw new Error("That image is too detailed to store. Try a smaller photo.");
  return out;
}
