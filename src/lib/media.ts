/** Downscale an image source to a JPEG no larger than `max` on its long edge. */
export async function toJpeg(src: HTMLVideoElement | ImageBitmap, max = 1600): Promise<Blob> {
  const w = 'videoWidth' in src ? src.videoWidth : src.width
  const h = 'videoHeight' in src ? src.videoHeight : src.height
  const k = Math.min(1, max / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.round(w * k); c.height = Math.round(h * k)
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not encode the image.'))), 'image/jpeg', 0.86))
}
export async function fileToJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.')
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('This image format cannot be read here.') })
  try { return await toJpeg(bmp) } finally { bmp.close() }
}
