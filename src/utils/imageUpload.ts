import { LIMITS } from '../types/game';

/**
 * Compresses a user-selected image file to a small square data URL (<= 14KB)
 * so it complies strictly with Firestore document size limits and rules.
 */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WebP).');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Không thể giải mã hình ảnh.'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const size = 96;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');

  const minDim = Math.min(img.width, img.height);
  const sx = (img.width - minDim) / 2;
  const sy = (img.height - minDim) / 2;
  ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

  let quality = 0.78;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > LIMITS.AVATAR_DATA_URL_MAX - 500 && quality > 0.2) {
    quality -= 0.12;
    output = canvas.toDataURL('image/jpeg', quality);
  }
  if (output.length > LIMITS.AVATAR_DATA_URL_MAX) {
    throw new Error('Ảnh sau khi nén vẫn quá lớn. Vui lòng chọn ảnh đơn giản hơn.');
  }
  return output;
}
