import { Download, Printer } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

import { CARD, type CardInfo, cardEmblem, cardInk, cardLabel, cardLooks, cardPhoto, cardTexts, cardTints, cardWords } from "@shared/card";
import { emblem, logo } from "@shared/logo";
import { initials, tintOf } from "@shared/people";
import { downloadCard } from "../lib/card";
import { useSubmit, useUser } from "../lib/hooks";
import { Button, Dialog, DialogActions, DialogBody, Notice } from "./ui";

/** An identity card, the shape of a bank card. It looks the same in both themes, as it does on paper. */
export const IdCard = ({ card, photo = card.photo, className = "" }: { card: CardInfo; /** A picture that isn't saved yet. */ photo?: string | null; className?: string }) => {
  const id = useId();
  const [broken, setBroken] = useState<string | null>(null);
  const { stops, lights } = cardLooks[card.of];
  const [tint, ink] = cardTints[tintOf(card.name)] as [string, string];
  const { x, y, size, radius, border } = cardPhoto;
  return (
    <svg viewBox={`0 0 ${CARD.width} ${CARD.height}`} role="img" aria-label={cardLabel(card)} className={`id-card block h-auto w-full ${className}`}>
      <defs>
        <linearGradient id={`${id}band`} x1="0" y1="0" x2="0" y2="1">
          {stops.map((color, index) => (
            <stop key={color} offset={index / (stops.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
        {lights.map(({ color }, index) => (
          <radialGradient key={color} id={`${id}light${index}`}>
            <stop offset="0" stopColor={color} />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </radialGradient>
        ))}
        <clipPath id={`${id}top`}>
          <rect width={CARD.width} height={CARD.band} />
        </clipPath>
        <clipPath id={`${id}photo`}>
          <rect x={x} y={y} width={size} height={size} rx={radius} />
        </clipPath>
      </defs>
      <rect width={CARD.width} height={CARD.height} fill={cardInk.paper} />
      <g clipPath={`url(#${id}top)`}>
        <rect width={CARD.width} height={CARD.band} fill={`url(#${id}band)`} />
        {lights.map((light, index) => (
          <ellipse key={light.color} cx={light.x} cy={light.y} rx={light.rx} ry={light.ry} fill={`url(#${id}light${index})`} />
        ))}
      </g>
      <svg x={cardEmblem.x} y={cardEmblem.y} width={cardEmblem.size} height={cardEmblem.size} viewBox={logo.box}>
        <circle cx={logo.centre} cy={logo.centre} r={emblem.ring.r} fill={cardInk.paper} stroke={cardInk.text} strokeWidth={emblem.ring.width} />
        <g transform={emblem.transform}>
          {emblem.covers.map((d, index) => (
            <path key={d} d={d} fill={cardInk.logo[index]} />
          ))}
          <path d={logo.land} fill={cardInk.logo[2]} />
          <g fill="none" stroke={cardInk.text} strokeWidth={emblem.line} strokeLinejoin="round" strokeLinecap="round">
            <path d={emblem.globe} />
            <path d={emblem.book} fill={cardInk.paper} />
            <path d={emblem.lines} />
          </g>
        </g>
      </svg>
      <rect x={x - border} y={y - border} width={size + border * 2} height={size + border * 2} rx={radius + border} fill={cardInk.paper} />
      <g clipPath={`url(#${id}photo)`}>
        <rect x={x} y={y} width={size} height={size} fill={tint} />
        <text x={x + size / 2} y={y + size / 2 + 40} fontSize="110" fontWeight="500" textAnchor="middle" fill={ink}>
          {initials(card.name)}
        </text>
        {photo && photo !== broken && <image key={photo} href={photo} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMid slice" onError={() => setBroken(photo)} />}
      </g>
      {cardTexts(card).map((text) => (
        <text key={`${text.x} ${text.y}`} x={text.x} y={text.y} fontSize={text.size} fontWeight={text.weight} fill={text.color}>
          {text.text}
        </text>
      ))}
    </svg>
  );
};

/** Cards at their real size, eight to a sheet. They are only on the page while the print window is open. */
const PrintSheet = ({ cards, onDone }: { cards: CardInfo[]; onDone: () => void }) => {
  useEffect(() => {
    let gone = false;
    const print = async () => {
      await Promise.all(
        cards.map(({ photo }) => {
          if (!photo) return null;
          const image = new Image();
          image.src = photo;
          return image.decode().catch(() => null);
        })
      );
      await document.fonts.ready;
      if (gone) return;
      window.print();
      onDone();
    };
    void print();
    return () => {
      gone = true;
    };
    // Printed once, when the sheet appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div className="print-sheet" aria-hidden>
      {cards.map((card, index) => (
        <IdCard key={index} card={card} />
      ))}
    </div>,
    document.body
  );
};

export const PrintButton = ({ cards, children }: { cards: CardInfo[]; children: string }) => {
  const [printing, setPrinting] = useState(false);
  return (
    <>
      <Button variant="secondary" busy={printing} disabled={!cards.length} onClick={() => setPrinting(true)}>
        <Printer size={16} strokeWidth={1.6} aria-hidden />
        {children}
      </Button>
      {printing && <PrintSheet cards={cards} onDone={() => setPrinting(false)} />}
    </>
  );
};

export const DownloadButton = ({ card, variant }: { card: CardInfo; variant?: "secondary" }) => {
  const { submit, busy, message } = useSubmit(() => downloadCard(card));
  return (
    <>
      <Button variant={variant} busy={busy} onClick={() => submit()}>
        <Download size={16} strokeWidth={1.6} aria-hidden />
        Download picture
      </Button>
      {message && <Notice>{message}</Notice>}
    </>
  );
};

/** One card, with what can be done with it. */
export const CardDialog = ({ card, onClose }: { card: CardInfo; onClose: () => void }) => {
  const isHead = useUser().role === "hod";
  const missing = [!card.photo && "a photo", !card.phone && "a phone number", !card.address && "an address"].filter(Boolean) as string[];
  return (
    <Dialog wide title={cardWords[card.of].title} onClose={onClose}>
      <DialogBody>
        <IdCard card={card} className="ring-1 ring-line" />
        {missing.length > 0 && <p className="mt-4 text-sm text-text-2">{isHead ? `Edit the ${card.of} to add` : "Still without"} {missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}` : missing[0]}</p>}
      </DialogBody>
      <DialogActions>
        <PrintButton cards={[card]}>Print</PrintButton>
        <DownloadButton card={card} />
      </DialogActions>
    </Dialog>
  );
};
