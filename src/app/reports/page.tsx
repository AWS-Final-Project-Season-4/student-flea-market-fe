'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  ShieldAlert,
} from 'lucide-react';
import { Navbar } from '@/components/ui/layout/Navbar';
import { useAuthStore } from '@/lib/auth-store';
import { useLanguageStore } from '@/lib/language-store';
import { profileApi } from '@/lib/profile-api';
import { MyReportDto, reportsApi } from '@/lib/reports-api';
import { formatItemCodeDisplay } from '@/types/item';

const MAX_FALSE_REPORT_STRIKES = 3;

function MyReportsContent() {
  const router = useRouter();
  const { language } = useLanguageStore();
  const isVi = language === 'vi';
  const { user, isAuthenticated, isInitialized, initAuth, setUser } = useAuthStore();

  const [reports, setReports] = useState<MyReportDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/login?redirect=/reports');
    }
  }, [isInitialized, isAuthenticated, router]);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) return;
    let active = true;

    const load = async () => {
      try {
        const [reportsRes, profileRes] = await Promise.allSettled([
          reportsApi.listMine(1, 50),
          profileApi.getProfile(),
        ]);

        if (!active) return;
        if (reportsRes.status === 'fulfilled') {
          setReports(reportsRes.value.items ?? []);
          setErrorMsg(null);
        } else {
          setErrorMsg(
            reportsRes.reason instanceof Error
              ? reportsRes.reason.message
              : isVi
                ? 'Không thể tải danh sách báo cáo.'
                : 'Unable to load reports.'
          );
        }

        if (profileRes.status === 'fulfilled') {
          setUser(profileRes.value);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [isInitialized, isAuthenticated, isVi, setUser]);

  if (!isInitialized || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-10 h-10 rounded-full border-4 border-[#EADBCE] border-t-[#E89650] animate-spin" />
        </div>
      </div>
    );
  }

  const strikes = Math.max(
    user?.falseReportCount ?? 0,
    reports.filter((r) => r.isFalseReport).length
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col">
      <Navbar />

      <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D5D52] dark:text-stone-400 hover:text-[#C46A28] dark:hover:text-[#F5A764] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isVi ? 'Quay lại trang chủ' : 'Back to marketplace'}</span>
          </Link>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2.5">
                <Flag className="w-6 h-6 text-[#C46A28] dark:text-[#F5A764]" />
                <span>{isVi ? 'Báo cáo vi phạm đã gửi' : 'My Submitted Reports'}</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400 mt-1">
                {isVi
                  ? 'Theo dõi trạng thái xử lý và phản hồi từ đội ngũ kiểm duyệt viên.'
                  : 'Track status and moderation feedback on reports you submitted.'}
              </p>
            </div>

            <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 text-[#6D5D52] dark:text-stone-300 tabular-nums">
              {reports.length} {isVi ? 'báo cáo' : 'reports'}
            </span>
          </div>
        </div>

        {/* False Report Warning Banner */}
        {strikes > 0 && (
          <div
            role="alert"
            className="rounded-3xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-4 sm:p-5 flex items-start gap-3 text-rose-900 dark:text-rose-200"
          >
            <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-bold">
                {isVi
                  ? `Cảnh báo báo cáo sai sự thật (${strikes}/${MAX_FALSE_REPORT_STRIKES})`
                  : `False Report Warning (${strikes}/${MAX_FALSE_REPORT_STRIKES})`}
              </p>
              <p className="opacity-90 leading-relaxed">
                {strikes >= MAX_FALSE_REPORT_STRIKES
                  ? isVi
                    ? 'Tài khoản đã đạt ngưỡng báo cáo sai tối đa và bị khóa vĩnh viễn.'
                    : 'This account has reached the maximum false report limit and is permanently banned.'
                  : isVi
                    ? `Bạn đã nhận ${strikes} cảnh báo do gửi báo cáo sai sự thật. Nếu tái phạm đủ ${MAX_FALSE_REPORT_STRIKES} lần, hệ thống sẽ tự động khóa tài khoản vĩnh viễn.`
                    : `You have ${strikes} warning(s) for inaccurate reports. Reaching ${MAX_FALSE_REPORT_STRIKES} strikes results in an automatic permanent ban.`}
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 p-4 flex items-center gap-2 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-28 rounded-3xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-stone-900 border border-dashed border-[#EADBCE] dark:border-stone-800 p-12 text-center space-y-2">
            <Flag className="w-9 h-9 mx-auto text-[#C46A28]/40 dark:text-[#F5A764]/40" />
            <p className="text-sm font-bold text-[#2A211B] dark:text-stone-200">
              {isVi ? 'Bạn chưa gửi báo cáo vi phạm nào.' : 'You have not submitted any reports.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {reports.map((rpt) => (
              <article
                key={rpt.id}
                className={`rounded-3xl border bg-white dark:bg-stone-900 p-5 space-y-3 ${
                  rpt.isFalseReport
                    ? 'border-rose-300 dark:border-rose-900/80'
                    : 'border-[#EADBCE] dark:border-stone-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FBF4EB] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#9F511A] dark:text-[#F5A764]">
                      {rpt.reasonName}
                    </span>
                    <StatusPill status={rpt.status} isFalse={Boolean(rpt.isFalseReport)} isVi={isVi} />
                  </div>
                  <span className="text-[11px] text-[#75675C] dark:text-stone-400 tabular-nums">
                    {new Date(rpt.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US')}
                  </span>
                </div>

                {rpt.itemTitle && (
                  <p className="text-sm font-bold text-[#2A211B] dark:text-stone-100">
                    {rpt.itemId ? (
                      <Link href={`/items/${rpt.itemId}`} className="hover:text-[#C46A28] dark:hover:text-[#F5A764] hover:underline">
                        {rpt.itemTitle}
                      </Link>
                    ) : (
                      rpt.itemTitle
                    )}
                    {rpt.itemCode && (
                      <span className="ml-2 text-xs font-mono text-[#75675C] dark:text-stone-400">
                        {formatItemCodeDisplay(rpt.itemCode)}
                      </span>
                    )}
                  </p>
                )}

                <p className="text-xs sm:text-sm text-[#6D5D52] dark:text-stone-300 bg-[#FAF7F2] dark:bg-stone-800/60 p-3 rounded-2xl border border-[#EFE8DD] dark:border-stone-800">
                  {rpt.description}
                </p>

                {rpt.isFalseReport && (
                  <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      {isVi
                        ? 'Cảnh báo: Báo cáo này bị xác định sai sự thật và đã cộng 1 lần cảnh báo vào tài khoản của bạn.'
                        : 'Warning: This report was marked inaccurate and added 1 strike to your account.'}
                    </span>
                  </div>
                )}

                {rpt.adminNote && (
                  <div className="rounded-2xl bg-[#FBF8F3] dark:bg-stone-800/80 border border-[#EADBCE] dark:border-stone-700 p-3 text-xs text-[#2A211B] dark:text-stone-200">
                    <strong className="text-[#C46A28] dark:text-[#F5A764]">
                      {isVi ? 'Phản hồi kiểm duyệt:' : 'Moderation note:'}
                    </strong>{' '}
                    {rpt.adminNote}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function MyReportsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950" />}>
      <MyReportsContent />
    </Suspense>
  );
}

function StatusPill({
  status,
  isFalse,
  isVi,
}: {
  status: number;
  isFalse: boolean;
  isVi: boolean;
}) {
  if (isFalse) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
        <AlertTriangle className="w-3 h-3" />
        <span>{isVi ? 'Báo cáo sai (Cảnh báo)' : 'False Report (Warned)'}</span>
      </span>
    );
  }
  if (status === 1) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        <Clock className="w-3 h-3" />
        <span>{isVi ? 'Chờ xử lý' : 'Pending'}</span>
      </span>
    );
  }
  if (status === 2) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
        <Eye className="w-3 h-3" />
        <span>{isVi ? 'Đang xem xét' : 'Reviewing'}</span>
      </span>
    );
  }
  if (status === 3) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 className="w-3 h-3" />
        <span>{isVi ? 'Đã xử lý vi phạm' : 'Resolved'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300">
      <span>{isVi ? 'Đã bác bỏ' : 'Dismissed'}</span>
    </span>
  );
}
