const MAX_SIDE = 1280;
/** Base64 characters: about 450 KB of image. */
const GOOD_SIZE = 600_000;

/** Any picture the browser can open, as a JPEG data URL small enough to store. Rejects when it cannot be read. */
export async function shrinkImage(file: Blob, maxSide = MAX_SIDE): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  // JPEG has no transparency: without this, a transparent logo gets a black background.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  let url = "";
  for (const quality of [0.85, 0.7, 0.5]) {
    url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= GOOD_SIZE) break;
  }
  return url;
}
