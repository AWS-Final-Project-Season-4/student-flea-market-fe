'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  UserCheck,
} from 'lucide-react';
import type { StaffQueueAlertEvent } from '@/lib/chat-hub';

interface StaffNotificationBellProps {
  role: 'admin' | 'moderator';
  pendingItemsCount: number;
  pendingSellersCount: number;
  openSupportCount: number;
  openReportsCount?: number;
  isVi: boolean;
  recentAlerts: StaffQueueAlertEvent[];
}

export function StaffNotificationBell({
  role,
  pendingItemsCount,
  pendingSellersCount,
  openSupportCount,
  openReportsCount = 0,
  isVi,
  recentAlerts,
}: StaffNotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const itemsHref = role === 'admin' ? '/admin/items' : '/moderator/items';
  const sellersHref = role === 'admin' ? '/admin/listings' : '/moderator/sellers';
  const supportHref = role === 'admin' ? '/admin/support' : '/moderator/support';

  const queueEntries = [
    pendingItemsCount > 0 && {
      key: 'items',
      title: isVi
        ? `${pendingItemsCount} sản phẩm mới chờ duyệt`
        : `${pendingItemsCount} pending listing(s)`,
      subtitle: isVi
        ? 'Kiểm tra policy sàn trước khi cho hiển thị'
        : 'Review policy before publishing',
      href: itemsHref,
      icon: ClipboardCheck,
      tone: 'bg-amber-100 dark:bg-amber-950/70 text-[#855A3C] dark:text-amber-300',
    },
    pendingSellersCount > 0 && {
      key: 'sellers',
      title: isVi
        ? `${pendingSellersCount} đơn đăng ký Seller mới`
        : `${pendingSellersCount} seller application(s)`,
      subtitle: isVi
        ? 'Sinh viên đang đợi xét duyệt mở quyền bán'
        : 'Students waiting for seller verification',
      href: sellersHref,
      icon: UserCheck,
      tone: 'bg-[#EDE3D5] dark:bg-sky-950/70 text-[#6B482C] dark:text-sky-300',
    },
    openSupportCount > 0 && {
      key: 'support',
      title: isVi
        ? `${openSupportCount} yêu cầu tư vấn khách hàng`
        : `${openSupportCount} active support chat(s)`,
      subtitle: isVi
        ? 'Sinh viên đang đợi nhân viên hỗ trợ trực tuyến'
        : 'Students waiting for staff support reply',
      href: supportHref,
      icon: Headphones,
      tone: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
    },
    role === 'admin' &&
      openReportsCount > 0 && {
        key: 'reports',
        title: isVi
          ? `${openReportsCount} báo cáo vi phạm đang mở`
          : `${openReportsCount} open violation report(s)`,
        subtitle: isVi
          ? 'Cần Admin kiểm tra & phân xử tranh chấp'
          : 'Requires Admin moderation review',
        href: '/admin/reports',
        icon: AlertTriangle,
        tone: 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300',
      },
  ].filter(Boolean) as Array<{
    key: string;
    title: string;
    subtitle: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
  }>;

  const totalBadge =
    pendingItemsCount +
    pendingSellersCount +
    openSupportCount +
    (role === 'admin' ? openReportsCount : 0);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={isVi ? 'Thông báo kiểm duyệt' : 'Moderation notifications'}
        title={isVi ? 'Thông báo kiểm duyệt' : 'Moderation notifications'}
        className="relative w-10 h-10 flex items-center justify-center rounded-full border border-[#DFCEBA] dark:border-stone-700 hover:border-[#C9AE8B] dark:hover:border-stone-600 bg-[#FAF6F0] dark:bg-stone-900 hover:bg-[#F3ECE2] dark:hover:bg-stone-800 text-[#3B2E24] dark:text-stone-100 shadow-2xs transition cursor-pointer"
      >
        <Bell aria-hidden="true" className="w-4 h-4" />
        {totalBadge > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white dark:ring-stone-950">
            {totalBadge > 99 ? '99+' : totalBadge}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-stone-900 rounded-2xl shadow-2xl dark:shadow-black/60 border border-[#E7DAC9] dark:border-stone-800 overflow-hidden z-50"
        >
          <div className="px-4 py-3 bg-[#FAF6F0] dark:bg-stone-900/95 border-b border-[#EFE5D8] dark:border-stone-800 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100">
                {isVi ? 'Thông báo hàng chờ duyệt' : 'Staff Queue Notifications'}
              </p>
              <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                {totalBadge > 0
                  ? isVi
                    ? `Đang có ${totalBadge} tác vụ cần xử lý`
                    : `${totalBadge} pending action(s)`
                  : isVi
                    ? 'Tất cả hàng chờ đã xử lý xong'
                    : 'All moderation queues are clear'}
              </p>
            </div>
            {totalBadge > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#DFCBB2] dark:bg-[#F5A764] text-[#2A211B] dark:text-stone-950 text-[10px] font-bold tabular-nums">
                {totalBadge}
              </span>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#F2E9DD] dark:divide-stone-800">
            {queueEntries.length === 0 && recentAlerts.length === 0 ? (
              <div className="py-8 px-4 text-center space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                <p className="text-xs font-semibold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Chưa có yêu cầu nào đang chờ' : 'Nothing waiting right now'}
                </p>
                <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                  {isVi
                    ? 'Khi có sinh viên đăng ký Seller hoặc đăng sản phẩm mới, chuông sẽ báo ngay lập tức.'
                    : 'New seller applications and listings will appear here in real time.'}
                </p>
              </div>
            ) : (
              <>
                {queueEntries.map((entry) => {
                  const Icon = entry.icon;
                  return (
                    <Link
                      key={entry.key}
                      href={entry.href}
                      onClick={() => setIsOpen(false)}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-[#FCF9F4] dark:hover:bg-stone-800/70 transition"
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${entry.tone}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100">
                          {entry.title}
                        </p>
                        <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                          {entry.subtitle}
                        </p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#845938] dark:text-[#F5A764] shrink-0 mt-1" />
                    </Link>
                  );
                })}

                {recentAlerts.length > 0 && (
                  <div className="bg-[#FAF7F2]/60 dark:bg-stone-950/40 px-4 py-2.5 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#6D5D52] dark:text-stone-400">
                      {isVi ? 'Vừa gửi mới nhất' : 'Just Arrived'}
                    </p>
                    {recentAlerts.map((evt, idx) => (
                      <Link
                        key={`${evt.kind}-${evt.timestampUtc}-${idx}`}
                        href={evt.kind === 'seller_request' ? sellersHref : itemsHref}
                        onClick={() => setIsOpen(false)}
                        className="block rounded-xl bg-white dark:bg-stone-900 border border-[#E7DAC9] dark:border-stone-800 p-2.5 hover:border-[#C9AE8B] dark:hover:border-[#F5A764] transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#845938] dark:text-[#F5A764]">
                            {evt.title}
                          </span>
                          <span className="text-[10px] text-[#6D5D52] dark:text-stone-400 tabular-nums">
                            {new Date(evt.timestampUtc).toLocaleTimeString(isVi ? 'vi-VN' : 'en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#3B2E24] dark:text-stone-300 mt-0.5 leading-snug">
                          {evt.message}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
