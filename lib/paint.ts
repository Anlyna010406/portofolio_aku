/* Menyalin elemen halaman ke kanvas, tepat di tempatnya, supaya ikut terlihat lewat kaca. */

type Origin = { left: number; top: number };

/** `object-fit: cover` dan `object-position` ikut dihitung. Potongannya lewat clip, bukan lewat kotak
    sumber `drawImage`: ukuran asli gambar ber-`srcset` dilaporkan sudah dibagi kerapatannya. */
export function paintImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  origin: Origin,
) {
  if (!image.complete || !image.naturalWidth) return;
  const box = image.getBoundingClientRect();
  const left = box.left - origin.left;
  const top = box.top - origin.top;
  const { objectFit, objectPosition } = getComputedStyle(image);
  let { width, height } = box;
  if (objectFit === "cover") {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    width = image.naturalWidth * scale;
    height = image.naturalHeight * scale;
  }
  const [alongX, alongY] = objectPosition.split(" ").map((part) => parseFloat(part) / 100);
  context.save();
  context.beginPath();
  context.rect(left, top, box.width, box.height);
  context.clip();
  context.drawImage(
    image,
    left + (box.width - width) * alongX,
    top + (box.height - height) * alongY,
    width,
    height,
  );
  context.restore();
}
