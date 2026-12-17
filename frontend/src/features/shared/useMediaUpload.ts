import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import { optimizeImageFile } from '../../lib/image-optimize';
import { getJson, mutate, panelError } from './panel-api';

export type UploadPurpose =
  | 'post'
  | 'store_logo'
  | 'store_banner'
  | 'store_carousel'
  | 'product_image'
  | 'store_story'
  | 'category_image';

// A target can be resolved lazily: the shop-page composer creates the draft
// post or product only when the owner actually picks a file, so an abandoned
// form leaves nothing behind.
export type UploadTarget = string | (() => string | Promise<string>);

interface MediaStatus {
  id: string;
  status: string;
  kind: string;
  variants: { key: string; mimeType: string; width: number }[];
}

export interface UploadedMedia {
  id: string;
  key: string;
}

const UPLOAD_TIMEOUT_MS = 300_000;
const UPLOAD_ATTEMPTS = 4;
const COMPLETE_ATTEMPTS = 3;
// Images normally finish well within this window. A job still running after
// five minutes is unusual enough that the owner gets a manual check button
// again instead of an endlessly locked picker.
const PROCESSING_WAIT_MS = 5 * 60 * 1000;

function sleep(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

/** Errors worth retrying: offline blips, timeouts, throttling and server 5xx. */
function transient(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 408 || error.status === 429 || error.status >= 500;
  }
  return true;
}

function preferredVariant(status: MediaStatus) {
  return (
    status.variants
      .filter(
        (v) =>
          v.mimeType === (status.kind === 'video' ? 'video/mp4' : 'image/webp'),
      )
      .sort((a, b) => Math.abs(a.width - 1080) - Math.abs(b.width - 1080))[0] ??
    status.variants[0]
  );
}

// The editor and the story composer share one upload pipeline: negotiate a
// pending asset, shrink large photos in the browser, PUT the bytes with retry,
// mark it complete, then keep polling until the worker has processed it.
export function useMediaUpload({
  targetId,
  purpose,
  maxImageBytes,
  maxVideoBytes,
  allowVideo = false,
  readyMessage = 'Ready. Save your changes to finish.',
  onReady,
}: {
  targetId: UploadTarget;
  purpose: UploadPurpose;
  maxImageBytes?: number;
  maxVideoBytes?: number;
  allowVideo?: boolean;
  readyMessage?: string;
  onReady: (media: UploadedMedia) => void;
}) {
  const [busy, setBusy] = useState(false);
  // Bytes in flight only. Encoding continues after this turns false, so an
  // editor can let the owner publish while the worker finishes the media.
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState<string>();
  const request = useRef<XMLHttpRequest | null>(null);
  const alive = useRef(true);
  const lock = useRef(false);
  // The callback changes with the parent's state; a ref keeps polling current.
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      request.current?.abort();
    };
  }, []);

  async function completeMedia(id: string) {
    for (let attempt = 1; ; attempt++) {
      try {
        await mutate(`media/${id}/complete`);
        return;
      } catch (e) {
        if (!alive.current || !transient(e) || attempt >= COMPLETE_ATTEMPTS)
          throw e;
        await sleep(attempt * 700);
      }
    }
  }

  async function finish(id: string) {
    const waitingSince = Date.now();
    let delay = 800;

    while (alive.current) {
      let status: MediaStatus;
      try {
        status = await getJson<MediaStatus>(`media/${id}`);
      } catch (e) {
        if (!alive.current) return;
        if (!transient(e)) throw e;
        delay = Math.min(5000, delay + 800);
        setProgress(
          'Uploaded. Waiting for the connection… we will keep checking automatically.',
        );
        if (Date.now() - waitingSince >= PROCESSING_WAIT_MS) {
          setProgress(
            'Still processing. The file is safe; you can check again when the connection returns.',
          );
          return;
        }
        await sleep(delay);
        continue;
      }
      if (status.status === 'failed') {
        setPendingId(undefined);
        throw new Error('invalid-media');
      }
      if (status.status === 'ready') {
        const preferred = preferredVariant(status);
        if (!preferred) throw new Error('invalid-media');
        ready.current({ id, key: preferred.key });
        setPendingId(undefined);
        setProgress(readyMessage);
        return;
      }
      // A completion request can be lost after the upload finished. Re-send it
      // while the asset is still pending instead of waiting for a manual click.
      if (status.status === 'pending') {
        try {
          await completeMedia(id);
        } catch (e) {
          if (!alive.current || !transient(e)) throw e;
        }
      }
      setProgress(
        `Uploaded. Finishing in the background… ${Math.max(1, Math.round((Date.now() - waitingSince) / 1000))}s`,
      );
      if (Date.now() - waitingSince >= PROCESSING_WAIT_MS) {
        setProgress(
          'Still processing. The file is safe; you can check again in a moment.',
        );
        return;
      }
      await sleep(delay);
      delay = Math.min(2500, delay + 300);
    }
  }

  async function check() {
    if (!pendingId || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await finish(pendingId);
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'invalid-media'
          ? 'This file could not be processed. Choose another supported file.'
          : panelError(e),
      );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  async function upload(file: File) {
    if (lock.current) return;
    const video = file.type.startsWith('video/');
    const allowed =
      video && allowVideo
        ? ['video/mp4', 'video/quicktime', 'video/webm']
        : ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    const max = video
      ? (maxVideoBytes ?? 50 * 1024 * 1024)
      : (maxImageBytes ?? 10 * 1024 * 1024);
    if (!allowed.includes(file.type) || file.size <= 0 || file.size > max) {
      setError(
        `Choose a supported ${allowVideo ? 'photo or video' : 'photo'} within the size limit.`,
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setUploading(true);
    setError('');
    setProgress(video ? 'Preparing upload…' : 'Preparing photo…');
    let negotiatedId: string | undefined;
    let queued = false;
    try {
      // Shrink oversized photos first: the server already makes 1600px
      // variants, so sending a 12MP original wastes the owner's connection.
      const prepared = video ? file : await optimizeImageFile(file);
      if (!alive.current) return;
      if (prepared !== file) setProgress('Photo optimized. Uploading…');
      // A lazily-created draft is reserved under the owner lock server-side;
      // resolving it here keeps the picker useful on an unsaved form.
      const target =
        typeof targetId === 'function' ? await targetId() : targetId;
      const negotiated = await mutate<{ url: string; mediaId: string }>(
        'media/uploads',
        {
          targetId: target,
          purpose,
          fileName: prepared.name,
          fileType: prepared.type,
          fileSize: prepared.size,
          kind: video ? 'video' : 'image',
        },
      );
      negotiatedId = negotiated.mediaId;
      const url = new URL(negotiated.url, window.location.origin);
      // Local development uses the same-origin proxy; signed S3 URLs stay untouched.
      const destination = url.pathname.startsWith('/api/v1/uploads/')
        ? url.pathname + url.search
        : url.href;
      let lastError: unknown;
      let stored = false;
      for (let attempt = 1; attempt <= UPLOAD_ATTEMPTS; attempt++) {
        try {
          await new Promise<void>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            request.current = xhr;
            xhr.open('PUT', destination);
            xhr.timeout = UPLOAD_TIMEOUT_MS;
            xhr.setRequestHeader('Content-Type', prepared.type);
            xhr.upload.onprogress = (e) => {
              if (alive.current && e.lengthComputable)
                setProgress(
                  `Uploading ${Math.round((e.loaded / e.total) * 100)}%`,
                );
            };
            xhr.onload = () =>
              xhr.status >= 200 && xhr.status < 300
                ? resolve()
                : reject(new ApiError(xhr.status));
            xhr.onerror =
              xhr.ontimeout =
              xhr.onabort =
                () => reject(new Error('upload-failed'));
            xhr.send(prepared);
          });
          stored = true;
          break;
        } catch (e) {
          lastError = e;
          if (!alive.current) throw e;
          // A retried upload whose first response was lost reports the object
          // as already present. If completion accepts it, that attempt won.
          if (e instanceof ApiError && (e.status === 409 || e.status === 412)) {
            try {
              setPendingId(negotiated.mediaId);
              await completeMedia(negotiated.mediaId);
              queued = true;
              stored = true;
              break;
            } catch (completeError) {
              lastError = completeError;
              if (attempt >= UPLOAD_ATTEMPTS || !transient(completeError))
                throw completeError;
              setProgress(
                `Connection issue. Retrying upload (${attempt + 1} of ${UPLOAD_ATTEMPTS})…`,
              );
              await sleep(attempt * 800);
              if (!alive.current) return;
              continue;
            }
          }
          if (attempt >= UPLOAD_ATTEMPTS || !transient(e)) throw e;
          setProgress(
            `Connection issue. Retrying upload (${attempt + 1} of ${UPLOAD_ATTEMPTS})…`,
          );
          await sleep(attempt * 800);
          if (!alive.current) return;
        }
      }
      if (!stored) throw lastError;
      setPendingId(negotiated.mediaId);
      if (!queued) await completeMedia(negotiated.mediaId);
      queued = true;
      // The bytes are safe and queued; only the worker is still busy.
      if (alive.current) setUploading(false);
      await finish(negotiated.mediaId);
    } catch (e) {
      if (!queued && negotiatedId)
        await mutate(`media/${negotiatedId}/abandon`).catch(() => undefined);
      if (alive.current)
        setError(
          e instanceof Error && e.message === 'invalid-media'
            ? 'This file could not be processed. Choose another supported file.'
            : panelError(e),
        );
    } finally {
      lock.current = false;
      if (alive.current) {
        setUploading(false);
        setBusy(false);
      }
    }
  }

  return {
    busy,
    uploading,
    progress,
    error,
    pendingId,
    upload,
    check,
  };
}
