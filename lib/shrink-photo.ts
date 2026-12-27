const LONGEST_SIDE = 2_000;
const MAX_BYTES = 900_000;

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

/**
 * Makes a photo small enough to upload while keeping receipt text readable.
 * Redrawing it also drops the location and other details phones store in a photo.
 * Null when the browser can't open the file.
 */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const canvas = document.createElement("canvas");
  let scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  for (let attempt = 0; attempt < 5; attempt++, scale *= 0.8) {
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const jpeg = await toJpeg(canvas, 0.82);
    if (jpeg && jpeg.size <= MAX_BYTES) return jpeg;
  }
  return null;
}
