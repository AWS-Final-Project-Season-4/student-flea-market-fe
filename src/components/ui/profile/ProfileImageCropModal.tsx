'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Move,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ALLOWED_IMAGE_TYPES, MAX_AVATAR_BYTES, validateImageFile } from '@/lib/media-api';
import { validateProfileSourceFile } from './profile-helpers';

const AVATAR_OUTPUT_SIZE = 800;
const COVER_OUTPUT_WIDTH = 1440;
const COVER_OUTPUT_HEIGHT = 400;
const COVER_ASPECT = COVER_OUTPUT_WIDTH / COVER_OUTPUT_HEIGHT;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.1;

export interface ProfileImageCropModalProps {
  file: File;
  mode: 'avatar' | 'cover';
  language: 'vi' | 'en';
  isUploading?: boolean;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => Promise<void> | void;
}

interface Dimensions {
  width: number;
  height: number;
}

interface Offset {
  x: number;
  y: number;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

export function ProfileImageCropModal({
  file,
  mode,
  language,
  isUploading = false,
  onCancel,
  onConfirm,
}: ProfileImageCropModalProps) {
  const isVi = language === 'vi';
  const isAvatar = mode === 'avatar';

  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<{ file: File; url: string }>(() => ({
    file,
    url: URL.createObjectURL(file),
  }));
  const activeUrlRef = useRef(source.url);

  const [naturalSize, setNaturalSize] = useState<Dimensions | null>(null);
  const [stageSize, setStageSize] = useState<Dimensions>(() =>
    isAvatar ? { width: 360, height: 360 } : { width: 580, height: 300 }
  );
  const [transform, setTransform] = useState<{ zoom: number; offset: Offset }>({
    zoom: 1,
    offset: { x: 0, y: 0 },
  });
  const zoom = transform.zoom;
  const offset = transform.offset;
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dragOriginRef = useRef<{ pointerX: number; pointerY: number; startX: number; startY: number } | null>(
    null
  );

  const busy = isUploading || isExporting;

  // Keep activeUrlRef updated and revoke on unmount.
  useEffect(() => {
    activeUrlRef.current = source.url;
  }, [source.url]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(activeUrlRef.current);
    };
  }, []);

  // Measure the interactive stage box so preview geometry and canvas export match pixel-for-pixel.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    const frame = window.requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  // Escape closes modal unless upload is in progress.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onCancel]);

  const cropBox = useMemo<Dimensions>(() => {
    if (isAvatar) {
      const side = Math.max(180, Math.round(Math.min(stageSize.width, stageSize.height) * 0.78));
      return { width: side, height: side };
    }
    const maxW = stageSize.width * 0.92;
    const maxH = stageSize.height * 0.84;
    let w = maxW;
    let h = w / COVER_ASPECT;
    if (h > maxH) {
      h = maxH;
      w = h * COVER_ASPECT;
    }
    return {
      width: Math.max(200, Math.round(w)),
      height: Math.max(56, Math.round(h)),
    };
  }, [isAvatar, stageSize.height, stageSize.width]);

  const baseScale = useMemo(() => {
    if (!naturalSize) return 1;
    return Math.max(cropBox.width / naturalSize.width, cropBox.height / naturalSize.height);
  }, [cropBox.height, cropBox.width, naturalSize]);

  const clampOffset = useCallback(
    (rawX: number, rawY: number, targetZoom: number): Offset => {
      if (!naturalSize) return { x: 0, y: 0 };
      const targetScale = baseScale * targetZoom;
      const w = naturalSize.width * targetScale;
      const h = naturalSize.height * targetScale;
      const maxX = Math.max(0, (w - cropBox.width) / 2);
      const maxY = Math.max(0, (h - cropBox.height) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, rawX)),
        y: Math.max(-maxY, Math.min(maxY, rawY)),
      };
    },
    [baseScale, cropBox.height, cropBox.width, naturalSize]
  );

  const clampedOffset = useMemo(
    () => clampOffset(offset.x, offset.y, zoom),
    [clampOffset, offset.x, offset.y, zoom]
  );

  const renderedSize = useMemo<Dimensions>(() => {
    if (!naturalSize) return { width: cropBox.width, height: cropBox.height };
    const scale = baseScale * zoom;
    return {
      width: naturalSize.width * scale,
      height: naturalSize.height * scale,
    };
  }, [baseScale, cropBox.height, cropBox.width, naturalSize, zoom]);

  const canPanX = renderedSize.width - cropBox.width > 1;
  const canPanY = renderedSize.height - cropBox.height > 1;

  const applyZoom = useCallback(
    (nextRawZoom: number) => {
      const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextRawZoom.toFixed(2))));
      setTransform((prev) => {
        const scaleRatio = clampedZoom / Math.max(0.01, prev.zoom);
        return {
          zoom: clampedZoom,
          offset: clampOffset(prev.offset.x * scaleRatio, prev.offset.y * scaleRatio, clampedZoom),
        };
      });
    },
    [clampOffset]
  );

  // Non-passive wheel listener for smooth zoom without scrolling the underlying page.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (busy || !naturalSize) return;
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setTransform((prev) => {
        const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((prev.zoom + delta).toFixed(2))));
        const scaleRatio = clampedZoom / Math.max(0.01, prev.zoom);
        return {
          zoom: clampedZoom,
          offset: clampOffset(prev.offset.x * scaleRatio, prev.offset.y * scaleRatio, clampedZoom),
        };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [busy, clampOffset, naturalSize]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (busy || !naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: clampedOffset.x,
      startY: clampedOffset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.pointerX;
    const dy = e.clientY - dragOriginRef.current.pointerY;
    const { startX, startY } = dragOriginRef.current;
    setTransform((prev) => ({
      zoom: prev.zoom,
      offset: clampOffset(startX + dx, startY + dy, prev.zoom),
    }));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (busy || !naturalSize) return;
    const step = e.shiftKey ? 16 : 6;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, offset: clampOffset(clampedOffset.x - step, clampedOffset.y, prev.zoom) }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, offset: clampOffset(clampedOffset.x + step, clampedOffset.y, prev.zoom) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, offset: clampOffset(clampedOffset.x, clampedOffset.y - step, prev.zoom) }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setTransform((prev) => ({ ...prev, offset: clampOffset(clampedOffset.x, clampedOffset.y + step, prev.zoom) }));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      applyZoom(zoom + ZOOM_STEP);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      applyZoom(zoom - ZOOM_STEP);
    }
  };

  const handleChooseReplacement = (nextFile: File) => {
    const validationErr = validateProfileSourceFile(nextFile, language);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    URL.revokeObjectURL(source.url);
    const nextUrl = URL.createObjectURL(nextFile);
    setError(null);
    setNaturalSize(null);
    setTransform({ zoom: 1, offset: { x: 0, y: 0 } });
    setSource({ file: nextFile, url: nextUrl });
  };

  const handleReset = () => {
    setTransform({ zoom: 1, offset: { x: 0, y: 0 } });
  };

  const handleConfirmCrop = async () => {
    const imgEl = imageRef.current;
    if (!imgEl || !naturalSize || busy) return;

    setError(null);
    setIsExporting(true);
    try {
      const outW = isAvatar ? AVATAR_OUTPUT_SIZE : COVER_OUTPUT_WIDTH;
      const outH = isAvatar ? AVATAR_OUTPUT_SIZE : COVER_OUTPUT_HEIGHT;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error(isVi ? 'Trình duyệt không hỗ trợ xử lý ảnh.' : 'Canvas context unavailable.');
      }

      // Fill solid warm surface so transparent PNGs never leave black or white frame artifacts.
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const ratio = outW / cropBox.width;
      const imgLeftInCrop = cropBox.width / 2 + clampedOffset.x - renderedSize.width / 2;
      const imgTopInCrop = cropBox.height / 2 + clampedOffset.y - renderedSize.height / 2;

      ctx.drawImage(
        imgEl,
        imgLeftInCrop * ratio,
        imgTopInCrop * ratio,
        renderedSize.width * ratio,
        renderedSize.height * ratio
      );

      let blob = await canvasToBlob(canvas, 0.92);
      if (blob && blob.size > MAX_AVATAR_BYTES) {
        blob = await canvasToBlob(canvas, 0.82);
      }
      if (!blob) {
        throw new Error(isVi ? 'Không thể xuất ảnh đã cắt.' : 'Unable to export cropped image.');
      }

      const croppedFile = new File([blob], isAvatar ? 'avatar.jpg' : 'cover.jpg', {
        type: 'image/jpeg',
      });
      const sizeErr = validateImageFile(croppedFile, MAX_AVATAR_BYTES);
      if (sizeErr) {
        throw new Error(
          isVi ? 'Ảnh sau khi cắt vẫn vượt quá 5 MB. Vui lòng chọn ảnh nhẹ hơn.' : sizeErr
        );
      }

      await onConfirm(croppedFile);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể lưu ảnh. Vui lòng thử lại.'
            : 'Unable to save image. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-crop-modal-title"
        className="w-full max-w-2xl rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-[#FCF9F4] dark:bg-stone-900 border-b border-[#EADBCE] dark:border-stone-800">
          <div>
            <h2
              id="profile-crop-modal-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#2A211B] dark:text-stone-100"
            >
              {isAvatar
                ? isVi
                  ? 'Tùy chỉnh ảnh đại diện'
                  : 'Adjust Profile Picture'
                : isVi
                  ? 'Tùy chỉnh vị trí ảnh bìa'
                  : 'Adjust Cover Photo'}
            </h2>
            <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-0.5">
              {isAvatar
                ? isVi
                  ? 'Kéo ảnh và phóng to để lấp đầy trọn vẹn khung tròn đại diện.'
                  : 'Drag and zoom so your photo cleanly fills the circular frame.'
                : isVi
                  ? 'Kéo lên xuống hoặc phóng to để chọn góc hiển thị ưng ý nhất.'
                  : 'Drag up/down or zoom to frame your cover banner.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-700 transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Interactive Stage */}
          <div
            ref={stageRef}
            tabIndex={0}
            role="application"
            aria-label={
              isAvatar
                ? isVi
                  ? 'Khung cắt ảnh đại diện hình tròn, dùng chuột kéo hoặc phím mũi tên để di chuyển'
                  : 'Circular avatar cropper, drag or use arrow keys to reposition'
                : isVi
                  ? 'Khung chỉnh ảnh bìa, kéo lên xuống hoặc dùng phím mũi tên để di chuyển'
                  : 'Cover photo cropper, drag or use arrow keys to reposition'
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onKeyDown={handleStageKeyDown}
            className={`relative mx-auto overflow-hidden rounded-2xl bg-stone-950 select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-[#C46A28] dark:focus-visible:ring-[#F5A764] ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            } ${isAvatar ? 'w-full max-w-[360px] aspect-square' : 'w-full h-[250px] sm:h-[310px]'}`}
          >
            {/* Image Layer */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imageRef}
              src={source.url}
              alt={isVi ? 'Xem trước ảnh chỉnh sửa' : 'Crop preview'}
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
                }
              }}
              onError={() =>
                setError(
                  isVi
                    ? 'Không thể đọc tệp ảnh này. Vui lòng chọn ảnh JPG, PNG hoặc WebP khác.'
                    : 'Unable to read this image file. Please try another JPG, PNG, or WebP.'
                )
              }
              style={{
                width: `${renderedSize.width}px`,
                height: `${renderedSize.height}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(calc(-50% + ${clampedOffset.x}px), calc(-50% + ${clampedOffset.y}px))`,
              }}
              className="absolute left-1/2 top-1/2 pointer-events-none select-none will-change-transform"
            />

            {/* Cutout Overlay Mask */}
            <div
              style={{
                width: `${cropBox.width}px`,
                height: `${cropBox.height}px`,
                boxShadow: '0 0 0 9999px rgba(12, 10, 9, 0.68)',
              }}
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none ${
                isAvatar
                  ? 'rounded-full ring-2 ring-white/95'
                  : 'rounded-xl ring-2 ring-white/95'
              }`}
            >
              {/* Subtle rule-of-thirds guides while dragging */}
              {isDragging && (
                <div className="absolute inset-0 opacity-45">
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/60" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/60" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/60" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/60" />
                </div>
              )}
            </div>

            {/* Helper Badge */}
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[92%]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-950/80 border border-white/15 px-3 py-1.5 text-[11px] font-medium text-stone-100 shadow-lg whitespace-nowrap">
                <Move className="w-3.5 h-3.5 text-[#F5A764] shrink-0" />
                <span>
                  {isAvatar
                    ? isVi
                      ? 'Kéo hoặc dùng phím mũi tên để canh tròn'
                      : 'Drag or use arrow keys to center'
                    : canPanY && !canPanX
                      ? isVi
                        ? 'Kéo lên / xuống để đặt lại vị trí ảnh bìa'
                        : 'Drag up or down to reposition cover'
                      : isVi
                        ? 'Kéo hoặc dùng phím mũi tên để đặt lại vị trí'
                        : 'Drag or use arrow keys to reposition'}
                </span>
              </div>
            </div>
          </div>

          {/* Zoom Slider + Reset Controls */}
          <div className="rounded-2xl border border-[#EFE8DD] dark:border-stone-800 bg-[#FBF8F3] dark:bg-stone-800/60 px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#2A211B] dark:text-stone-200">
                {isVi ? 'Thu phóng ảnh' : 'Zoom'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={busy || (zoom === 1 && clampedOffset.x === 0 && clampedOffset.y === 0)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 text-[11px] font-semibold text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isVi ? 'Đặt lại' : 'Reset'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => applyZoom(zoom - ZOOM_STEP)}
                disabled={busy || zoom <= MIN_ZOOM}
                aria-label={isVi ? 'Thu nhỏ' : 'Zoom out'}
                className="w-8 h-8 rounded-full border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 flex items-center justify-center text-[#2A211B] dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 transition cursor-pointer disabled:opacity-40"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <label htmlFor="profile-crop-zoom" className="sr-only">
                {isVi ? 'Mức thu phóng ảnh' : 'Image zoom level'}
              </label>
              <input
                id="profile-crop-zoom"
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                disabled={busy || !naturalSize}
                onChange={(e) => applyZoom(parseFloat(e.target.value))}
                className="flex-1 h-2 rounded-full accent-[#C46A28] dark:accent-[#F5A764] cursor-pointer"
              />

              <button
                type="button"
                onClick={() => applyZoom(zoom + ZOOM_STEP)}
                disabled={busy || zoom >= MAX_ZOOM}
                aria-label={isVi ? 'Phóng to' : 'Zoom in'}
                className="w-8 h-8 rounded-full border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 flex items-center justify-center text-[#2A211B] dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 transition cursor-pointer disabled:opacity-40"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-[#FCF9F4] dark:bg-stone-900 border-t border-[#EADBCE] dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <input
              ref={replaceInputRef}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(',')}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) handleChooseReplacement(picked);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => replaceInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-bold text-[#2A211B] dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-stone-700 transition cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
              <span>{isVi ? 'Chọn ảnh khác' : 'Choose another'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="px-4 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs sm:text-sm font-semibold text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 transition cursor-pointer disabled:opacity-50"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={busy || !naturalSize}
              onClick={() => void handleConfirmCrop()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isVi ? 'Đang lưu...' : 'Saving...'}</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isVi ? 'Xong & Lưu ảnh' : 'Done & Save'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
