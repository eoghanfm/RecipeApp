export interface CompressedImageResult {
  blob: Blob;
  contentType: string;
  extension: "webp" | "jpg";
  width: number;
  height: number;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the selected image."));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Compresses an image file client-side via HTML Canvas, resizing so the longest
 * edge is at most `maxDimension` px and exporting as `image/webp` (~0.8 quality).
 */
export async function compressImageToWebP(
  file: File,
  maxDimension = 1200,
  quality = 0.8,
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file.");
  }

  let source: CanvasImageSource;
  let origWidth: number;
  let origHeight: number;
  let bitmap: ImageBitmap | null = null;

  if (typeof createImageBitmap === "function") {
    try {
      bitmap = await createImageBitmap(file);
      source = bitmap;
      origWidth = bitmap.width;
      origHeight = bitmap.height;
    } catch {
      const img = await loadImageElement(file);
      source = img;
      origWidth = img.naturalWidth || img.width;
      origHeight = img.naturalHeight || img.height;
    }
  } else {
    const img = await loadImageElement(file);
    source = img;
    origWidth = img.naturalWidth || img.width;
    origHeight = img.naturalHeight || img.height;
  }

  try {
    const longestSide = Math.max(origWidth, origHeight);
    const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(origWidth * scale));
    const targetHeight = Math.max(1, Math.round(origHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize image compressor.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
    if (webpBlob && webpBlob.type === "image/webp") {
      return {
        blob: webpBlob,
        contentType: "image/webp",
        extension: "webp",
        width: targetWidth,
        height: targetHeight,
      };
    }

    // Fallback for browsers without WebP canvas encoding support
    const jpegBlob = await canvasToBlob(canvas, "image/jpeg", 0.82);
    if (!jpegBlob) {
      throw new Error("Failed to compress image.");
    }

    return {
      blob: jpegBlob,
      contentType: "image/jpeg",
      extension: "jpg",
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    bitmap?.close();
  }
}
