const MAX_FIRESTORE_IMAGE_CHARS = 48_000;

function compressCanvasUnderLimit(
  img: HTMLImageElement,
  startSize: number,
  startQuality: number
): string {
  const sizes = [startSize, 240, 192, 144];
  const qualities = [startQuality, 0.72, 0.6, 0.48, 0.36];

  const minSide = Math.min(img.width, img.height);
  const sx = (img.width - minSide) / 2;
  const sy = (img.height - minSide) / 2;

  for (const size of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= MAX_FIRESTORE_IMAGE_CHARS) {
        return dataUrl;
      }
    }
  }

  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = 128;
  fallbackCanvas.height = 128;
  const ctx = fallbackCanvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 128, 128);
  return fallbackCanvas.toDataURL('image/jpeg', 0.32).slice(0, MAX_FIRESTORE_IMAGE_CHARS);
}

function readAndProcessSquareImage(
  file: File,
  targetSize: number,
  startQuality: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Invalid image file'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const compressed = compressCanvasUnderLimit(img, targetSize, startQuality);
        if (!compressed) {
          reject(new Error('Could not process image'));
          return;
        }
        resolve(compressed);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function processAvatarFile(file: File): Promise<string> {
  return readAndProcessSquareImage(file, 256, 0.84);
}

export function processRoomCoverFile(file: File): Promise<string> {
  return readAndProcessSquareImage(file, 320, 0.84);
}
