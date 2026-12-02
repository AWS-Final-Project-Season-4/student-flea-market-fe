'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { ConfirmDeleteItemModal } from '@/components/ui/items/ConfirmDeleteItemModal';
import { itemsApi } from '@/lib/items-api';
import { moderatorApi, ModerationQueueItemDto } from '@/lib/moderator-api';
import { useLanguageStore } from '@/lib/language-store';
import { formatItemCodeDisplay } from '@/types/item';

type StatusFilter = 5 | 1 | 6 | 'ALL';

const POLICY_REJECTION_PRESETS_VI = [
  'Ảnh sản phẩm mờ, thiếu ảnh thật hoặc dùng ảnh minh họa mạng không rõ nguồn.',
  'Mặt hàng thuộc danh mục cấm / hạn chế giao dịch trên sàn sinh viên.',
  'Thông tin giá bán hoặc mô tả không trung thực / có dấu hiệu spam, quảng cáo ngoài luồng.',
  'Địa điểm giao dịch hoặc thông tin liên hệ không hợp lệ theo quy định sàn.',
];

const POLICY_REJECTION_PRESETS_EN = [
  'Photos are blurry, missing real product photos, or using unverified stock images.',
  'Item belongs to prohibited/restricted categories on the student marketplace.',
  'Price or description appears misleading, spam, or violates listing policy.',
  'Meetup location or listing details violate platform guidelines.',
];

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&auto=format&fit=crop&q=80';

export const ProductModerationQueue: React.FC = () => {
  const { language } = useLanguageStore();
  const isVi = language === 'vi';

  const [statusFilter, setStatusFilter] = useState<StatusFilter>(5);
  const [keyword, setKeyword] = useState('');
  const [items, setItems] = useState<ModerationQueueItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [inspectItem, setInspectItem] = useState<ModerationQueueItemDto | null>(null);
  const [inspectImgIdx, setInspectImgIdx] = useState(0);
  const [rejectTarget, setRejectTarget] = useState<ModerationQueueItemDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [takedownTarget, setTakedownTarget] = useState<ModerationQueueItemDto | null>(null);
  const [isTakingDown, setIsTakingDown] = useState(false);
  const [takedownError, setTakedownError] = useState<string | null>(null);

  const loadItems = useCallback(
    async (filter: StatusFilter = statusFilter, q: string = keyword) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await moderatorApi.listItems({
          status: filter === 'ALL' ? undefined : filter,
          keyword: q.trim() || undefined,
          page: 1,
          pageSize: 50,
        });
        setItems(res.items || []);
        setTotalCount(res.totalCount || 0);
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load listing queue.');
      } finally {
        setIsLoading(false);
      }
    },
    [statusFilter, keyword]
  );

  useEffect(() => {
    let active = true;
    moderatorApi
      .listItems({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        keyword: keyword.trim() || undefined,
        page: 1,
        pageSize: 50,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.items || []);
        setTotalCount(res.totalCount || 0);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load listing queue.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    const onQueueUpdated = () => {
      void moderatorApi
        .listItems({
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          keyword: keyword.trim() || undefined,
          page: 1,
          pageSize: 50,
        })
        .then((res) => {
          setItems(res.items || []);
          setTotalCount(res.totalCount || 0);
        })
        .catch(() => { });
    };
    window.addEventListener('sfm:staff-queue-updated', onQueueUpdated);
    return () => window.removeEventListener('sfm:staff-queue-updated', onQueueUpdated);
  }, [statusFilter, keyword]);

  const handleApprove = async (item: ModerationQueueItemDto) => {
    setBusyId(item.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await moderatorApi.approveItem(item.id);
      setNoticeMsg(
        isVi
          ? `Đã duyệt tin "${item.title}" (${formatItemCodeDisplay(item.itemCode)}) lên sàn.`
          : `Approved "${item.title}" (${formatItemCodeDisplay(item.itemCode)}) for public marketplace.`
      );
      if (inspectItem?.id === item.id) setInspectItem(null);
      await loadItems();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to approve listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (reason.length < 5) {
      setErrorMsg(
        isVi
          ? 'Vui lòng nhập lý do từ chối tối thiểu 5 ký tự.'
          : 'Rejection reason must be at least 5 characters.'
      );
      return;
    }

    setBusyId(rejectTarget.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await moderatorApi.rejectItem(rejectTarget.id, reason);
      setNoticeMsg(
        isVi
          ? `Đã từ chối tin "${rejectTarget.title}" và gửi lý do vi phạm cho người bán.`
          : `Rejected "${rejectTarget.title}" with policy feedback.`
      );
      if (inspectItem?.id === rejectTarget.id) setInspectItem(null);
      setRejectTarget(null);
      setRejectReason('');
      await loadItems();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reject listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmTakedown = async () => {
    if (!takedownTarget || isTakingDown) return;
    setIsTakingDown(true);
    setTakedownError(null);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await itemsApi.deleteItem(takedownTarget.id);
      const removedTitle = takedownTarget.title;
      const removedCode = formatItemCodeDisplay(takedownTarget.itemCode);
      if (inspectItem?.id === takedownTarget.id) setInspectItem(null);
      setTakedownTarget(null);
      setNoticeMsg(
        isVi
          ? `Đã gỡ sản phẩm "${removedTitle}" (${removedCode}) khỏi sàn.`
          : `Removed "${removedTitle}" (${removedCode}) from marketplace.`
      );
      await loadItems();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setTakedownError(
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        (isVi ? 'Không thể gỡ sản phẩm. Vui lòng thử lại.' : 'Failed to remove listing.')
      );
    } finally {
      setIsTakingDown(false);
    }
  };

  const presets = isVi ? POLICY_REJECTION_PRESETS_VI : POLICY_REJECTION_PRESETS_EN;

  const getStatusBadge = (status: number) => {
    if (status === 5) {
      return {
        label: isVi ? 'Chờ duyệt' : 'Pending Approval',
        cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    }
    if (status === 1) {
      return {
        label: isVi ? 'Đã duyệt (Đang bán)' : 'Approved (Live)',
        cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    }
    if (status === 6) {
      return {
        label: isVi ? 'Bị từ chối' : 'Rejected',
        cls: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    }
    return {
      label: isVi ? 'Khác' : 'Other',
      cls: 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700',
    };
  };

  return (
    <div className="space-y-6">
      {/* Header + Policy Reference */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-[#C46A28] dark:text-[#F5A764]" />
            <span>{isVi ? 'Kiểm duyệt sản phẩm theo Policy sàn' : 'Product Policy Pre-Moderation'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi
              ? 'Sản phẩm mới đăng chỉ hiển thị công khai sau khi được Moderator / Admin kiểm tra hợp lệ và nhấn Duyệt.'
              : 'New listings stay hidden from public search until verified against platform policy and approved.'}
          </p>
        </div>

        <span className="text-xs font-semibold tabular-nums px-3 py-1.5 rounded-xl bg-[#EFE4D5] dark:bg-stone-800 text-[#5E452F] dark:text-[#F5A764] border border-[#DECCB5] dark:border-stone-700 self-start">
          {isVi ? `Hiển thị: ${totalCount} tin` : `Showing: ${totalCount} items`}
        </span>
      </div>

      {/* Policy Checklist Summary Strip */}
      <div className="rounded-2xl bg-[#FAF6F0] dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 p-4 text-xs text-[#5E4E42] dark:text-stone-300 flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="font-bold text-[#C46A28] dark:text-[#F5A764] flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4" />
          {isVi ? 'Tiêu chí duyệt nhanh:' : 'Policy Checklist:'}
        </span>
        <span>• {isVi ? 'Không hàng cấm / vi phạm pháp luật' : 'No prohibited goods'}</span>
        <span>• {isVi ? 'Ảnh thật rõ nét, khớp mô tả & danh mục' : 'Clear photos matching description'}</span>
        <span>• {isVi ? 'Giá & địa điểm giao dịch minh bạch' : 'Transparent price & meetup spot'}</span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <button type="button" onClick={() => setNoticeMsg(null)} className="cursor-pointer p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters & Search */}
      <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#6D5D52] dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void loadItems(statusFilter, keyword);
              }
            }}
            placeholder={
              isVi ? 'Tìm tên sản phẩm hoặc mã đồ (VD: EL-...)' : 'Search item title or code...'
            }
            className="w-full pl-10 pr-4 py-2.5 min-h-[40px] rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-800 text-xs text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C5A27D]/40"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {(
            [
              { id: 5 as StatusFilter, label: isVi ? 'Chờ duyệt' : 'Pending' },
              { id: 1 as StatusFilter, label: isVi ? 'Đã duyệt' : 'Approved' },
              { id: 6 as StatusFilter, label: isVi ? 'Bị từ chối' : 'Rejected' },
              { id: 'ALL' as StatusFilter, label: isVi ? 'Tất cả' : 'All' },
            ]
          ).map((tab) => (
            <button
              key={String(tab.id)}
              type="button"
              onClick={() => {
                setIsLoading(true);
                setStatusFilter(tab.id);
              }}
              className={`px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${statusFilter === tab.id
                  ? 'bg-[#DFCBB2] dark:bg-[#F5A764] text-[#2A211B] dark:text-stone-950 border border-[#CBB192] dark:border-[#F5A764] shadow-2xs'
                  : 'bg-[#F5EFE7] dark:bg-stone-800 text-[#5E4E42] dark:text-stone-300 hover:bg-[#EAE0D2] dark:hover:bg-stone-700'
                }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => void loadItems(statusFilter, keyword)}
            title={isVi ? 'Làm mới' : 'Refresh'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#DFCEBA] dark:border-stone-700 text-[#4E3F33] dark:text-stone-200 hover:bg-[#FAF6F0] dark:hover:bg-stone-800 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Items Queue Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white dark:bg-stone-900 border border-[#E7DAC9] dark:border-stone-800 animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-[#E7DAC9] dark:border-stone-800 p-12 text-center">
          <Package className="w-10 h-10 text-[#B89B82] mx-auto mb-3" />
          <p className="text-sm font-bold text-[#2A211B] dark:text-stone-100">
            {isVi ? 'Không có tin đăng nào trong mục này.' : 'No listings in this queue.'}
          </p>
          <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi
              ? 'Khi người bán đăng món đồ mới, tin sẽ xuất hiện ở tab Chờ duyệt.'
              : 'Newly posted items will show up in the Pending queue.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {items.map((it) => {
            const badge = getStatusBadge(it.status);
            const cover = it.images[0]?.imageUrl || FALLBACK_IMG;
            const isBusy = busyId === it.id;

            return (
              <div
                key={it.id}
                className="bg-white dark:bg-stone-900 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 p-4 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="flex gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectImgIdx(0);
                      setInspectItem(it);
                    }}
                    className="w-24 h-24 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 shrink-0 relative group cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover} alt={it.title} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-semibold">
                      {it.images.length} {isVi ? 'ảnh' : 'img'}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#7D5435] dark:text-[#E5C9A8] bg-[#FAF7F2] dark:bg-stone-800 px-2 py-0.5 rounded border border-[#EADBCE] dark:border-stone-700">
                        {formatItemCodeDisplay(it.itemCode)}
                      </span>
                      <span className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                        {it.categoryName}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-[#2A211B] dark:text-stone-100 line-clamp-1">
                      {it.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-extrabold text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                        {it.price === 0
                          ? isVi
                            ? 'Miễn phí (0 ₫)'
                            : 'Free'
                          : `${it.price.toLocaleString('vi-VN')} ₫`}
                      </span>
                      <span className="text-[#6D5D52] dark:text-stone-400">
                        • {isVi ? 'SL:' : 'Qty:'} {it.quantity}
                      </span>
                      <span className="text-[#6D5D52] dark:text-stone-400 flex items-center gap-1 truncate max-w-[200px]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {it.location}
                      </span>
                    </div>

                    <p className="text-xs text-[#6D5D52] dark:text-stone-400 flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-[#8C6645] dark:text-[#F5A764]" />
                      <span className="font-semibold text-[#2A211B] dark:text-stone-200">
                        {it.sellerName}
                      </span>
                      {it.sellerSchool && <span>• {it.sellerSchool}</span>}
                    </p>

                    {it.rejectionReason && (
                      <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 line-clamp-2">
                        <strong>{isVi ? 'Lý do từ chối:' : 'Reason:'}</strong> {it.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F0E4D7] dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectImgIdx(0);
                      setInspectItem(it);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-800 hover:bg-[#EFE8DD] dark:hover:bg-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Soi chi tiết & ảnh' : 'Inspect Details'}</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {it.status !== 7 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setTakedownError(null);
                          setTakedownTarget(it);
                        }}
                        title={isVi ? 'Gỡ sản phẩm khỏi sàn' : 'Remove listing from marketplace'}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-stone-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isVi ? 'Gỡ tin' : 'Remove'}</span>
                      </button>
                    )}

                    {it.status !== 6 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(it);
                          setRejectReason('');
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{isVi ? 'Từ chối' : 'Reject'}</span>
                      </button>
                    )}

                    {it.status !== 1 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleApprove(it)}
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>{isVi ? 'Duyệt lên sàn' : 'Approve'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspect Listing Modal */}
      {inspectItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto relative space-y-5">
            <button
              type="button"
              onClick={() => setInspectItem(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#FAF7F2] dark:bg-stone-800 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <span className="font-mono text-xs font-bold text-[#C46A28] dark:text-[#F5A764]">
                {formatItemCodeDisplay(inspectItem.itemCode)} • {inspectItem.categoryName}
              </span>
              <h3 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100 mt-1">
                {inspectItem.title}
              </h3>
            </div>

            {inspectItem.images.length > 0 ? (
              <div className="space-y-2">
                <div className="aspect-video rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={inspectItem.images[inspectImgIdx]?.imageUrl || inspectItem.images[0].imageUrl}
                    alt={inspectItem.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                {inspectItem.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto">
                    {inspectItem.images.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setInspectImgIdx(idx)}
                        className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${idx === inspectImgIdx
                            ? 'border-[#C46A28] dark:border-[#F5A764]'
                            : 'border-[#EADBCE] dark:border-stone-700 opacity-75'
                          }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.imageUrl} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                {isVi
                  ? 'Lưu ý: Tin đăng này chưa có hình ảnh nào được tải lên.'
                  : 'Warning: This listing has no uploaded photos.'}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-2xl bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700">
              <div>
                <p className="text-[#6D5D52] dark:text-stone-400">{isVi ? 'Giá' : 'Price'}</p>
                <p className="font-bold text-[#C46A28] dark:text-[#F5A764] mt-0.5 tabular-nums">
                  {inspectItem.price === 0 ? '0 ₫' : `${inspectItem.price.toLocaleString('vi-VN')} ₫`}
                </p>
              </div>
              <div>
                <p className="text-[#6D5D52] dark:text-stone-400">{isVi ? 'Độ mới' : 'Condition'}</p>
                <p className="font-bold mt-0.5">{inspectItem.conditionName}</p>
              </div>
              <div>
                <p className="text-[#6D5D52] dark:text-stone-400">{isVi ? 'Số lượng' : 'Qty'}</p>
                <p className="font-bold mt-0.5 tabular-nums">{inspectItem.quantity}</p>
              </div>
              <div>
                <p className="text-[#6D5D52] dark:text-stone-400">{isVi ? 'Màu sắc' : 'Color'}</p>
                <p className="font-bold mt-0.5">{inspectItem.color || '—'}</p>
              </div>
            </div>

            <div className="text-xs space-y-2">
              <p>
                <strong>{isVi ? 'Địa điểm giao dịch:' : 'Location:'}</strong> {inspectItem.location}
              </p>
              <p>
                <strong>{isVi ? 'Người bán:' : 'Seller:'}</strong> {inspectItem.sellerName} (
                {inspectItem.sellerEmail})
              </p>
              <div className="p-3 rounded-xl bg-[#FAF7F2]/60 dark:bg-stone-800/60 border border-[#EADBCE] dark:border-stone-700 whitespace-pre-wrap">
                {inspectItem.description?.trim() ||
                  (isVi ? 'Không có mô tả chi tiết.' : 'No description provided.')}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              {inspectItem.status !== 7 && (
                <button
                  type="button"
                  onClick={() => {
                    setTakedownError(null);
                    setTakedownTarget(inspectItem);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-stone-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Gỡ khỏi sàn' : 'Remove Listing'}</span>
                </button>
              )}
              {inspectItem.status !== 6 && (
                <button
                  type="button"
                  onClick={() => {
                    setRejectTarget(inspectItem);
                    setRejectReason('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
                >
                  {isVi ? 'Từ chối vì vi phạm' : 'Reject (Policy)'}
                </button>
              )}
              {inspectItem.status !== 1 && (
                <button
                  type="button"
                  disabled={busyId === inspectItem.id}
                  onClick={() => void handleApprove(inspectItem)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isVi ? 'Xác nhận hợp lệ & Duyệt lên sàn' : 'Approve Listing'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-lg bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Từ chối tin đăng vi phạm Policy' : 'Reject Policy-Violating Listing'}
                </h3>
                <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                  {rejectTarget.title} ({formatItemCodeDisplay(rejectTarget.itemCode)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#6D5D52] dark:text-stone-400">
                {isVi ? 'Chọn nhanh lý do mẫu:' : 'Quick policy reasons:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReason(preset)}
                    className="text-left text-[11px] px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-stone-800 hover:bg-[#EFE8DD] dark:hover:bg-stone-700 border border-[#EADBCE] dark:border-stone-700 cursor-pointer transition"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">
                {isVi ? 'Lý do gửi cho người bán *' : 'Rejection reason for seller *'}
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={500}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={
                  isVi
                    ? 'Mô tả rõ lỗi cần chỉnh sửa để người bán cập nhật lại...'
                    : 'Explain what violates policy or needs fixing...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#C46A28]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs font-semibold cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyId === rejectTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isVi ? 'Xác nhận từ chối' : 'Confirm Reject'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDeleteItemModal
        item={takedownTarget}
        isDeleting={isTakingDown}
        error={takedownError}
        isStaffModeration={true}
        onCancel={() => {
          if (!isTakingDown) {
            setTakedownTarget(null);
            setTakedownError(null);
          }
        }}
        onConfirm={() => void handleConfirmTakedown()}
      />
    </div>
  );
};
