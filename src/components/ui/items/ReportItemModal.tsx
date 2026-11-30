'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import { reportsApi } from '@/lib/reports-api';
import { formatItemCodeDisplay } from '@/types/item';

const ITEM_REPORT_REASONS: Array<{
  value: number;
  labelVi: string;
  labelEn: string;
  hintVi: string;
  hintEn: string;
}> = [
  {
    value: 8,
    labelVi: 'Lấy ảnh mạng / Không phải ảnh thật',
    labelEn: 'Stock / Internet photos (not real product)',
    hintVi: 'Người bán lấy ảnh từ Google/Shopee thay vì chụp sản phẩm thật.',
    hintEn: 'Seller used downloaded photos instead of real item photos.',
  },
  {
    value: 9,
    labelVi: 'Sản phẩm duyệt ẩu / Sai quy định sàn',
    labelEn: 'Improperly approved / Violates platform rules',
    hintVi: 'Hàng cấm, sai danh mục nghiêm trọng hoặc nội dung không đạt chuẩn được duyệt sót.',
    hintEn: 'Prohibited item, spam, or policy violation passed moderation.',
  },
  {
    value: 6,
    labelVi: 'Tin đăng sai sự thật / Giá ảo',
    labelEn: 'Misleading listing / Fake price',
    hintVi: 'Giá đăng không đúng thực tế, câu view hoặc thông tin sai lệch.',
    hintEn: 'Fake pricing or deceptive listing info.',
  },
  {
    value: 5,
    labelVi: 'Có dấu hiệu lừa đảo / Giả mạo',
    labelEn: 'Scam / Impersonation',
    hintVi: 'Yêu cầu cọc bất thường hoặc nghi ngờ lừa đảo sinh viên.',
    hintEn: 'Suspicious prepayment request or scam behavior.',
  },
  {
    value: 2,
    labelVi: 'Mô tả sai tình trạng thực tế',
    labelEn: 'Condition / Description mismatch',
    hintVi: 'Ghi mới 99% nhưng thực tế hư hỏng hoặc thiếu phụ kiện quan trọng.',
    hintEn: 'Item condition does not match description.',
  },
  {
    value: 7,
    labelVi: 'Vi phạm khác',
    labelEn: 'Other violation',
    hintVi: 'Vui lòng mô tả cụ thể ở ô chi tiết bên dưới.',
    hintEn: 'Please provide specific details below.',
  },
];

interface ReportItemModalProps {
  isOpen: boolean;
  itemId: string;
  itemCode: string;
  itemTitle: string;
  sellerName: string;
  imageUrl?: string | null;
  isVi: boolean;
  onClose: () => void;
}

export const ReportItemModal: React.FC<ReportItemModalProps> = ({
  isOpen,
  itemCode,
  itemTitle,
  sellerName,
  imageUrl,
  isVi,
  onClose,
}) => {
  const [reason, setReason] = useState<number>(8);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const trimmed = description.trim();
  const canSubmit = trimmed.length >= 10 && trimmed.length <= 1000 && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      setErrorMsg(
        isVi
          ? 'Vui lòng nhập mô tả chi tiết tối thiểu 10 ký tự để kiểm duyệt viên xác minh.'
          : 'Please describe the issue in at least 10 characters.'
      );
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await reportsApi.createItemReport({
        itemCode,
        reason,
        description: trimmed,
      });
      setSubmitted(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể gửi báo cáo sản phẩm.'
            : 'Unable to submit listing report.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-item-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 p-5 sm:p-6 shadow-2xl space-y-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label={isVi ? 'Đóng' : 'Close'}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#FAF7F2] dark:bg-stone-800 hover:bg-[#EFE8DD] dark:hover:bg-stone-700 text-[#6D5D52] dark:text-stone-300 flex items-center justify-center cursor-pointer transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
            <Flag className="w-5 h-5" />
          </div>
          <div>
            <h2
              id="report-item-modal-title"
              className="font-serif text-lg font-bold text-[#2A211B] dark:text-stone-100"
            >
              {isVi ? 'Báo cáo sản phẩm vi phạm' : 'Report Listing Violation'}
            </h2>
            <p className="text-xs text-[#6D5D52] dark:text-stone-400">
              {isVi
                ? 'Admin sẽ kiểm tra bài đăng và xử lý công bằng dựa trên bằng chứng.'
                : 'Moderators & Admins will review this listing fairly.'}
            </p>
          </div>
        </div>

        {/* Item Preview */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FBF8F3] dark:bg-stone-800/70 border border-[#EFE8DD] dark:border-stone-800">
          {imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={imageUrl}
              alt={itemTitle}
              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#EADBCE] dark:border-stone-700"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-700 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4 text-[#C46A28]" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-bold text-[#2A211B] dark:text-stone-100 truncate">
              {itemTitle}
            </p>
            <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate">
              {isVi ? 'Người bán:' : 'Seller:'} {sellerName} •{' '}
              <span className="font-mono">{formatItemCodeDisplay(itemCode)}</span>
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="py-5 px-4 text-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                {isVi ? 'Đã gửi báo cáo thành công!' : 'Report submitted!'}
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                {isVi
                  ? 'Cảm ơn bạn đã góp phần giữ sàn giao dịch sinh viên minh bạch. Bạn có thể theo dõi kết quả tại mục Báo cáo của tôi.'
                  : 'Thank you for helping keep the campus marketplace safe. You can track the status in My Reports.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition"
            >
              {isVi ? 'Đóng' : 'Done'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200">
                {isVi ? 'Chọn lý do vi phạm *' : 'Select violation reason *'}
              </label>
              <div className="space-y-1.5">
                {ITEM_REPORT_REASONS.map((opt) => {
                  const active = reason === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                        active
                          ? 'border-[#C46A28] bg-[#FBF4EB] dark:border-[#F5A764] dark:bg-stone-800'
                          : 'border-[#EFE8DD] dark:border-stone-800 hover:bg-[#FAF7F2] dark:hover:bg-stone-800/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="item-report-reason"
                        checked={active}
                        onChange={() => setReason(opt.value)}
                        className="mt-0.5 accent-[#C46A28] dark:accent-[#F5A764]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100">
                          {isVi ? opt.labelVi : opt.labelEn}
                        </p>
                        <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                          {isVi ? opt.hintVi : opt.hintEn}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-[#2A211B] dark:text-stone-200">
                  {isVi ? 'Mô tả chi tiết bằng chứng *' : 'Detailed explanation *'}
                </label>
                <span className="text-[11px] text-[#75675C] dark:text-stone-400 tabular-nums">
                  {trimmed.length}/1000
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isVi
                    ? 'Ví dụ: Ảnh đăng tải lấy nguyên từ trang Shopee / Google, hoặc sản phẩm thuộc danh mục cấm / duyệt sai quy định...'
                    : 'Explain why this listing violates platform guidelines (at least 10 characters)...'
                }
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/70 dark:bg-stone-800 text-xs sm:text-sm text-[#2A211B] dark:text-stone-100 placeholder:text-[#75675C] focus:outline-none focus:ring-2 focus:ring-[#F5A764] resize-none"
              />
            </div>

            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <span>
                {isVi
                  ? 'Lưu ý: Báo cáo sai sự thật hoặc cố tình quấy rối người bán sẽ bị gửi cảnh báo (lần 1–2) và khóa tài khoản vĩnh viễn khi tái phạm đến lần thứ 3.'
                  : 'Notice: False or abusive reports result in account warnings (strikes 1–2) and a permanent ban on the 3rd strike.'}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8DD] dark:border-stone-800">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs font-semibold text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
                <span>{isSubmitting ? (isVi ? 'Đang gửi...' : 'Submitting...') : isVi ? 'Gửi báo cáo' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
