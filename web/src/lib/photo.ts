import { PHOTO_SIZE } from "@shared/people";
import { api } from "./api";

/** The square of the picture to keep: how far it is zoomed in, and where its middle is. */
export type Crop = { zoom: number; x: number; y: number };

export const openPicture = async (file: File) => {
  if (file.size > 25 * 1024 * 1024) throw new Error("That picture is too large. Choose one under 25 MB");
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That file couldn't be opened. Try a JPEG or PNG picture");
  }
};

/** Keeps the square inside the picture. */
export const within = (picture: ImageBitmap, { zoom, x, y }: Crop): Crop => {
  const side = Math.min(picture.width, picture.height) / zoom;
  const limit = (value: number, length: number) => Math.min(length - side / 2, Math.max(side / 2, value));
  return { zoom, x: limit(x, picture.width), y: limit(y, picture.height) };
};

export const paint = (canvas: HTMLCanvasElement, picture: ImageBitmap, { zoom, x, y }: Crop) => {
  const side = Math.min(picture.width, picture.height) / zoom;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, x - side / 2, y - side / 2, side, side, 0, 0, canvas.width, canvas.height);
};

/** A small JPEG. Drawing it again also leaves behind anything hidden in the file, such as where it was taken. */
export const shrink = (picture: ImageBitmap, crop: Crop) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  paint(canvas, picture, crop);
  return canvas.toDataURL("image/jpeg", 0.85);
};

/** `of` is "students/123", "teachers/123", or "account" for your own. */
export const uploadPhoto = (of: string, dataUrl: string) => api(`/${of}/photo`, { method: "PUT", body: { image: dataUrl.split(",")[1] } });
export const deletePhoto = (of: string) => api(`/${of}/photo`, { method: "DELETE" });
