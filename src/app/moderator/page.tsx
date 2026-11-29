'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Loader2,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { moderatorApi, ModerationQueueItemDto, ModeratorDashboardDto } from '@/lib/moderator-api';
import { adminApi } from '@/lib/admin-api';
import { AdminSellerRequestDto } from '@/types/admin';
import { SupportThreadDto } from '@/types/support';
import { useLanguageStore } from '@/lib/language-store';
import { formatItemCodeDisplay } from '@/types/item';

export default function ModeratorOverviewPage() {
  const { language } = useLanguageStore();
  const isVi = language === 'vi';

  const [data, setData] = useState<ModeratorDashboardDto | null>(null);
  const [pendingItems, setPendingItems] = useState<ModerationQueueItemDto[]>([]);
  const [pendingSellers, setPendingSellers] = useState<AdminSellerRequestDto[]>([]);
  const [supportThreads, setSupportThreads] = useState<SupportThreadDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [approvingItemId, setApprovingItemId] = useState<string | null>(null);

  const fetchOverviewData = useCallback(async () => {
    const [dashboardRes, itemsRes, sellersRes, supportRes] = await Promise.all([
      moderatorApi.getDashboard(),
      moderatorApi.listItems({ status: 5, page: 1, pageSize: 6 }),
      adminApi.listSellerRequests({ status: 1, page: 1, pageSize: 5 }),
      moderatorApi.listSupportThreads({ page: 1, pageSize: 6 }),
    ]);
    return { dashboardRes, itemsRes, sellersRes, supportRes };
  }, []);

  const applyOverviewResult = useCallback(
    (res: Awaited<ReturnType<typeof fetchOverviewData>>) => {
      setErrorMsg(null);
      setData(res.dashboardRes);
      setPendingItems(res.itemsRes.items);
      setPendingSellers(res.sellersRes.items);
      setSupportThreads(res.supportRes.items.filter((t) => t.status !== 3).slice(0, 4));
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetchOverviewData()
      .then((res) => {
        if (active) applyOverviewResult(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : isVi
              ? 'Không thể tải dữ liệu kiểm duyệt.'
              : 'Unable to load moderator overview.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyOverviewResult, fetchOverviewData, isVi]);

  const handleRefresh = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchOverviewData();
      applyOverviewResult(res);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể tải dữ liệu kiểm duyệt.'
            : 'Unable to load moderator overview.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickApproveItem = async (item: ModerationQueueItemDto) => {
    setApprovingItemId(item.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await moderatorApi.approveItem(item.id);
      setPendingItems((prev) => prev.filter((x) => x.id !== item.id));
      setData((prev) =>
        prev
          ? {
              ...prev,
              pendingItemsCount: Math.max(0, prev.pendingItemsCount - 1),
              approvedItemsCount: prev.approvedItemsCount + 1,
            }
          : prev
      );
      setNoticeMsg(
        isVi
          ? `Đã duyệt sản phẩm "${item.title}" hiển thị công khai trên sàn.`
          : `Approved listing "${item.title}" for public display.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể duyệt sản phẩm.'
            : 'Unable to approve item.'
      );
    } finally {
      setApprovingItemId(null);
    }
  };

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return pendingItems;
    return pendingItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.itemCode && item.itemCode.toLowerCase().includes(q)) ||
        item.sellerName.toLowerCase().includes(q) ||
        (item.location && item.location.toLowerCase().includes(q))
    );
  }, [pendingItems, filterText]);

  const pendingItemsCount = data?.pendingItemsCount ?? 0;
  const pendingSellersCount = data?.pendingSellersCount ?? 0;
  const activeSupportCount =
    (data?.openSupportThreadsCount ?? 0) + (data?.inProgressSupportThreadsCount ?? 0);

  return (
    <div className="space-y-6">
      {/* 1. HERO / WELCOME BANNER */}
      <div className="rounded-2xl bg-gradient-to-r from-[#F6EFE6] via-[#EFE4D6] to-[#E7D8C5] dark:from-stone-900 dark:via-stone-900 dark:to-stone-800 border border-[#DFCEBA] dark:border-stone-800 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs dark:shadow-none">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-stone-800 border border-[#DFCEBA] dark:border-stone-700 text-[#845938] dark:text-[#F5A764] text-[11px] font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isVi ? 'Không gian làm việc Kiểm duyệt viên' : 'Moderator Workspace'}
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-[#2A211B] dark:text-stone-100 mt-3 tracking-tight">
            {isVi ? 'Tổng quan kiểm duyệt & tư vấn sàn' : 'Moderation & Support Overview'}
          </h2>
          <p className="text-xs sm:text-sm text-[#5E4E42] dark:text-stone-300 mt-1 max-w-2xl">
            {isVi
              ? 'Duyệt sản phẩm hợp lệ theo policy trước khi hiển thị công khai, xét duyệt Seller mới và hỗ trợ sinh viên realtime. Quyền khóa tài khoản, danh mục và báo cáo do Admin quản lý.'
              : 'Review new listings against marketplace policies, verify seller applications, and assist students in realtime. Account bans, categories, and reports remain Admin-only.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-stone-800 hover:bg-[#FAF6F0] dark:hover:bg-stone-700 border border-[#DCCAB5] dark:border-stone-700 text-xs font-semibold text-[#3B2E24] dark:text-stone-200 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isVi ? 'Làm mới dữ liệu' : 'Refresh Data'}</span>
          </button>

          <Link
            href="/moderator/items"
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#DFCBB2] dark:bg-[#F5A764] hover:bg-[#D5BD9F] dark:hover:bg-[#E89650] text-xs font-semibold text-[#2A211B] dark:text-stone-950 border border-[#CBB192] dark:border-[#F5A764] shadow-xs transition"
          >
            <span>{isVi ? 'Duyệt sản phẩm chờ' : 'Review Pending Items'}</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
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
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{noticeMsg}</span>
          </div>
          <button type="button" onClick={() => setNoticeMsg(null)} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. KPI SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/moderator/items"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-[#E7DAC9] dark:border-stone-800 bg-gradient-to-br from-white to-[#FAF4EB] dark:from-stone-900 dark:to-stone-900 shadow-xs dark:shadow-none hover:border-[#CBB192] dark:hover:border-[#F5A764] transition block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#7A563A] dark:text-[#F5A764] uppercase tracking-wider">
              {isVi ? 'Sản phẩm chờ duyệt' : 'Pending Items'}
            </span>
            <div className="p-2.5 rounded-xl bg-[#EFE4D5] dark:bg-amber-950/60 text-[#855A3C] dark:text-amber-300">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#2A211B] dark:text-stone-100">
              {pendingItemsCount.toLocaleString()}
            </div>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                pendingItemsCount > 0
                  ? 'text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70'
                  : 'text-[#6B482C] dark:text-stone-300 bg-[#EFE4D5] dark:bg-stone-800'
              }`}
            >
              {pendingItemsCount > 0
                ? isVi
                  ? 'Cần kiểm tra'
                  : 'Needs review'
                : isVi
                  ? 'Đã duyệt hết'
                  : 'All caught up'}
            </span>
          </div>
          <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi ? 'Tin đăng mới đợi kiểm tra policy sàn' : 'Listings waiting before going live'}
          </p>
        </Link>

        <Link
          href="/moderator/sellers"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-[#E7DAC9] dark:border-stone-800 shadow-xs dark:shadow-none hover:border-[#CBB192] dark:hover:border-[#F5A764] transition block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6D5D52] dark:text-stone-400 uppercase tracking-wider">
              {isVi ? 'Seller chờ duyệt' : 'Pending Sellers'}
            </span>
            <div className="p-2.5 rounded-xl bg-[#EDF3F6] dark:bg-sky-950/60 text-[#386077] dark:text-sky-300">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#2A211B] dark:text-stone-100">
              {pendingSellersCount.toLocaleString()}
            </div>
            <span className="text-[11px] font-semibold tabular-nums text-[#6D5D52] dark:text-stone-300 bg-[#F5EFE7] dark:bg-stone-800 px-2 py-0.5 rounded-full">
              {isVi ? 'Hồ sơ KYC' : 'KYC queue'}
            </span>
          </div>
          <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi ? 'Tài khoản đang đợi cấp quyền đăng bán' : 'Accounts waiting for selling permission'}
          </p>
        </Link>

        <Link
          href="/moderator/support"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-[#E7DAC9] dark:border-stone-800 shadow-xs dark:shadow-none hover:border-[#CBB192] dark:hover:border-[#F5A764] transition block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6D5D52] dark:text-stone-400 uppercase tracking-wider">
              {isVi ? 'Tư vấn khách hàng' : 'Customer Support'}
            </span>
            <div className="p-2.5 rounded-xl bg-[#EDF6EF] dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
              <Headphones className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#2A211B] dark:text-stone-100">
              {activeSupportCount.toLocaleString()}
            </div>
            <span className="text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
              {data?.myAssignedSupportCount ?? 0} {isVi ? 'của bạn' : 'assigned'}
            </span>
          </div>
          <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-1 tabular-nums">
            {data?.openSupportThreadsCount ?? 0} {isVi ? 'mới tạo' : 'open'} •{' '}
            {data?.inProgressSupportThreadsCount ?? 0} {isVi ? 'đang xử lý' : 'in progress'}
          </p>
        </Link>

        <Link
          href="/moderator/items"
          className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-[#E7DAC9] dark:border-stone-800 shadow-xs dark:shadow-none hover:border-[#CBB192] dark:hover:border-[#F5A764] transition block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6D5D52] dark:text-stone-400 uppercase tracking-wider">
              {isVi ? 'Tin đã kiểm duyệt' : 'Reviewed Listings'}
            </span>
            <div className="p-2.5 rounded-xl bg-[#F4ECE1] dark:bg-stone-800 text-[#845938] dark:text-[#F5A764]">
              <PackageCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[#2A211B] dark:text-stone-100">
              {(data?.approvedItemsCount ?? 0).toLocaleString()}
            </div>
            <span className="text-[11px] font-semibold tabular-nums text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full">
              {data?.rejectedItemsCount ?? 0} {isVi ? 'từ chối' : 'rejected'}
            </span>
          </div>
          <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi ? 'Tổng tin đạt chuẩn hiển thị trên sàn' : 'Approved listings published live'}
          </p>
        </Link>
      </div>

      {/* 3. PENDING ITEMS TABLE + SELLER & SUPPORT SNAPSHOT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Pending Policy Listings Table (2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-stone-900 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 shadow-xs dark:shadow-none overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#EFE5D8] dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Sản phẩm mới chờ duyệt policy' : 'Pending Policy Review Listings'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFE4D5] dark:bg-stone-800 text-[#6B482C] dark:text-[#F5A764] font-bold text-xs tabular-nums">
                  {pendingItemsCount} {isVi ? 'chờ duyệt' : 'pending'}
                </span>
              </div>
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                {isVi
                  ? 'Kiểm tra hình ảnh, mô tả và policy sàn trước khi duyệt hiển thị công khai'
                  : 'Inspect item details and marketplace compliance before publishing'}
              </p>
            </div>

            <div className="relative">
              <label htmlFor="mod-overview-item-search" className="sr-only">
                {isVi ? 'Tìm sản phẩm chờ duyệt' : 'Search pending items'}
              </label>
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-[#6D5D52] dark:text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="mod-overview-item-search"
                type="text"
                placeholder={isVi ? 'Tìm tên món, mã, người bán...' : 'Search item, code, seller...'}
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="pl-9 pr-4 py-2 min-h-[40px] text-xs rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-800 text-[#2A211B] dark:text-stone-100 placeholder-[#75675C] dark:placeholder-stone-400 focus:bg-white dark:focus:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-[#C5A27D]/40 dark:focus:ring-[#F5A764]/40 w-full sm:w-56"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#3B2E24] dark:text-stone-200">
              <thead className="bg-[#FAF6F0] dark:bg-stone-800/80 text-[11px] font-semibold text-[#6D5D52] dark:text-stone-300 uppercase tracking-wider border-b border-[#EDE2D4] dark:border-stone-800">
                <tr>
                  <th className="py-3 px-4 sm:px-6">{isVi ? 'Sản phẩm' : 'Listing'}</th>
                  <th className="py-3 px-4">{isVi ? 'Người bán' : 'Seller'}</th>
                  <th className="py-3 px-4">{isVi ? 'Giá / Đăng lúc' : 'Price / Listed'}</th>
                  <th className="py-3 px-4 sm:px-6 text-right">{isVi ? 'Thao tác' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2E9DD] dark:divide-stone-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#6D5D52] dark:text-stone-400">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#B5916B] dark:text-[#F5A764]" />
                      {isVi ? 'Đang tải danh sách chờ duyệt...' : 'Loading pending listings...'}
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#6D5D52] dark:text-stone-400">
                      {pendingItems.length === 0
                        ? isVi
                          ? 'Hiện chưa có sản phẩm nào đang chờ duyệt.'
                          : 'No pending items right now.'
                        : isVi
                          ? 'Không tìm thấy sản phẩm khớp từ khóa.'
                          : 'No items match your filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const isBusy = approvingItemId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FCF9F4] dark:hover:bg-stone-800/50 transition"
                      >
                        <td className="py-3.5 px-4 sm:px-6">
                          <div className="font-semibold text-[#2A211B] dark:text-stone-100 line-clamp-1">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                            {formatItemCodeDisplay(item.itemCode)} • {item.categoryName}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-xs font-medium text-[#3B2E24] dark:text-stone-200">
                            {item.sellerName}
                          </div>
                          <div className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate max-w-[180px]">
                            {item.location || item.sellerSchool || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-[#845938] dark:text-[#F5A764] tabular-nums">
                            {item.price.toLocaleString('vi-VN')}đ
                          </div>
                          <div className="text-[11px] text-[#6D5D52] dark:text-stone-400 tabular-nums">
                            {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleQuickApproveItem(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs transition shadow-2xs cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>{isVi ? 'Duyệt' : 'Approve'}</span>
                            </button>
                            <Link
                              href="/moderator/items"
                              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DFCEBA] dark:border-stone-700 hover:bg-[#FAF6F0] dark:hover:bg-stone-800 text-[#4E3F33] dark:text-stone-200 font-medium text-xs transition"
                            >
                              <span>{isVi ? 'Chi tiết' : 'Inspect'}</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-[#FAF6F0] dark:bg-stone-800/60 border-t border-[#EDE2D4] dark:border-stone-800 flex items-center justify-between text-xs text-[#6D5D52] dark:text-stone-400">
            <span className="tabular-nums">
              {isVi
                ? `Đang hiển thị ${filteredItems.length} tin chờ duyệt`
                : `Showing ${filteredItems.length} pending listings`}
            </span>
            <Link
              href="/moderator/items"
              className="font-semibold text-[#845938] hover:text-[#5F3D23] dark:text-[#F5A764] dark:hover:text-[#FBD6B0] flex items-center gap-1"
            >
              <span>{isVi ? 'Mở toàn bộ hàng chờ duyệt' : 'Open full moderation queue'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right Snapshot Card: Sellers + Customer Support (1 col) */}
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-[#E7DAC9] dark:border-stone-800 shadow-xs dark:shadow-none space-y-5">
          {/* Seller Requests Snapshot */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Hồ sơ Seller mới' : 'Pending Sellers'}
                </h3>
                <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-0.5 tabular-nums">
                  {pendingSellersCount} {isVi ? 'hồ sơ đợi xét duyệt' : 'awaiting KYC approval'}
                </p>
              </div>
              <Link
                href="/moderator/sellers"
                className="text-xs font-semibold text-[#845938] hover:text-[#5F3D23] dark:text-[#F5A764] dark:hover:text-[#FBD6B0] inline-flex items-center gap-1"
              >
                <span>{isVi ? 'Duyệt ngay' : 'Review'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {pendingSellers.length === 0 ? (
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 py-3 px-3 rounded-xl bg-[#FAF6F0] dark:bg-stone-800/60">
                {isVi ? 'Chưa có đơn đăng ký Seller mới.' : 'No pending seller applications.'}
              </p>
            ) : (
              <div className="space-y-2">
                {pendingSellers.slice(0, 3).map((seller) => (
                  <Link
                    key={seller.userId}
                    href="/moderator/sellers"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF6F0] dark:bg-stone-800/60 hover:bg-[#F2E9DD] dark:hover:bg-stone-800 border border-[#EDE2D4] dark:border-stone-800 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2A211B] dark:text-stone-100 truncate">
                        {seller.fullName}
                      </p>
                      <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate">
                        {seller.schoolName || seller.email}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 shrink-0">
                      {isVi ? 'Chờ KYC' : 'Pending'}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Support Threads Snapshot */}
          <div className="pt-4 border-t border-[#EFE5D8] dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Tư vấn khách hàng' : 'Live Support Chats'}
                </h3>
                <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-0.5 tabular-nums">
                  {activeSupportCount} {isVi ? 'phiên cần phản hồi' : 'active conversations'}
                </p>
              </div>
              <Link
                href="/moderator/support"
                className="text-xs font-semibold text-[#845938] hover:text-[#5F3D23] dark:text-[#F5A764] dark:hover:text-[#FBD6B0] inline-flex items-center gap-1"
              >
                <span>{isVi ? 'Mở chat' : 'Open'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {supportThreads.length === 0 ? (
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 py-3 px-3 rounded-xl bg-[#FAF6F0] dark:bg-stone-800/60">
                {isVi ? 'Hiện chưa có yêu cầu tư vấn mới.' : 'No open support threads right now.'}
              </p>
            ) : (
              <div className="space-y-2">
                {supportThreads.slice(0, 3).map((thread) => (
                  <Link
                    key={thread.id}
                    href="/moderator/support"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF6F0] dark:bg-stone-800/60 hover:bg-[#F2E9DD] dark:hover:bg-stone-800 border border-[#EDE2D4] dark:border-stone-800 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2A211B] dark:text-stone-100 truncate">
                        {thread.subject}
                      </p>
                      <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate">
                        {thread.customer.fullName}
                      </p>
                    </div>
                    {thread.staffUnreadCount > 0 ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0 tabular-nums">
                        {thread.staffUnreadCount} {isVi ? 'mới' : 'new'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFE4D5] dark:bg-stone-800 text-[#6B482C] dark:text-stone-300 shrink-0">
                        {thread.status === 1
                          ? isVi
                            ? 'Chờ nhận'
                            : 'Open'
                          : isVi
                            ? 'Đang chat'
                            : 'Active'}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
