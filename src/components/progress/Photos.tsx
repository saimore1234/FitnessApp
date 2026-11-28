"use client";

import { Camera, Eye, EyeOff, Lock, Trash2 } from "lucide-react";
import { useEffect, useState, type ChangeEvent } from "react";
import { useData } from "@/components/DataProvider";
import { Button, Card, Empty, Field, IconButton, Input, inputClass, SectionTitle, Toggle } from "@/components/ui";
import { diffDays, formatDate } from "@/lib/time";
import type { ProgressPhoto } from "@/lib/types";
import { uid } from "@/lib/uid";

const MAX_EDGE = 1400;

/** Re-encodes as JPEG: smaller, and drops EXIF data such as GPS location. */
async function prepare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read this image."))), "image/jpeg", 0.85),
  );
}

function PrivatePhoto({ photo, hidden }: { photo: ProgressPhoto; hidden: boolean }) {
  const { store } = useData();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    let active = true;
    store.photoUrl(photo.path).then(
      (u) => active && setUrl(u),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [store, photo.path]);

  const blurred = hidden && !revealed;
  return (
    <button
      type="button"
      onClick={() => setRevealed(!revealed)}
      aria-label={`${blurred ? "Reveal" : "Hide"} ${photo.pose} photo from ${formatDate(photo.date)}`}
      className="bg-card-2 relative block aspect-[3/4] w-full overflow-hidden rounded-xl"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private signed or blob URL
        <img src={url} alt="" className={`size-full object-cover transition ${blurred ? "scale-110 blur-2xl" : ""}`} />
      ) : (
        <span className="text-muted text-xs">{failed ? "Unavailable" : "Loading…"}</span>
      )}
      {url && blurred && (
        <span className="absolute inset-0 grid place-items-center text-white drop-shadow">
          <Eye />
        </span>
      )}
    </button>
  );
}

export function Photos() {
  const { data, settings, today, store, save, remove, saveSettings, notify } = useData();
  const [pose, setPose] = useState<ProgressPhoto["pose"]>("front");
  const [date, setDate] = useState(today.date);
  const [busy, setBusy] = useState(false);
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");

  const photos = [...data.progress_photos].sort((a, b) => b.date.localeCompare(a.date));
  const samePose = photos.filter((p) => p.pose === pose).reverse();
  const first = samePose.find((p) => p.id === before) ?? samePose[0];
  const second = samePose.find((p) => p.id === after) ?? samePose.at(-1);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return notify("That image is too large.");
    setBusy(true);
    try {
      const path = await store.uploadPhoto(await prepare(file), `${date}-${pose}.jpg`);
      await save("progress_photos", { id: uid(), date, pose, path, notes: "" });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function destroy(photo: ProgressPhoto) {
    if (!confirm("Delete this photo permanently?")) return;
    try {
      // File first: if this fails the row stays and deletion can be retried.
      await store.removePhoto(photo.path);
      await remove("progress_photos", photo.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete the photo.");
    }
  }

  return (
    <>
      <Card className="space-y-3">
        <SectionTitle>
          <span className="flex items-center gap-2">
            <Lock className="size-4" /> Progress photos
          </span>
        </SectionTitle>
        <p className="text-muted text-sm">
          {store.mode === "supabase"
            ? "Stored in your private bucket. Only your account can open them."
            : "Stored only in this browser on this device."}
        </p>
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <EyeOff className="size-4" /> Blur until tapped
          </span>
          <Toggle label="Blur photos until tapped" checked={settings.blurPhotos} onChange={(blurPhotos) => void saveSettings({ blurPhotos })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Photo date">
            <Input type="date" value={date} max={today.date} onChange={(e) => setDate(e.target.value || today.date)} />
          </Field>
          <Field label="Angle">
            <select
              className={inputClass}
              value={pose}
              onChange={(e) => {
                setPose(e.target.value as ProgressPhoto["pose"]);
                setBefore("");
                setAfter("");
              }}
            >
              <option value="front">Front</option>
              <option value="side">Side</option>
              <option value="back">Back</option>
            </select>
          </Field>
        </div>
        <label className="bg-accent-soft text-accent flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl font-medium focus-within:outline-2">
          <Camera className="size-4" /> {busy ? "Uploading…" : "Add photo"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={upload} />
        </label>
      </Card>

      {samePose.length >= 2 && first && second && (
        <Card>
          <SectionTitle aside={`${Math.abs(diffDays(first.date, second.date))} days apart`}>Compare ({pose})</SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {[
              { photo: first, set: setBefore, label: "Earlier photo" },
              { photo: second, set: setAfter, label: "Later photo" },
            ].map(({ photo, set, label }) => (
              <div key={label} className="space-y-2">
                <select aria-label={label} className={inputClass} value={photo.id} onChange={(e) => set(e.target.value)}>
                  {samePose.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatDate(p.date)}
                    </option>
                  ))}
                </select>
                <PrivatePhoto key={photo.id} photo={photo} hidden={settings.blurPhotos} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle aside={`${photos.length}`}>All photos</SectionTitle>
        {!photos.length && <Empty>No photos yet. A monthly front, side and back set works well.</Empty>}
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <div key={p.id}>
              <PrivatePhoto photo={p} hidden={settings.blurPhotos} />
              <div className="text-muted flex items-center justify-between text-xs">
                <span>
                  {formatDate(p.date)} · {p.pose}
                </span>
                <IconButton label="Delete photo" className="size-8!" onClick={() => void destroy(p)}>
                  <Trash2 className="size-3.5" />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
        {photos.length > 0 && settings.blurPhotos && (
          <Button small variant="ghost" className="mt-2 w-full" onClick={() => location.reload()}>
            Hide all again
          </Button>
        )}
      </Card>
    </>
  );
}
