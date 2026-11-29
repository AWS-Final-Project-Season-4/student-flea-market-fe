'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  ShieldOff,
  UserCheck,
  X,
} from 'lucide-react';
import { adminApi } from '@/lib/admin-api';
import { useLanguageStore } from '@/lib/language-store';
import { AdminSellerRequestDto } from '@/types/admin';

type SellerStatusFilter = 'ALL' | 1 | 2 | 3;

export const SellerApprovalQueue: React.FC = () => {
  const { language } = useLanguageStore();
  const isVi = language === 'vi';

  const [statusFilter, setStatusFilter] = useState<SellerStatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [sellers, setSellers] = useState<AdminSellerRequestDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminSellerRequestDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<AdminSellerRequestDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const loadSellers = useCallback(async (filter: SellerStatusFilter = statusFilter) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApi.listSellerRequests({
        status: filter === 'ALL' ? undefined : filter,
        page: 1,
        pageSize: 50,
      });
      setSellers(res.items || []);
      setTotalCount(res.totalCount || 0);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load seller requests.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    adminApi
      .listSellerRequests({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page: 1,
        pageSize: 50,
      })
      .then((res) => {
        if (!active) return;
        setSellers(res.items || []);
        setTotalCount(res.totalCount || 0);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load seller requests.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  useEffect(() => {
    const onQueueUpdated = () => {
      void adminApi
        .listSellerRequests({
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          page: 1,
          pageSize: 50,
        })
        .then((res) => {
          setSellers(res.items || []);
          setTotalCount(res.totalCount || 0);
        })
        .catch(() => {});
    };
    window.addEventListener('sfm:staff-queue-updated', onQueueUpdated);
    return () => window.removeEventListener('sfm:staff-queue-updated', onQueueUpdated);
  }, [statusFilter]);

  const handleApprove = async (req: AdminSellerRequestDto) => {
    setBusyUserId(req.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await adminApi.approveSellerRequest(req.userId);
      setNoticeMsg(
        isVi
          ? `Đã duyệt quyền bán hàng cho "${req.fullName}".`
          : `Approved seller permission for "${req.fullName}".`
      );
      await loadSellers();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to approve seller request.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyUserId(rejectTarget.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await adminApi.rejectSellerRequest(rejectTarget.userId, rejectReason.trim() || undefined);
      setNoticeMsg(
        isVi
          ? `Đã từ chối đơn đăng ký người bán của "${rejectTarget.fullName}".`
          : `Rejected seller application for "${rejectTarget.fullName}".`
      );
      setRejectTarget(null);
      setRejectReason('');
      await loadSellers();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reject seller request.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setBusyUserId(revokeTarget.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await adminApi.revokeSellerAccess(revokeTarget.userId);
      setNoticeMsg(
        isVi
          ? `Đã thu hồi quyền bán của "${revokeTarget.fullName}".`
          : `Revoked seller access for "${revokeTarget.fullName}".`
      );
      setRevokeTarget(null);
      await loadSellers();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to revoke seller access.');
    } finally {
      setBusyUserId(null);
    }
  };

  const filtered = sellers.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      (s.username || '').toLowerCase().includes(q) ||
      (s.schoolName || '').toLowerCase().includes(q) ||
      (s.studentCode || '').toLowerCase().includes(q) ||
      (s.phoneNumber || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-[#C46A28] dark:text-[#F5A764]" />
            <span>{isVi ? 'Duyệt đơn mở quyền Seller' : 'Seller Verification Queue'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi
              ? 'Kiểm tra thông tin sinh viên (MSSV, trường, Zalo) trước khi cấp hoặc thu hồi quyền đăng bán.'
              : 'Verify student identity details before approving, rejecting, or revoking selling privileges.'}
          </p>
        </div>

        <span className="text-xs font-semibold tabular-nums px-3 py-1.5 rounded-xl bg-[#EFE4D5] dark:bg-stone-800 text-[#5E452F] dark:text-[#F5A764] border border-[#DECCB5] dark:border-stone-700 self-start">
          {isVi ? `Tổng: ${totalCount} hồ sơ` : `Total: ${totalCount}`}
        </span>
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
          <button type="button" onClick={() => setErrorMsg(null)} className="p-1 cursor-pointer">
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
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <button type="button" onClick={() => setNoticeMsg(null)} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#6D5D52] dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isVi ? 'Tìm tên, email, MSSV, trường...' : 'Search name, email, student ID...'
            }
            className="w-full pl-10 pr-4 py-2.5 min-h-[40px] rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#C5A27D]/40"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {(
            [
              { id: 'ALL' as SellerStatusFilter, label: isVi ? 'Tất cả' : 'All' },
              { id: 1 as SellerStatusFilter, label: isVi ? 'Chờ duyệt' : 'Pending' },
              { id: 2 as SellerStatusFilter, label: isVi ? 'Đã duyệt' : 'Approved' },
              { id: 3 as SellerStatusFilter, label: isVi ? 'Từ chối' : 'Rejected' },
            ]
          ).map((pill) => (
            <button
              key={String(pill.id)}
              type="button"
              onClick={() => {
                setIsLoading(true);
                setStatusFilter(pill.id);
              }}
              className={`px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                statusFilter === pill.id
                  ? 'bg-[#DFCBB2] dark:bg-[#F5A764] text-[#2A211B] dark:text-stone-950 border border-[#CBB192] dark:border-[#F5A764] shadow-2xs'
                  : 'bg-[#F5EFE7] dark:bg-stone-800 text-[#5E4E42] dark:text-stone-300 hover:bg-[#EAE0D2] dark:hover:bg-stone-700'
              }`}
            >
              {pill.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadSellers()}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#DFCEBA] dark:border-stone-700 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF6F0] dark:bg-stone-800/80 text-[11px] font-semibold text-[#6D5D52] dark:text-stone-300 uppercase border-b border-[#EDE2D4] dark:border-stone-800">
              <tr>
                <th className="py-3 px-5">{isVi ? 'Sinh viên' : 'Applicant'}</th>
                <th className="py-3 px-4">{isVi ? 'Trường / MSSV / SĐT' : 'Campus & ID'}</th>
                <th className="py-3 px-4">{isVi ? 'Trạng thái' : 'Status'}</th>
                <th className="py-3 px-5 text-right">{isVi ? 'Thao tác' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2E9DD] dark:divide-stone-800">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#6D5D52]">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                    {isVi ? 'Đang tải danh sách...' : 'Loading requests...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#6D5D52] dark:text-stone-400">
                    {isVi ? 'Không có yêu cầu nào khớp.' : 'No matching seller requests.'}
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const isBusy = busyUserId === s.userId;
                  return (
                    <tr key={s.userId} className="hover:bg-[#FCF9F4] dark:hover:bg-stone-800/50">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-[#2A211B] dark:text-stone-100">{s.fullName}</p>
                        <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">{s.email}</p>
                      </td>
                      <td className="py-3.5 px-4 space-y-0.5 text-[11px]">
                        <p className="font-medium">{s.schoolName || '—'}</p>
                        <p className="text-[#6D5D52] dark:text-stone-400">
                          MSSV: <strong>{s.studentCode || '—'}</strong> • Zalo:{' '}
                          <strong>{s.phoneNumber || '—'}</strong>
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {s.sellerStatus === 1 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <Clock className="w-3 h-3" />
                            {isVi ? 'Chờ duyệt' : 'Pending'}
                          </span>
                        ) : s.sellerStatus === 2 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <Check className="w-3 h-3" />
                            {isVi ? 'Đã duyệt' : 'Approved'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            <X className="w-3 h-3" />
                            {isVi ? 'Từ chối' : 'Rejected'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {s.sellerStatus !== 2 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApprove(s)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
                            >
                              {isVi ? 'Duyệt bán' : 'Approve'}
                            </button>
                          )}
                          {s.sellerStatus === 1 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectTarget(s);
                                setRejectReason('');
                              }}
                              className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-semibold text-xs cursor-pointer disabled:opacity-50"
                            >
                              {isVi ? 'Từ chối' : 'Reject'}
                            </button>
                          )}
                          {s.sellerStatus === 2 && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setRevokeTarget(s)}
                              className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-semibold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                              <span>{isVi ? 'Thu hồi' : 'Revoke'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-lg font-bold">
              {isVi ? 'Từ chối đơn đăng ký Seller' : 'Reject Seller Application'}
            </h3>
            <p className="text-xs text-[#6D5D52] dark:text-stone-400">{rejectTarget.fullName}</p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={
                isVi
                  ? 'Lý do từ chối (vd: MSSV chưa khớp hoặc thiếu thông tin)...'
                  : 'Optional rejection reason...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs"
            />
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
                disabled={busyUserId === rejectTarget.userId}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                {isVi ? 'Xác nhận từ chối' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}

      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 rounded-3xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-lg font-bold text-rose-600 dark:text-rose-400">
              {isVi ? 'Thu hồi quyền bán?' : 'Revoke Seller Access?'}
            </h3>
            <p className="text-xs text-[#6D5D52] dark:text-stone-300 leading-relaxed">
              {isVi
                ? `Thu hồi quyền đăng bán của "${revokeTarget.fullName}" sẽ tự động gỡ toàn bộ tin đang mở bán của tài khoản này.`
                : `Revoking seller access for "${revokeTarget.fullName}" will automatically remove all of their active listings.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs font-semibold cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busyUserId === revokeTarget.userId}
                onClick={() => void handleConfirmRevoke()}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                {isVi ? 'Xác nhận thu hồi' : 'Confirm Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
