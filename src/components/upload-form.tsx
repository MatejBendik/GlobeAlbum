"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  UploadCloud,
  X,
  Check,
  RotateCcw,
  Loader2,
  ImagePlus,
} from "lucide-react";
import { LIMITS } from "@/lib/limits";
import { photoUploadSchemaFor, PHOTO_ACCEPT } from "@/lib/validation";
import { deletePhotoAction } from "@/app/actions";
import { Button } from "./ui/button";
import { Item, ItemContent } from "./ui/item";

type Item = {
  id: string;
  file: File;
  status:
    "queued" | "uploading" | "processing" | "done" | "error" | "cancelled";
  progress: number;
  error?: string;
};
type Remote = {
  uploadId: string;
  photoId: string;
  uploadUrl: string;
  uploaded: boolean;
};
async function api<T>(
  url: string,
  body: unknown,
  signal: AbortSignal,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error ?? "Upload failed.");
  return value;
}
function PhotoPreview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (file.size > LIMITS.fileBytes) return;
    const value = URL.createObjectURL(file);
    setUrl(value);
    setFailed(false);
    return () => URL.revokeObjectURL(value);
  }, [file]);
  return url && !failed ? (
    <img
      src={url}
      alt={`Preview of ${file.name}`}
      loading="lazy"
      decoding="async"
      className="upload-preview"
      onError={() => setFailed(true)}
    />
  ) : (
    <span
      className="upload-preview upload-preview-fallback"
      role="img"
      aria-label={`Preview unavailable for ${file.name}`}
      title="This browser cannot preview this format."
    >
      <ImagePlus size={22} />
    </span>
  );
}
export function UploadForm({
  visitId,
  remaining,
  onUploaded,
  onBusyChange,
}: {
  visitId: string;
  remaining: number;
  onUploaded: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const schema = useMemo(() => photoUploadSchemaFor(remaining), [remaining]);
  const fileHint = useId();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { files: [] },
    mode: "onChange",
  });
  const [items, setItems] = useState<Item[]>([]),
    [busy, setBusy] = useState(false),
    [batchSize, setBatchSize] = useState(0);
  const selectedFiles = form.watch("files");
  const controllers = useRef(new Map<string, AbortController>()),
    requests = useRef(new Map<string, XMLHttpRequest>()),
    remotes = useRef(new Map<string, Remote>()),
    removals = useRef(new Map<string, Promise<void>>()),
    cancelled = useRef(new Set<string>());
  function update(id: string, patch: Partial<Item>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }
  async function removeRemote(id: string) {
    const pending = removals.current.get(id);
    if (pending) return pending;
    const remote = remotes.current.get(id);
    if (!remote) return;
    // Cancellation and the aborted request share one cleanup operation.
    const removal = deletePhotoAction(remote.photoId).then((result) => {
      if (result.error) throw new Error(result.error);
      remotes.current.delete(id);
    });
    removals.current.set(id, removal);
    try {
      await removal;
    } finally {
      removals.current.delete(id);
    }
  }
  async function process(item: Item) {
    if (cancelled.current.has(item.id)) return;
    const controller = new AbortController();
    controllers.current.set(item.id, controller);
    try {
      update(item.id, { status: "uploading", error: undefined, progress: 0 });
      let remote = remotes.current.get(item.id);
      if (!remote?.uploaded) {
        if (remote) await removeRemote(item.id);
        const result = await api<Omit<Remote, "uploaded">>(
          "/api/uploads",
          { visitId, size: item.file.size },
          controller.signal,
        );
        remote = { ...result, uploaded: false };
        remotes.current.set(item.id, remote);
        if (cancelled.current.has(item.id)) {
          await removeRemote(item.id);
          return;
        }
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          requests.current.set(item.id, xhr);
          xhr.open("PUT", remote!.uploadUrl);
          xhr.setRequestHeader("Content-Type", "application/octet-stream");
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable)
              update(item.id, {
                progress: Math.round((event.loaded / event.total) * 100),
              });
          };
          xhr.onload = () =>
            xhr.status >= 200 && xhr.status < 300
              ? resolve()
              : reject(
                  new Error(
                    "The upload was rejected or expired. Please retry.",
                  ),
                );
          xhr.onerror = () =>
            reject(new Error("Connection interrupted. Please retry."));
          xhr.onabort = () =>
            reject(new DOMException("Cancelled", "AbortError"));
          xhr.send(item.file);
        });
        remote.uploaded = true;
      }
      update(item.id, { status: "processing", progress: 100 });
      await api(`/api/uploads/${remote.uploadId}`, {}, controller.signal);
      if (cancelled.current.has(item.id)) {
        await removeRemote(item.id);
        return;
      }
      update(item.id, { status: "done" });
      onUploaded();
    } catch (error) {
      if (cancelled.current.has(item.id)) {
        update(item.id, { status: "cancelled" });
        try {
          await removeRemote(item.id);
        } catch {
          update(item.id, {
            error:
              "Cancelled. Remove the unfinished upload from this place if it is still listed.",
          });
        }
      } else
        update(item.id, {
          status: "error",
          error:
            error instanceof Error
              ? error.message
              : "Could not upload. Please retry.",
        });
    } finally {
      controllers.current.delete(item.id);
      requests.current.delete(item.id);
    }
  }
  async function submit({ files }: z.infer<typeof schema>) {
    setBatchSize(files.length);
    setBusy(true);
    onBusyChange?.(true);
    const added = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      status: "queued" as const,
      progress: 0,
    }));
    setItems((current) => [...current, ...added]);
    form.reset({ files: [] });
    try {
      for (const item of added) await process(item);
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  async function cancel(item: Item) {
    cancelled.current.add(item.id);
    requests.current.get(item.id)?.abort();
    controllers.current.get(item.id)?.abort();
    update(item.id, { status: "cancelled", error: undefined });
    try {
      await removeRemote(item.id);
      if (item.status === "error")
        setItems((current) => current.filter((row) => row.id !== item.id));
    } catch {
      update(item.id, {
        error:
          "Cancelled. Remove the unfinished upload from this place if it is still listed.",
      });
    }
    onUploaded();
  }
  const fileError =
    form.formState.errors.files?.message ??
    form.formState.errors.files?.find?.((error) => !!error?.message)?.message;
  return (
    <div className="upload-section">
      <form onSubmit={form.handleSubmit(submit)} className="form-stack">
        <Controller
          control={form.control}
          name="files"
          render={({ field }) => (
            <label
              className="upload-dropzone"
              data-disabled={busy || remaining <= 0}
            >
              <span className="upload-dropzone-icon">
                <ImagePlus size={22} aria-hidden="true" />
              </span>
              <span className="upload-dropzone-copy">
                <strong>Choose photos</strong>
                <span id={fileHint}>
                  JPEG, PNG, WebP or HEIC · up to 20 MB each
                </span>
              </span>
              <span className="upload-dropzone-action" aria-hidden="true">
                Browse files
              </span>
              <input
                aria-label="Choose photos"
                aria-describedby={fileHint}
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                ref={field.ref}
                onBlur={field.onBlur}
                disabled={busy || remaining <= 0}
                onChange={(event) => {
                  field.onChange([
                    ...field.value,
                    ...Array.from(event.target.files ?? []),
                  ]);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          )}
        />
        <p className="field-hint">
          {remaining} {remaining === 1 ? "photo slot" : "photo slots"}{" "}
          available. Original files are removed after processing.
        </p>
        {fileError && (
          <p role="alert" className="form-error">
            {fileError}
          </p>
        )}
        {selectedFiles.length > 0 && (
          <div className="selected-photos">
            <p className="text-sm">
              {selectedFiles.length}{" "}
              {selectedFiles.length === 1 ? "photo" : "photos"} selected
            </p>
            {selectedFiles.map((file, index) => (
              <Item
                className="selected-photo"
                key={`${file.name}:${file.lastModified}:${index}`}
              >
                <PhotoPreview file={file} />
                <ItemContent className="truncate">{file.name}</ItemContent>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove selected ${file.name}`}
                  onClick={() =>
                    form.setValue(
                      "files",
                      form.getValues("files").filter((_, i) => i !== index),
                      { shouldValidate: true },
                    )
                  }
                >
                  <X />
                </Button>
              </Item>
            ))}
          </div>
        )}
        <Button
          type="submit"
          disabled={busy || remaining <= 0 || !selectedFiles.length}
        >
          {busy ? <Loader2 className="animate-spin" /> : <UploadCloud />}
          {busy
            ? batchSize === 1
              ? "Uploading photo…"
              : "Uploading photos…"
            : selectedFiles.length === 1
              ? "Upload photo"
              : "Upload photos"}
        </Button>
      </form>
      {items.length > 0 && (
        <ul className="upload-queue" aria-live="polite">
          {items.map((item) => (
            <li key={item.id} data-status={item.status}>
              <div className="upload-item-main">
                <PhotoPreview file={item.file} />
                <span className="truncate">{item.file.name}</span>
                {item.status === "done" ? (
                  <Check
                    className="upload-complete"
                    size={16}
                    aria-hidden="true"
                  />
                ) : item.status === "error" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    aria-label={`Retry ${item.file.name}`}
                    onClick={async () => {
                      setBatchSize(1);
                      setBusy(true);
                      onBusyChange?.(true);
                      try {
                        await process(item);
                      } finally {
                        setBusy(false);
                        onBusyChange?.(false);
                      }
                    }}
                  >
                    <RotateCcw />
                  </Button>
                ) : (
                  item.status !== "cancelled" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Cancel ${item.file.name}`}
                      onClick={() => cancel(item)}
                    >
                      <X />
                    </Button>
                  )
                )}
                {item.status === "error" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => cancel(item)}
                  >
                    <X />
                  </Button>
                )}
              </div>
              <progress
                className="album-progress upload-progress"
                aria-label={`Upload progress for ${item.file.name}`}
                max={100}
                value={item.progress}
              />
              <p
                className={
                  item.status === "error" ? "form-error" : "field-hint"
                }
              >
                {item.error ??
                  {
                    queued: "Waiting…",
                    uploading: `Uploading ${item.progress}%`,
                    processing: "Preparing your photo…",
                    done: "Added to your globe",
                    cancelled: "Cancelled",
                    error: "Could not upload this photo.",
                  }[item.status]}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
