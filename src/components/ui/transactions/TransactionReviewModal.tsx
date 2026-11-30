'use client';

import React, { useState } from 'react';
import { AlertCircle, Loader2, Star, X } from 'lucide-react';
import { PendingReviewDto, ReviewDto, reviewsApi } from '@/lib/reviews-api';
import { formatItemCodeDisplay } from '@/types/item';

interface TransactionReviewModalProps {
  target: PendingReviewDto | null;
  isVi: boolean;
  onClose: () => void;
  onSubmitted: (review: ReviewDto, transactionId: string) => void;
}

const RATING_LABELS_VI: Record<number, string> = {
  1: 'Rất tệ — Không hài lòng',
  2: 'Chưa ổn — Cần cải thiện',
  3: 'Bình thường — Tạm ổn',
  4: 'Tốt — Đáng tin cậy',
  5: 'Tuyệt vời — Rất hài lòng',
};

const RATING_LABELS_EN: Record<number, string> = {
  1: 'Poor — Very dissatisfied',
  2: 'Fair — Below expectations',
  3: 'Good — Satisfactory',
  4: 'Very Good — Reliable',
  5: 'Excellent — Highly recommended',
};

export const TransactionReviewModal: React.FC<TransactionReviewModalProps> = ({
  target,
  isVi,
  onClose,
  onSubmitted,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!target) return null;

  const activeStars = hoverRating || rating;
  const labels = isVi ? RATING_LABELS_VI : RATING_LABELS_EN;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (rating < 1 || rating > 5) {
      setErrorMsg(isVi ? 'Vui lòng chọn từ 1 đến 5 sao.' : 'Please choose 1 to 5 stars.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await reviewsApi.create(target.transactionId, {
        rating,
        comment: comment.trim() || undefined,
      });
      onSubmitted(created, target.transactionId);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể gửi đánh giá lúc này. Vui lòng thử lại.'
            : 'Unable to submit review right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-review-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300">
              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
              <span>{isVi ? 'Đánh giá sau giao dịch' : 'Post-Transaction Review'}</span>
            </span>
            <h3
              id="tx-review-title"
              className="mt-1.5 font-serif text-lg font-bold text-[#2A211B] dark:text-stone-100"
            >
              {target.isTwoWay
                ? isVi
                  ? `Đánh giá ${target.revieweeName}`
                  : `Rate ${target.revieweeName}`
                : isVi
                  ? `Đánh giá người bán ${target.revieweeName}`
                  : `Rate Seller ${target.revieweeName}`}
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#7A6D63] dark:text-stone-400 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Item Summary */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF7F2] dark:bg-stone-800/70 border border-[#EADBCE] dark:border-stone-700">
          {target.itemImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={target.itemImageUrl}
              alt={target.itemTitle}
              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#EADBCE] dark:border-stone-700"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-700 flex items-center justify-center shrink-0 text-amber-500">
              <Star className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-bold text-[#2A211B] dark:text-stone-100 truncate">
              {target.itemTitle}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7A6D63] dark:text-stone-400 mt-0.5">
              <span className="font-mono">{formatItemCodeDisplay(target.itemCode)}</span>
              <span>•</span>
              <span className="font-semibold text-[#C46A28] dark:text-[#F5A764]">
                {target.amount === 0
                  ? isVi
                    ? '0 đ (Tặng miễn phí)'
                    : 'Free (0 VND)'
                  : `${target.amount.toLocaleString('vi-VN')} đ`}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Interactive Star Picker */}
          <div className="text-center space-y-2 py-1">
            <div
              className="inline-flex items-center gap-1.5"
              role="radiogroup"
              aria-label={isVi ? 'Chọn số sao đánh giá' : 'Choose star rating'}
            >
              {[1, 2, 3, 4, 5].map((starValue) => {
                const filled = starValue <= activeStars;
                return (
                  <button
                    key={starValue}
                    type="button"
                    role="radio"
                    aria-checked={rating === starValue}
                    aria-label={`${starValue} ${isVi ? 'sao' : 'stars'}`}
                    onMouseEnter={() => setHoverRating(starValue)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(starValue)}
                    className="p-1.5 rounded-xl hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                  >
                    <Star
                      className={`w-8 h-8 transition-colors ${
                        filled
                          ? 'fill-amber-400 text-amber-400 drop-shadow-2xs'
                          : 'text-stone-300 dark:text-stone-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-bold text-[#B8652B] dark:text-[#F5A764]">
              {labels[activeStars]}
            </p>
          </div>

          {/* Optional Comment */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="tx-review-comment"
                className="text-xs font-bold text-[#2A211B] dark:text-stone-200"
              >
                {isVi ? 'Nhận xét của bạn (không bắt buộc)' : 'Your comment (optional)'}
              </label>
              <span className="text-[11px] text-[#9B8E83] tabular-nums">
                {comment.length}/500
              </span>
            </div>
            <textarea
              id="tx-review-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                isVi
                  ? 'Chia sẻ về thái độ, đúng giờ và tình trạng món đồ so với mô tả...'
                  : 'Share your experience about punctuality, communication, and item condition...'
              }
              className="w-full p-3 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs sm:text-sm text-[#2A211B] dark:text-stone-100 placeholder:text-[#9B8E83] focus:outline-none focus:ring-2 focus:ring-[#F5A764] resize-none"
            />
          </div>

          {!target.countsTowardsTrust && (
            <p className="text-[11px] text-[#7A6D63] dark:text-stone-400 bg-[#FAF7F2] dark:bg-stone-800/60 border border-[#EADBCE] dark:border-stone-700 rounded-xl px-3 py-2">
              {isVi
                ? 'Lưu ý: Đơn tặng miễn phí (0 đ) vẫn hiển thị nhận xét công khai để cộng đồng tham khảo, nhưng không cộng điểm uy tín.'
                : 'Note: Free (0 VND) items still publish your review publicly without affecting trust score.'}
            </p>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F0E4D7] dark:border-stone-800">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#7A6D63] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 cursor-pointer"
            >
              {isVi ? 'Để sau' : 'Later'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-[#E89650] to-[#F5A764] hover:from-[#DC833B] hover:to-[#EC954B] text-white shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isVi ? 'Gửi đánh giá' : 'Submit Review'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
