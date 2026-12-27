import { Camera } from "lucide-react";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { type Person, PHOTO_SIZE, initials, photoPath, tintOf } from "@shared/people";
import { queryClient } from "../lib/api";
import { type Crop, openPicture, paint, shrink, uploadPhoto, within } from "../lib/photo";
import { Presence } from "./motion";
import { Button, Dialog, DialogActions, DialogBody, IconButton, Notice, useToast } from "./ui";

/** Someone's photo, or their initials. The name is always beside it, so it stays silent for screen readers. */
export const Avatar = ({ person, size = 32, src }: { person: Person; size?: number; src?: string | null }) => {
  const photo = src ?? photoPath(person);
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span
      aria-hidden
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-medium select-none tint-${tintOf(person.name)}`}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}
    >
      {initials(person.name)}
      {photo && photo !== broken && (
        <img key={photo} src={photo} alt="" loading="lazy" decoding="async" onError={() => setBroken(photo)} className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
};

/** Picture, then name, then a quieter line: how a person looks in every list. */
export const PersonLine = ({ person, size = 32, children }: { person: Person; size?: number; children: ReactNode }) => (
  <span className="flex min-w-0 items-center gap-3">
    <Avatar person={person} size={size} />
    <span className="min-w-0">{children}</span>
  </span>
);

/** Saves a photo as soon as it is chosen, and shows it while that takes. */
export const usePhotoSaver = (record: string) => {
  const toast = useToast();
  const [saving, setSaving] = useState<string | null>(null);
  const save = async (dataUrl: string) => {
    setSaving(dataUrl);
    try {
      await uploadPhoto(record, dataUrl);
      await queryClient.invalidateQueries();
      toast("Photo saved", { saved: true });
    } catch (error) {
      toast((error as Error).message);
    } finally {
      setSaving(null);
    }
  };
  return { saving, save };
};

const CropDialog = ({ picture, onDone, onClose }: { picture: ImageBitmap; onDone: (dataUrl: string) => void; onClose: () => void }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const grabbed = useRef<{ x: number; y: number } | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: picture.width / 2, y: picture.height / 2 });
  const move = (change: (now: Crop) => Crop) => setCrop((now) => within(picture, change(now)));

  useEffect(() => {
    if (canvas.current) paint(canvas.current, picture, crop);
  }, [picture, crop]);

  const drag = (event: PointerEvent<HTMLCanvasElement>) => {
    const last = grabbed.current;
    if (!last) return;
    grabbed.current = { x: event.clientX, y: event.clientY };
    const { width } = event.currentTarget.getBoundingClientRect();
    move((now) => {
      const scale = Math.min(picture.width, picture.height) / now.zoom / width;
      return { ...now, x: now.x - (event.clientX - last.x) * scale, y: now.y - (event.clientY - last.y) * scale };
    });
  };

  return (
    <Dialog title="Position the photo" note="Drag it, or use the arrow keys" onClose={onClose}>
      <DialogBody>
        <canvas
          ref={canvas}
          width={PHOTO_SIZE}
          height={PHOTO_SIZE}
          tabIndex={0}
          role="img"
          aria-label="The photo as it will be saved. Use the arrow keys to move it."
          className="mx-auto block aspect-square w-full max-w-64 cursor-grab touch-none rounded-full bg-raised ring-1 ring-line active:cursor-grabbing"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            grabbed.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerMove={drag}
          onPointerUp={() => (grabbed.current = null)}
          onPointerCancel={() => (grabbed.current = null)}
          onKeyDown={(event) => {
            const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
            if (!step) return;
            event.preventDefault();
            const by = picture.width / 40;
            move((now) => ({ ...now, x: now.x + step[0]! * by, y: now.y + step[1]! * by }));
          }}
        />
        <label className="mx-auto mt-5 flex max-w-64 items-center gap-3 text-sm text-text-2">
          Zoom
          <input
            type="range"
            min={1}
            max={4}
            step={0.02}
            value={crop.zoom}
            onChange={(event) => move((now) => ({ ...now, zoom: Number(event.target.value) }))}
            className="min-w-0 flex-1"
          />
        </label>
      </DialogBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onDone(shrink(picture, crop))}>Use photo</Button>
      </DialogActions>
    </Dialog>
  );
};

/** Choosing a picture and framing the face. `onPick` gets a small JPEG as a data URL. */
export const PhotoButton = ({ person, size, src, onPick }: { person: Person; size: number; src?: string | null; onPick: (dataUrl: string) => void }) => {
  const input = useRef<HTMLInputElement>(null);
  const [picture, setPicture] = useState<ImageBitmap | null>(null);
  const [problem, setProblem] = useState("");
  const has = Boolean(src ?? person.photoId);

  const choose = async (file?: File) => {
    if (!file) return;
    setProblem("");
    try {
      setPicture(await openPicture(file));
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  return (
    <div
      className="relative shrink-0"
      style={{ width: size }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void choose(event.dataTransfer.files[0]);
      }}
    >
      <Avatar person={person} size={size} src={src} />
      <IconButton
        label={has ? "Change photo" : "Add a photo"}
        onClick={() => input.current?.click()}
        className="absolute! -right-1 -bottom-1 rounded-full! bg-card! shadow-float ring-1 ring-line hover:bg-raised!"
      >
        <Camera size={16} strokeWidth={1.5} aria-hidden />
      </IconButton>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {problem && (
        <div className="absolute top-full left-0 z-10 mt-3 w-64">
          <Notice>{problem}</Notice>
        </div>
      )}
      <Presence>
        {picture && (
          <CropDialog
            picture={picture}
            onClose={() => setPicture(null)}
            onDone={(dataUrl) => {
              setPicture(null);
              onPick(dataUrl);
            }}
          />
        )}
      </Presence>
    </div>
  );
};
