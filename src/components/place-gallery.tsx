"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MapPin,
  Plus,
  Trash2,
  Star,
  CalendarDays,
  Loader2,
} from "lucide-react";
import type {
  ActionResult,
  GalleryDto,
  PhotoDto,
  PlaceDto,
  VisitDto,
} from "@/lib/types";
import { countryName, COUNTRIES } from "@/lib/countries";
import { demoGallery } from "@/lib/demo";
import {
  captionAction,
  countryAction,
  coverAction,
  deletePhotoAction,
  deleteVisitAction,
} from "@/app/actions";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { UploadForm } from "./upload-form";
import { VisitForm } from "./place-form";
import { ConfirmDialog } from "./confirm-dialog";

const MAX_CACHED_DISPLAY_IMAGES = 3;

type DisplayCacheState = {
  mountedIds: string[];
  loadedIds: string[];
};

function crossOriginImageHost(url: string | null | undefined) {
  if (!url || (!url.startsWith("https://") && !url.startsWith("http://")))
    return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function canWarmImages() {
  if (typeof navigator === "undefined") return false;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData) return false;
  if (
    connection?.effectiveType === "slow-2g" ||
    connection?.effectiveType === "2g"
  )
    return false;
  return true;
}

function upsertMountedId(
  state: DisplayCacheState,
  targetId: string,
  protectedId?: string,
): DisplayCacheState {
  const withoutTarget = state.mountedIds.filter((id) => id !== targetId);
  const nextMounted = [...withoutTarget, targetId];
  let evicted: string | undefined;
  if (nextMounted.length > MAX_CACHED_DISPLAY_IMAGES) {
    const evictIndex = nextMounted.findIndex(
      (id) => id !== targetId && id !== protectedId,
    );
    if (evictIndex !== -1) {
      [evicted] = nextMounted.splice(evictIndex, 1);
    }
  }
  const sameOrder =
    nextMounted.length === state.mountedIds.length &&
    nextMounted.every((id, i) => id === state.mountedIds[i]);
  if (sameOrder && !evicted) return state;
  return {
    mountedIds: nextMounted,
    loadedIds: evicted
      ? state.loadedIds.filter((id) => id !== evicted)
      : state.loadedIds,
  };
}

export function PlaceGallery({
  place,
  owner,
  demo,
  remaining,
  onClose,
  onChanged,
  galleryUrl,
  albumStyle = false,
}: {
  place: PlaceDto;
  owner: boolean;
  demo: boolean;
  remaining: number;
  onClose: () => void;
  onChanged: () => void;
  galleryUrl?: string;
  albumStyle?: boolean;
}) {
  const imageOrigin = demo ? null : crossOriginImageHost(place.coverUrl);
  if (imageOrigin) preconnect(imageOrigin);

  const [gallery, setGallery] = useState<GalleryDto | null>(() =>
      demo ? demoGallery(place.id) : null,
    ),
    [index, setIndex] = useState(0),
    [error, setError] = useState(""),
    [imageError, setImageError] = useState(false),
    [revision, setRevision] = useState(0);
  const [displayCache, setDisplayCache] = useState<DisplayCacheState>({
    mountedIds: [],
    loadedIds: [],
  });
  const [renewingDisplayIds, setRenewingDisplayIds] = useState<string[]>([]);
  const [displayRetries, setDisplayRetries] = useState<Record<string, number>>(
    {},
  );
  const [thumbRetries, setThumbRetries] = useState<Record<string, number>>({});
  const [uploadOpen, setUploadOpen] = useState(false),
    [uploadBusy, setUploadBusy] = useState(false),
    [visitOpen, setVisitOpen] = useState(false),
    [editingVisit, setEditingVisit] = useState<VisitDto | undefined>(),
    [uploadVisit, setUploadVisit] = useState("");
  const touch = useRef<{ id: number | null; x: number; y: number } | null>(
      null,
    ),
    lastPlaceId = useRef(place.id),
    activePhotoId = useRef<string | undefined>(undefined),
    renewed = useRef(new Set<string>()),
    renewedThumbs = useRef(new Set<string>()),
    pendingDisplayRenewal = useRef(new Set<string>()),
    pendingThumbRenewal = useRef(new Set<string>()),
    loadedDisplayUrls = useRef(new Map<string, string>()),
    loadedThumbUrls = useRef(new Map<string, string>());
  const galleryTrigger = useRef<HTMLElement | null>(null);
  const galleryTitle = useRef<HTMLHeadingElement>(null);
  const uploadTrigger = useRef<HTMLButtonElement | null>(null);
  const refresh = useCallback(() => {
    setRevision((value) => value + 1);
    onChanged();
  }, [onChanged]);
  useEffect(() => {
    const controller = new AbortController();
    if (lastPlaceId.current !== place.id) {
      lastPlaceId.current = place.id;
      renewed.current.clear();
      renewedThumbs.current.clear();
      pendingDisplayRenewal.current.clear();
      pendingThumbRenewal.current.clear();
      loadedDisplayUrls.current.clear();
      loadedThumbUrls.current.clear();
      setIndex(0);
      setImageError(false);
      setDisplayCache({ mountedIds: [], loadedIds: [] });
      setRenewingDisplayIds([]);
      setDisplayRetries({});
      setThumbRetries({});
      if (!demo) setGallery(null);
    }
    setError("");
    if (demo) {
      setGallery(demoGallery(place.id));
      return;
    }
    fetch(galleryUrl ?? `/api/places/${place.id}/gallery`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        let value: unknown = null;
        try {
          value = await response.json();
        } catch {
          value = null;
        }
        if (controller.signal.aborted) return;
        const message =
          value &&
          typeof value === "object" &&
          "error" in value &&
          typeof value.error === "string" &&
          value.error
            ? value.error
            : "Could not load this place.";
        if (!response.ok) {
          if (response.status === 403 || response.status === 404) {
            loadedDisplayUrls.current.clear();
            loadedThumbUrls.current.clear();
            pendingDisplayRenewal.current.clear();
            pendingThumbRenewal.current.clear();
            setDisplayCache({ mountedIds: [], loadedIds: [] });
            setRenewingDisplayIds([]);
            setGallery(null);
          }
          throw new Error(message);
        }
        if (
          !value ||
          typeof value !== "object" ||
          !("photos" in value) ||
          !Array.isArray(value.photos)
        ) {
          throw new Error("Could not load this place.");
        }
        const nextGallery = value as GalleryDto;
        const validIds = new Set(nextGallery.photos.map((item) => item.id));
        for (const id of loadedDisplayUrls.current.keys()) {
          if (!validIds.has(id)) loadedDisplayUrls.current.delete(id);
        }
        for (const id of loadedThumbUrls.current.keys()) {
          if (!validIds.has(id)) loadedThumbUrls.current.delete(id);
        }
        setDisplayCache((current) => {
          const mountedIds = current.mountedIds.filter((id) =>
            validIds.has(id),
          );
          const loadedIds = current.loadedIds.filter((id) => validIds.has(id));
          if (
            mountedIds.length === current.mountedIds.length &&
            loadedIds.length === current.loadedIds.length
          )
            return current;
          return { mountedIds, loadedIds };
        });
        if (pendingDisplayRenewal.current.size > 0) {
          const renewedIds = Array.from(pendingDisplayRenewal.current);
          pendingDisplayRenewal.current.clear();
          setDisplayRetries((current) => {
            const next = { ...current };
            for (const id of renewedIds) next[id] = (next[id] ?? 0) + 1;
            return next;
          });
          setRenewingDisplayIds([]);
        }
        if (pendingThumbRenewal.current.size > 0) {
          const renewedIds = Array.from(pendingThumbRenewal.current);
          pendingThumbRenewal.current.clear();
          setThumbRetries((current) => {
            const next = { ...current };
            for (const id of renewedIds) next[id] = (next[id] ?? 0) + 1;
            return next;
          });
        }
        // Keep already-loaded URLs intact across metadata refreshes so the
        // browser reuses its in-memory DOM images instead of re-downloading.
        setGallery({
          ...nextGallery,
          photos: nextGallery.photos.map((item) => ({
            ...item,
            displayUrl:
              loadedDisplayUrls.current.get(item.id) ?? item.displayUrl,
            thumbnailUrl:
              loadedThumbUrls.current.get(item.id) ?? item.thumbnailUrl,
          })),
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted && error?.name !== "AbortError") {
          const activeWasRenewing = Boolean(
            activePhotoId.current &&
            pendingDisplayRenewal.current.has(activePhotoId.current),
          );
          pendingDisplayRenewal.current.clear();
          pendingThumbRenewal.current.clear();
          setRenewingDisplayIds([]);
          if (activeWasRenewing) setImageError(true);
          setError(
            error instanceof Error && error.message
              ? error.message
              : "Could not load this place.",
          );
        }
      });
    return () => controller.abort();
  }, [place.id, demo, revision, galleryUrl]);

  const photos = gallery?.photos ?? [];
  const activeIndex = photos.length ? Math.min(index, photos.length - 1) : 0;
  const photo = photos[activeIndex];
  useEffect(() => {
    activePhotoId.current = photo?.id;
  }, [photo?.id]);
  const photoCount = gallery ? photos.length : place.photoCount;
  const activeRenewing = photo ? renewingDisplayIds.includes(photo.id) : false;
  const activeLoaded = photo
    ? displayCache.loadedIds.includes(photo.id)
    : false;

  useEffect(() => {
    if (!photo || imageError || activeRenewing) return;
    setDisplayCache((current) => upsertMountedId(current, photo.id, photo.id));
  }, [photo?.id, imageError, activeRenewing]);

  useEffect(() => {
    const mounted = new Set(displayCache.mountedIds);
    for (const id of loadedDisplayUrls.current.keys()) {
      if (!mounted.has(id)) loadedDisplayUrls.current.delete(id);
    }
  }, [displayCache.mountedIds]);

  const next = useCallback(
    (direction: number) => {
      if (photos.length <= 1) return;
      setImageError(false);
      setIndex((current) => {
        const count = photos.length;
        const clamped = Math.min(current, count - 1);
        return (clamped + direction + count) % count;
      });
    },
    [photos.length],
  );

  const warmPhoto = useCallback(
    (targetId: string | undefined) => {
      if (
        !targetId ||
        !photo ||
        photos.length <= 1 ||
        targetId === photo.id ||
        !activeLoaded ||
        !canWarmImages()
      )
        return;
      setDisplayCache((current) => {
        if (current.mountedIds.includes(targetId)) return current;
        const withActive = current.mountedIds.includes(photo.id)
          ? current
          : upsertMountedId(current, photo.id, photo.id);
        return upsertMountedId(withActive, targetId, photo.id);
      });
    },
    [photo, photos.length, activeLoaded],
  );

  function handleDisplayLoad(item: PhotoDto) {
    renewed.current.delete(item.id);
    loadedDisplayUrls.current.set(item.id, item.displayUrl);
    setDisplayCache((current) =>
      current.loadedIds.includes(item.id)
        ? current
        : { ...current, loadedIds: [...current.loadedIds, item.id] },
    );
  }

  function handleDisplayError(itemId: string, isActive: boolean) {
    loadedDisplayUrls.current.delete(itemId);
    setDisplayCache((current) => ({
      mountedIds: isActive
        ? current.mountedIds
        : current.mountedIds.filter((id) => id !== itemId),
      loadedIds: current.loadedIds.filter((id) => id !== itemId),
    }));
    if (!isActive) return;
    if (!demo && !renewed.current.has(itemId)) {
      renewed.current.add(itemId);
      pendingDisplayRenewal.current.add(itemId);
      setRenewingDisplayIds((current) =>
        current.includes(itemId) ? current : [...current, itemId],
      );
      setRevision((value) => value + 1);
    } else {
      setImageError(true);
    }
  }

  function handleThumbnailError(itemId: string) {
    loadedThumbUrls.current.delete(itemId);
    if (!demo && !renewedThumbs.current.has(itemId)) {
      renewedThumbs.current.add(itemId);
      pendingThumbRenewal.current.add(itemId);
      setRevision((value) => value + 1);
    }
  }

  const renderedDisplayIds = new Set(
    displayCache.mountedIds.filter((id) => !renewingDisplayIds.includes(id)),
  );
  if (photo && !imageError && !activeRenewing) renderedDisplayIds.add(photo.id);
  else if (photo) renderedDisplayIds.delete(photo.id);
  const renderedDisplayPhotos = photos.filter((item) =>
    renderedDisplayIds.has(item.id),
  );
  const prevPhoto =
    photos.length > 1
      ? photos[(activeIndex - 1 + photos.length) % photos.length]
      : undefined;
  const nextPhoto =
    photos.length > 1 ? photos[(activeIndex + 1) % photos.length] : undefined;

  function changed() {
    setImageError(false);
    refresh();
  }
  function openUpload(visitId: string, trigger: HTMLButtonElement) {
    uploadTrigger.current = trigger;
    setUploadVisit(visitId);
    setUploadOpen(true);
  }
  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open && !uploadOpen && !visitOpen && !uploadBusy) onClose();
        }}
      >
        <DialogContent
          className={
            albumStyle
              ? "gallery-dialog album-dialog album-gallery"
              : "gallery-dialog"
          }
          onEscapeKeyDown={(event) => {
            // Escape can arrive before the child dialog registers its layer.
            if (uploadOpen || visitOpen) {
              event.preventDefault();
              if (uploadOpen && !uploadBusy) setUploadOpen(false);
              if (visitOpen) setVisitOpen(false);
            }
          }}
          onOpenAutoFocus={() => {
            const active = document.activeElement;
            galleryTrigger.current =
              active instanceof HTMLElement && active !== document.body
                ? active
                : null;
          }}
          onCloseAutoFocus={(event) => {
            const trigger = galleryTrigger.current;
            if (
              trigger?.isConnected &&
              trigger.tabIndex >= 0 &&
              !trigger.hasAttribute("disabled") &&
              trigger.getAttribute("aria-disabled") !== "true"
            ) {
              event.preventDefault();
              trigger.focus({ preventScroll: true });
            }
          }}
          onKeyDown={(event) => {
            if (
              event.defaultPrevented ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              photos.length <= 1 ||
              (event.target instanceof Node &&
                !event.currentTarget.contains(event.target)) ||
              event.target instanceof HTMLInputElement ||
              event.target instanceof HTMLTextAreaElement ||
              event.target instanceof HTMLSelectElement ||
              (event.target instanceof HTMLElement &&
                event.target.isContentEditable)
            )
              return;
            if (event.key === "ArrowRight") {
              event.preventDefault();
              next(1);
            }
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              next(-1);
            }
          }}
        >
          <div
            className="gallery-image"
            onTouchStart={(event) => {
              if (photos.length <= 1 || event.touches.length !== 1) {
                touch.current = null;
                return;
              }
              const point = event.touches[0];
              touch.current = point
                ? {
                    id: point.identifier ?? null,
                    x: point.clientX,
                    y: point.clientY ?? 0,
                  }
                : null;
            }}
            onTouchMove={(event) => {
              if (event.touches.length !== 1) touch.current = null;
            }}
            onTouchEnd={(event) => {
              const start = touch.current;
              if (start !== null && photos.length > 1) {
                const end = Array.from(event.changedTouches).find(
                  (item) => start.id === null || item.identifier === start.id,
                );
                if (end) {
                  const deltaX = end.clientX - start.x;
                  const deltaY = (end.clientY ?? 0) - start.y;
                  if (
                    Math.abs(deltaX) > 50 &&
                    Math.abs(deltaX) > Math.abs(deltaY)
                  ) {
                    next(deltaX < 0 ? 1 : -1);
                  }
                }
              }
              touch.current = null;
            }}
            onTouchCancel={() => {
              touch.current = null;
            }}
          >
            {photo && !imageError ? (
              <>
                {(!activeLoaded || activeRenewing) && (
                  <Loader2
                    className="animate-spin gallery-loading-indicator"
                    size={24}
                    aria-hidden="true"
                  />
                )}
                {renderedDisplayPhotos.map((item) => {
                  const isActive = item.id === photo.id;
                  return (
                    <img
                      key={`${item.id}:${displayRetries[item.id] ?? 0}`}
                      ref={(node) => {
                        if (
                          node &&
                          node.complete &&
                          node.naturalWidth > 0 &&
                          !loadedDisplayUrls.current.has(item.id)
                        ) {
                          handleDisplayLoad(item);
                        }
                      }}
                      src={item.displayUrl}
                      alt={
                        isActive
                          ? item.caption ||
                            `${place.name}, ${countryName(place.country)}`
                          : ""
                      }
                      aria-hidden={isActive ? undefined : true}
                      hidden={!isActive}
                      className={
                        isActive ? "gallery-main-image" : "gallery-cached-image"
                      }
                      decoding="async"
                      fetchPriority={isActive ? "high" : "low"}
                      onLoad={() => handleDisplayLoad(item)}
                      onError={() => handleDisplayError(item.id, isActive)}
                    />
                  );
                })}
              </>
            ) : (
              <div className="gallery-empty">
                {!gallery && !error ? (
                  <div role="status" aria-live="polite">
                    <Loader2
                      className="animate-spin"
                      size={24}
                      aria-hidden="true"
                    />
                    <span className="sr-only">Loading gallery</span>
                  </div>
                ) : !gallery && error ? (
                  <>
                    <ImagePlus size={36} strokeWidth={1} aria-hidden="true" />
                    <h3>Could not load this gallery.</h3>
                    <p>Please try again in a moment.</p>
                    <Button
                      variant="secondary"
                      onClick={() => setRevision((value) => value + 1)}
                    >
                      Try again
                    </Button>
                  </>
                ) : (
                  <>
                    <ImagePlus size={36} strokeWidth={1} aria-hidden="true" />
                    <h3>
                      {imageError
                        ? "This photo could not load."
                        : "A place worth remembering."}
                    </h3>
                    <p>
                      {imageError
                        ? demo
                          ? "Please try loading it again."
                          : "The link may have expired."
                        : "No photos here yet."}
                    </p>
                    {imageError && photo && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          loadedDisplayUrls.current.delete(photo.id);
                          if (demo) {
                            setDisplayRetries((current) => ({
                              ...current,
                              [photo.id]: (current[photo.id] ?? 0) + 1,
                            }));
                            setImageError(false);
                            return;
                          }
                          renewed.current.add(photo.id);
                          pendingDisplayRenewal.current.add(photo.id);
                          setRenewingDisplayIds((current) =>
                            current.includes(photo.id)
                              ? current
                              : [...current, photo.id],
                          );
                          setImageError(false);
                          setRevision((value) => value + 1);
                        }}
                      >
                        Try again
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  className="gallery-arrow gallery-prev"
                  aria-label="Previous photo"
                  onPointerEnter={() => warmPhoto(prevPhoto?.id)}
                  onPointerDown={() => warmPhoto(prevPhoto?.id)}
                  onFocus={() => warmPhoto(prevPhoto?.id)}
                  onClick={() => next(-1)}
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="gallery-arrow gallery-next"
                  aria-label="Next photo"
                  onPointerEnter={() => warmPhoto(nextPhoto?.id)}
                  onPointerDown={() => warmPhoto(nextPhoto?.id)}
                  onFocus={() => warmPhoto(nextPhoto?.id)}
                  onClick={() => next(1)}
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </>
            )}
            {photo && (
              <div
                className="gallery-counter"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                <span className="sr-only">Photo </span>
                {activeIndex + 1}
                <span aria-hidden="true"> / </span>
                <span className="sr-only"> of </span>
                {photos.length}
              </div>
            )}
          </div>
          <aside className="gallery-details">
            {!albumStyle && (
              <span className="eyebrow">
                <MapPin size={13} aria-hidden="true" />
                {countryName(place.country)}
              </span>
            )}
            <DialogTitle
              className="gallery-title"
              ref={galleryTitle}
              tabIndex={-1}
            >
              {place.name}
            </DialogTitle>
            <DialogDescription className="muted text-sm">
              {albumStyle && `${countryName(place.country)} · `}
              {place.visitCount} visit{place.visitCount !== 1 ? "s" : ""} ·{" "}
              {photoCount} photo{photoCount !== 1 ? "s" : ""}
            </DialogDescription>
            {demo && <span className="example-label">Example collection</span>}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {photo &&
              (owner ? (
                <CaptionEditor
                  key={`${photo.id}:${photo.caption}`}
                  photo={photo}
                  onChanged={changed}
                />
              ) : photo.caption ? (
                <p className="photo-caption">{photo.caption}</p>
              ) : null)}
            {photo && owner && (
              <div className="photo-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const result = await coverAction(place.id, photo.id);
                    if (result.error) setError(result.error);
                    else changed();
                  }}
                >
                  <Star
                    aria-hidden="true"
                    fill={
                      place.coverPhotoId === photo.id ? "currentColor" : "none"
                    }
                  />
                  Cover
                </Button>
                <ConfirmDialog
                  title="Delete this photo?"
                  description="This permanently removes the photo from this visit and your shared globe."
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete photo"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  }
                  onConfirm={() => deletePhotoAction(photo.id)}
                  onDone={changed}
                />
              </div>
            )}
            {photos.length > 1 && (
              <div
                className="gallery-thumbnails"
                role="group"
                aria-label="Gallery photos"
              >
                {photos.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`View photo ${i + 1} of ${photos.length}`}
                    aria-pressed={i === activeIndex}
                    onPointerEnter={() => warmPhoto(item.id)}
                    onPointerDown={() => warmPhoto(item.id)}
                    onFocus={() => warmPhoto(item.id)}
                    onClick={() => {
                      if (i === activeIndex) return;
                      setIndex(i);
                      setImageError(false);
                    }}
                  >
                    <img
                      key={`${item.id}:${thumbRetries[item.id] ?? 0}`}
                      src={item.thumbnailUrl}
                      alt=""
                      width={42}
                      height={45}
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                      onLoad={() => {
                        renewedThumbs.current.delete(item.id);
                        loadedThumbUrls.current.set(item.id, item.thumbnailUrl);
                      }}
                      onError={() => handleThumbnailError(item.id)}
                    />
                  </button>
                ))}
              </div>
            )}
            {owner && gallery?.visits && (
              <div className="visit-manager">
                {!!gallery.pendingPhotos?.length && (
                  <div className="pending-uploads">
                    <h3>Unfinished uploads</h3>
                    <p className="field-hint">
                      Remove interrupted uploads to free their photo slots.
                    </p>
                    {gallery.pendingPhotos.map((pending, i) => (
                      <div className="visit-row" key={pending.id}>
                        <span className="field-hint">
                          Photo {i + 1} ·{" "}
                          {pending.status === "PROCESSING"
                            ? "processing"
                            : "waiting"}
                        </span>
                        <ConfirmDialog
                          title="Remove this upload?"
                          description="This cancels the unfinished photo. Choose the file again if you want to upload it later."
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove unfinished upload ${i + 1}`}
                            >
                              <Trash2 />
                            </Button>
                          }
                          onConfirm={() => deletePhotoAction(pending.id)}
                          onDone={changed}
                        />
                      </div>
                    ))}
                  </div>
                )}
                <div className="section-heading">
                  <h3>Visits</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingVisit(undefined);
                      setVisitOpen(true);
                    }}
                  >
                    <Plus />
                    Add
                  </Button>
                </div>
                {gallery.visits.map((visit, i) => (
                  <div className="visit-row" key={visit.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVisit(visit);
                        setVisitOpen(true);
                      }}
                    >
                      <CalendarDays size={15} />
                      <span>
                        {visit.startDate || `Visit ${i + 1}`}
                        <small>
                          {`${visit.photoCount} ${visit.photoCount === 1 ? "photo" : "photos"}`}
                        </small>
                      </span>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Add photos to visit ${i + 1}`}
                      onClick={(event) =>
                        openUpload(visit.id, event.currentTarget)
                      }
                    >
                      <ImagePlus />
                    </Button>
                    <ConfirmDialog
                      title="Delete this visit?"
                      description="All photos in this visit will also be permanently removed. If it is the last visit, the place will disappear from your globe."
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete visit ${i + 1}`}
                        >
                          <Trash2 />
                        </Button>
                      }
                      onConfirm={() => deleteVisitAction(visit.id)}
                      onDone={changed}
                    />
                  </div>
                ))}
                <div className="field mt-5">
                  <label htmlFor="correct-country">Country or territory</label>
                  <select
                    id="correct-country"
                    value={place.country}
                    onChange={async (event) => {
                      const result = await countryAction(
                        place.id,
                        event.target.value,
                      );
                      if (result.error) setError(result.error);
                      else changed();
                    }}
                  >
                    {COUNTRIES.map((country) => (
                      <option key={country.code} value={country.code}>
                        {country.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            {(owner || !albumStyle) && (
              <div className="gallery-footer">
                {owner ? (
                  <Button
                    onClick={(event) =>
                      openUpload(
                        gallery?.visits?.[0]?.id ?? "",
                        event.currentTarget,
                      )
                    }
                    disabled={!gallery?.visits?.length || remaining <= 0}
                  >
                    <ImagePlus />
                    Add photos
                  </Button>
                ) : (
                  <span>Every place has a story.</span>
                )}
              </div>
            )}
          </aside>
        </DialogContent>
      </Dialog>
      <Dialog open={visitOpen} onOpenChange={setVisitOpen}>
        <DialogContent>
          <DialogTitle className="dialog-title">
            {editingVisit ? "Edit visit" : "Another visit"}
          </DialogTitle>
          <DialogDescription className="dialog-description">
            {place.name} · Your dates remain private.
          </DialogDescription>
          <VisitForm
            key={editingVisit?.id ?? "new"}
            placeId={place.id}
            visit={editingVisit}
            onDone={() => {
              setVisitOpen(false);
              changed();
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        open={uploadOpen}
        onOpenChange={(open) => {
          if (!uploadBusy) setUploadOpen(open);
        }}
      >
        <DialogContent
          className={`album-dialog photo-upload-dialog${uploadBusy ? " upload-is-busy" : ""}`}
          onEscapeKeyDown={(event) => {
            if (uploadBusy) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            const trigger = uploadTrigger.current;
            const target =
              trigger?.isConnected && !trigger.disabled
                ? trigger
                : galleryTitle.current;
            if (target) {
              event.preventDefault();
              target.focus({ preventScroll: true });
            }
          }}
        >
          <DialogTitle className="dialog-title">
            Add photos to {place.name}
          </DialogTitle>
          <DialogDescription className="dialog-description">
            Choose one or more photos from this visit.
          </DialogDescription>
          {gallery?.visits && gallery.visits.length > 1 && (
            <div className="field mb-5">
              <label htmlFor="upload-visit">Visit</label>
              <select
                id="upload-visit"
                value={uploadVisit}
                disabled={uploadBusy}
                onChange={(event) => setUploadVisit(event.target.value)}
              >
                {gallery.visits.map((visit, i) => (
                  <option key={visit.id} value={visit.id}>
                    {visit.startDate || `Visit ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}
          {uploadVisit && (
            <UploadForm
              key={uploadVisit}
              visitId={uploadVisit}
              remaining={remaining}
              onUploaded={changed}
              onBusyChange={setUploadBusy}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function CaptionEditor({
  photo,
  onChanged,
}: {
  photo: PhotoDto;
  onChanged: () => void;
}) {
  const [caption, setCaption] = useState(photo.caption),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className="caption-editor"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        const result: ActionResult = await captionAction(photo.id, caption);
        setPending(false);
        if (result.error) setError(result.error);
        else onChanged();
      }}
    >
      <label htmlFor="photo-caption">
        A little context <span className="optional">optional</span>
      </label>
      <textarea
        id="photo-caption"
        maxLength={500}
        rows={3}
        placeholder="What made this moment yours?"
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
      />
      {caption !== photo.caption && (
        <Button variant="secondary" size="sm" disabled={pending}>
          Save caption
        </Button>
      )}
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}
