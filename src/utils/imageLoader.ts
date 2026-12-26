/**
 * Downscales an image data URL to fit within maxDim while preserving aspect ratio.
 */
export function downscaleDataUrl(
  dataUrl: string,
  maxDim = 560,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Tệp không phải hình ảnh hợp lệ.'));
    img.onload = () => {
      if (img.width <= 0 || img.height <= 0) {
        reject(new Error('Tệp hình ảnh bị lỗi hoặc kích thước bằng 0.'));
        return;
      }
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        canvas.width = 0;
        canvas.height = 0;
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const output = canvas.toDataURL('image/jpeg', quality);
      canvas.width = 0;
      canvas.height = 0;
      resolve(output);
    };
    img.src = dataUrl;
  });
}

/**
 * Reads an image file and downscales it to fit within maxDim while preserving aspect ratio.
 */
export function readAndResizeImage(file: File, maxDim = 560): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      downscaleDataUrl(reader.result as string, maxDim).then(resolve, reject);
    };
    reader.readAsDataURL(file);
  });
}
