'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, ExternalLink, ImageIcon, RefreshCw, X, ZoomIn } from 'lucide-react';

interface ChatImageAttachmentProps {
  src: string;
  isVi: boolean;
  isMine: boolean;
  compact?: boolean;
  localPreviewUrl?: string | null;
  onOpenLightbox: (url: string) => void;
}

const MAX_CLOUDFRONT_RETRIES = 10;
const RETRY_DELAY_MS = 1400;

const ChatImageInner: React.FC<ChatImageAttachmentProps> = ({
  src,
  isVi,
  isMine,
  compact = false,
  localPreviewUrl,
  onOpenLightbox,
}) => {
  const [retryCount, setRetryCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  const effectiveSrc =
    retryCount === 0
      ? src
      : `${src}${src.includes('?') ? '&' : '?'}v=${retryCount}`;

  const handleError = () => {
    if (retryCount >= MAX_CLOUDFRONT_RETRIES) {
      setExhausted(true);
      return;
    }
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
    }
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      setRetryCount((prev) => prev + 1);
    }, RETRY_DELAY_MS);
  };

  const displaySrc = loaded ? effectiveSrc : localPreviewUrl || effectiveSrc;

  return (
    <div
      className={`relative overflow-hidden rounded-xl border ${
        isMine
          ? 'border-white/25 bg-black/10'
          : 'border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-900'
      }`}
    >
      {exhausted && !localPreviewUrl ? (
        <div
          className={`flex flex-col items-center justify-center gap-2 p-4 text-center ${
            compact ? 'w-44 h-32' : 'w-56 h-40'
          }`}
        >
          <ImageIcon
            className={`w-6 h-6 ${
              isMine ? 'text-white/80' : 'text-[#9B8E83] dark:text-stone-400'
            }`}
          />
          <p
            className={`text-[11px] ${
              isMine ? 'text-white/90' : 'text-[#75675C] dark:text-stone-300'
            }`}
          >
            {isVi ? 'Không thể tải ảnh minh chứng' : 'Could not load image'}
          </p>
          <button
            type="button"
            onClick={() => {
              setExhausted(false);
              setLoaded(false);
              setRetryCount((prev) => prev + 1);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
              isMine
                ? 'bg-white text-[#B8652B] hover:bg-white/90'
                : 'bg-[#C46A28] text-white hover:bg-[#B05B1E]'
            }`}
          >
            <RefreshCw className="w-3 h-3" />
            <span>{isVi ? 'Thử lại' : 'Retry'}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onOpenLightbox(loaded ? effectiveSrc : localPreviewUrl || src)}
          title={isVi ? 'Nhấn để phóng to ảnh' : 'Click to enlarge image'}
          className="group/img relative block w-full text-left cursor-zoom-in focus:outline-none"
        >
          {!loaded && !localPreviewUrl && (
            <div
              className={`flex items-center justify-center gap-1.5 text-[11px] animate-pulse ${
                compact ? 'w-44 h-36' : 'w-56 sm:w-64 h-44'
              } ${
                isMine
                  ? 'bg-white/15 text-white/90'
                  : 'bg-[#F2EAE0] dark:bg-stone-800 text-[#75675C] dark:text-stone-300'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>{isVi ? 'Đang xử lý ảnh...' : 'Processing image...'}</span>
            </div>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displaySrc}
            alt={isVi ? 'Ảnh đính kèm trong tin nhắn' : 'Chat attachment image'}
            onLoad={() => setLoaded(true)}
            onError={handleError}
            className={`${
              compact ? 'max-w-[200px] max-h-[220px]' : 'max-w-[240px] sm:max-w-[280px] max-h-[320px]'
            } w-auto h-auto object-contain block rounded-xl transition-transform duration-200 group-hover/img:brightness-95 ${
              !loaded && !localPreviewUrl ? 'hidden' : 'block'
            }`}
          />

          {(loaded || localPreviewUrl) && (
            <span className="pointer-events-none absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity">
              <ZoomIn className="w-3.5 h-3.5" />
            </span>
          )}
        </button>
      )}
    </div>
  );
};

/**
 * Renders an uploaded chat photo (e.g. bank transfer receipt) inside a message bubble.
 * Uses src as React key so changing URL resets transient CloudFront retry state cleanly.
 */
export const ChatImageAttachment: React.FC<ChatImageAttachmentProps> = (props) => (
  <ChatImageInner key={props.src} {...props} />
);

interface ChatImageLightboxProps {
  imageUrl: string | null;
  isVi: boolean;
  onClose: () => void;
}

export const ChatImageLightbox: React.FC<ChatImageLightboxProps> = ({
  imageUrl,
  isVi,
  onClose,
}) => {
  useEffect(() => {
    if (!imageUrl) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [imageUrl, onClose]);

  if (!imageUrl || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Xem ảnh đính kèm' : 'View attachment image'}
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-4"
    >
      <div
        className="w-full max-w-4xl flex items-center justify-end gap-2 mb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{isVi ? 'Mở ảnh gốc' : 'Open original'}</span>
        </a>
        <a
          href={imageUrl}
          download
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isVi ? 'Tải xuống' : 'Download'}</span>
        </a>
        <button
          type="button"
          onClick={onClose}
          aria-label={isVi ? 'Đóng' : 'Close'}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl max-h-[82dvh] flex items-center justify-center"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={isVi ? 'Ảnh minh chứng chuyển khoản' : 'Payment proof image'}
          className="max-w-full max-h-[82dvh] rounded-2xl object-contain shadow-2xl border border-white/15 bg-stone-950"
        />
      </div>
    </div>,
    document.body
  );
};
