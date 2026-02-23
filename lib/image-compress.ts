/**
 * @module ImageCompress
 * @description 客户端图片压缩工具
 */

export interface CompressResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
}

/**
 * @description Canvas 缩放 + WebP 转换，返回压缩后的 Blob
 */
export const compressImage = (file: File): Promise<CompressResult> =>
  new Promise((resolve, reject) => {
    const originalSize = file.size;
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      let w = img.width;
      let h = img.height;
      const maxDim = 1920;

      if (w > maxDim || h > maxDim) {
        const r = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * r);
        h = Math.round(h * r);
      }

      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      if (!ctx) { reject(new Error("Canvas 上下文创建失败")); return; }

      ctx.drawImage(img, 0, 0, w, h);
      c.toBlob(
        (blob) => {
          if (!blob) { reject(new Error("Blob 转换失败")); return; }
          resolve({ blob, originalSize, compressedSize: blob.size });
        },
        "image/webp",
        0.8
      );
    };

    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("图片加载失败")); };
    img.src = url;
  });
