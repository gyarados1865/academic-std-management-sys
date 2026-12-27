import { CARD, type CardInfo, cardEmblem, cardFile, cardInk, cardLooks, cardPhoto, cardTexts, cardTints } from "@shared/card";
import { emblem, logo } from "@shared/logo";
import { initials, tintOf } from "@shared/people";

const FONT = '"Geist Variable", system-ui, sans-serif';

/** The picture, ready to draw. Without one the card shows initials. */
const openPhoto = async (src: string | null) => {
  if (!src) return null;
  const image = new Image();
  image.src = src;
  return image.decode().then(
    () => image,
    () => null
  );
};

const paintEmblem = (context: CanvasRenderingContext2D) => {
  const [left, top, side] = logo.box.split(" ").map(Number) as [number, number, number];
  const { centre } = logo;
  context.save();
  context.translate(cardEmblem.x, cardEmblem.y);
  context.scale(cardEmblem.size / side, cardEmblem.size / side);
  context.translate(-left, -top);
  context.beginPath();
  context.arc(centre, centre, emblem.ring.r, 0, Math.PI * 2);
  context.fillStyle = cardInk.paper;
  context.fill();
  context.lineWidth = emblem.ring.width;
  context.strokeStyle = cardInk.text;
  context.stroke();
  // The same numbers as emblem.transform.
  const { x, y, scale, fromX, fromY } = emblem.place;
  context.translate(x, y);
  context.scale(scale, scale);
  context.translate(-fromX, -fromY);
  emblem.covers.forEach((d, index) => {
    context.fillStyle = cardInk.logo[index]!;
    context.fill(new Path2D(d));
  });
  context.fillStyle = cardInk.logo[2]!;
  context.fill(new Path2D(logo.land));
  context.lineWidth = emblem.line;
  context.lineJoin = context.lineCap = "round";
  context.stroke(new Path2D(emblem.globe));
  context.fillStyle = cardInk.paper;
  context.fill(new Path2D(emblem.book));
  context.stroke(new Path2D(emblem.book));
  context.stroke(new Path2D(emblem.lines));
  context.restore();
};

/** The card as a PNG, twice the size it needs for print. */
export const cardPicture = async (card: CardInfo): Promise<Blob> => {
  const [photo] = await Promise.all([openPhoto(card.photo), document.fonts.load(`500 40px ${FONT}`), document.fonts.load(`400 24px ${FONT}`)]);
  const canvas = document.createElement("canvas");
  canvas.width = CARD.width * 2;
  canvas.height = CARD.height * 2;
  const context = canvas.getContext("2d")!;
  context.scale(2, 2);
  context.imageSmoothingQuality = "high";

  context.beginPath();
  context.roundRect(0, 0, CARD.width, CARD.height, CARD.radius);
  context.clip();
  context.fillStyle = cardInk.paper;
  context.fillRect(0, 0, CARD.width, CARD.height);

  const { stops, lights } = cardLooks[card.of];
  const band = context.createLinearGradient(0, 0, 0, CARD.band);
  stops.forEach((color, index) => band.addColorStop(index / (stops.length - 1), color));
  context.save();
  context.beginPath();
  context.rect(0, 0, CARD.width, CARD.band);
  context.clip();
  context.fillStyle = band;
  context.fillRect(0, 0, CARD.width, CARD.band);
  for (const { x, y, rx, ry, color } of lights) {
    context.save();
    context.translate(x, y);
    context.scale(rx, ry);
    const light = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, `${color}00`);
    context.fillStyle = light;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
  context.restore();
  paintEmblem(context);

  const { x, y, size, radius, border } = cardPhoto;
  context.fillStyle = cardInk.paper;
  context.beginPath();
  context.roundRect(x - border, y - border, size + border * 2, size + border * 2, radius + border);
  context.fill();
  context.save();
  context.beginPath();
  context.roundRect(x, y, size, size, radius);
  context.clip();
  const [tint, ink] = cardTints[tintOf(card.name)] as [string, string];
  context.fillStyle = tint;
  context.fillRect(x, y, size, size);
  if (photo) context.drawImage(photo, x, y, size, size);
  else {
    context.fillStyle = ink;
    context.font = `500 110px ${FONT}`;
    context.textAlign = "center";
    context.fillText(initials(card.name), x + size / 2, y + size / 2 + 40);
  }
  context.restore();

  context.textAlign = "left";
  for (const text of cardTexts(card)) {
    context.font = `${text.weight} ${text.size}px ${FONT}`;
    context.fillStyle = text.color;
    context.fillText(text.text, text.x, text.y);
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be made. Try printing it instead"))), "image/png"));
};

export const downloadCard = async (card: CardInfo) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await cardPicture(card));
  link.download = `${cardFile(card)}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
