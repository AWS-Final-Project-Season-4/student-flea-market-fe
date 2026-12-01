'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  ShieldCheck,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { useLanguageStore } from '@/lib/language-store';
import { useThemeStore } from '@/lib/theme-store';
import { adminApi } from '@/lib/admin-api';
import { subscribeAppSync } from '@/lib/app-sync';
import { moderatorApi, ModeratorDashboardDto } from '@/lib/moderator-api';
import { startChatHub, subscribeChatHub, StaffQueueAlertEvent } from '@/lib/chat-hub';
import { StaffNotificationBell } from '@/components/ui/moderation/StaffNotificationBell';
import { StaffChatWidget } from '@/components/ui/moderation/StaffChatWidget';
import { UKFlag, VietnamFlag } from '@/components/ui/layout/Navbar';

interface ModNavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: string;
}

export default function ModeratorLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, initAuth, logout, syncProfile } = useAuthStore();
  const { language, setLanguage } = useLanguageStore();
  const { initTheme } = useThemeStore();
  const isVi = language === 'vi';

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const languageDropdownRef = useRef<HTMLDivElement | null>(null);
  const [dashboard, setDashboard] = useState<ModeratorDashboardDto | null>(null);
  const [liveToast, setLiveToast] = useState<StaffQueueAlertEvent | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<StaffQueueAlertEvent[]>([]);

  const isAdmin = Boolean(user?.isAdmin || user?.roleName === 'Admin' || user?.role === 1);
  const isModerator = Boolean(
    user?.isModerator || user?.roleName === 'Moderator' || user?.role === 3
  );
  const isStaff = isAdmin || isModerator || Boolean(user?.isStaff);
  const isAuthorized = Boolean(isInitialized && isAuthenticated && isStaff);

  useEffect(() => {
    initAuth();
    initTheme();
  }, [initAuth, initTheme]);

  useEffect(() => {
    if (!isInitialized) return;
    if (!isAuthenticated || !isStaff) {
      router.replace('/login?redirect=/moderator');
    }
  }, [isAuthenticated, isStaff, isInitialized, router]);

async function fetchModeratorDashboardUpdater(): Promise<
  (prev: ModeratorDashboardDto | null) => ModeratorDashboardDto
> {
  const [modDashRes, sellersRes, itemsRes] = await Promise.allSettled([
    moderatorApi.getDashboard(),
    adminApi.listSellerRequests({ status: 1, page: 1, pageSize: 1 }),
    moderatorApi.listItems({ status: 5, page: 1, pageSize: 1 }),
  ]);

  return (prev) => {
    const base: ModeratorDashboardDto =
      modDashRes.status === 'fulfilled'
        ? modDashRes.value
        : prev ?? {
            pendingItemsCount: 0,
            approvedItemsCount: 0,
            rejectedItemsCount: 0,
            pendingSellersCount: 0,
            openSupportThreadsCount: 0,
            inProgressSupportThreadsCount: 0,
            myAssignedSupportCount: 0,
          };

    return {
      ...base,
      pendingSellersCount:
        sellersRes.status === 'fulfilled'
          ? sellersRes.value.totalCount
          : base.pendingSellersCount,
      pendingItemsCount:
        itemsRes.status === 'fulfilled'
          ? itemsRes.value.totalCount
          : base.pendingItemsCount,
    };
  };
}

  useEffect(() => {
    if (!isAuthorized) return;
    let active = true;
    const runRefresh = () => {
      void fetchModeratorDashboardUpdater().then((updater) => {
        if (active) setDashboard(updater);
      });
    };

    void syncProfile();
    runRefresh();

    const unsubSync = subscribeAppSync(['staff-queue', 'notifications'], runRefresh);
    window.addEventListener('focus', runRefresh);
    const interval = window.setInterval(runRefresh, 15000);

    return () => {
      active = false;
      unsubSync();
      window.removeEventListener('focus', runRefresh);
      window.clearInterval(interval);
    };
  }, [isAuthorized, pathname, syncProfile]);

  useEffect(() => {
    if (!isAuthorized) return;
    void startChatHub();
    const unsubscribe = subscribeChatHub({
      onStaffQueueUpdated: (evt) => {
        setDashboard((prev) =>
          prev
            ? {
                ...prev,
                pendingItemsCount: evt.pendingItemsCount,
                pendingSellersCount: evt.pendingSellersCount,
              }
            : {
                pendingItemsCount: evt.pendingItemsCount,
                approvedItemsCount: 0,
                rejectedItemsCount: 0,
                pendingSellersCount: evt.pendingSellersCount,
                openSupportThreadsCount: 0,
                inProgressSupportThreadsCount: 0,
                myAssignedSupportCount: 0,
              }
        );
        if ((evt.kind === 'seller_request' || evt.kind === 'item_pending') && evt.message) {
          setLiveToast(evt);
          setRecentAlerts((prev) => [evt, ...prev].slice(0, 5));
        }
      },
    });
    return unsubscribe;
  }, [isAuthorized]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        languageDropdownRef.current &&
        !languageDropdownRef.current.contains(e.target as Node)
      ) {
        setIsLanguageOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-[100dvh] bg-[#FAF7F2] dark:bg-stone-950 flex flex-col items-center justify-center text-[#2A211B] dark:text-stone-100 p-4">
        <div className="w-12 h-12 border-4 border-[#C5A27D] dark:border-[#F5A764] border-t-transparent rounded-full animate-spin mb-4" />
        <h1 className="text-lg font-semibold">
          {isVi ? 'Đang xác thực quyền Kiểm duyệt viên...' : 'Verifying Moderator Access...'}
        </h1>
      </div>
    );
  }

  const openSupportTotal =
    (dashboard?.openSupportThreadsCount ?? 0) + (dashboard?.inProgressSupportThreadsCount ?? 0);

  const navItems: ModNavItem[] = [
    {
      name: isVi ? 'Tổng quan kiểm duyệt' : 'Moderator Overview',
      href: '/moderator',
      icon: LayoutDashboard,
    },
    {
      name: isVi ? 'Duyệt sản phẩm' : 'Listing Moderation',
      href: '/moderator/items',
      icon: ClipboardCheck,
      badge:
        dashboard && dashboard.pendingItemsCount > 0
          ? isVi
            ? `${dashboard.pendingItemsCount} chờ duyệt`
            : `${dashboard.pendingItemsCount} pending`
          : undefined,
      badgeColor: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300',
    },
    {
      name: isVi ? 'Duyệt Seller' : 'Seller Approvals',
      href: '/moderator/sellers',
      icon: UserCheck,
      badge:
        dashboard && dashboard.pendingSellersCount > 0
          ? isVi
            ? `${dashboard.pendingSellersCount} chờ`
            : `${dashboard.pendingSellersCount}`
          : undefined,
      badgeColor: 'bg-[#EDE3D5] dark:bg-stone-800 text-[#5E452F] dark:text-stone-300',
    },
    {
      name: isVi ? 'Tư vấn khách hàng' : 'Customer Support',
      href: '/moderator/support',
      icon: Headphones,
      badge: openSupportTotal > 0 ? String(openSupportTotal) : undefined,
      badgeColor: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
    },
  ];

  const activeNav = navItems.find(
    (n) => pathname === n.href || (n.href !== '/moderator' && pathname.startsWith(n.href))
  );
  const staffName = user?.fullName || user?.username || 'Moderator';
  const staffInitial = staffName.trim().charAt(0).toUpperCase() || 'M';
  const staffRoleLabel = isAdmin ? 'Admin' : 'Moderator';

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <div className="space-y-1">
      {navItems.map((item) => {
        const isActive =
          pathname === item.href || (item.href !== '/moderator' && pathname.startsWith(item.href));
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-medium transition ${
              isActive
                ? 'bg-[#DFCBB2] dark:bg-stone-800 text-[#2A211B] dark:text-stone-100 font-semibold border border-[#CCB395] dark:border-stone-700 shadow-2xs'
                : 'text-[#4E3F33] dark:text-stone-300 hover:text-[#2A211B] dark:hover:text-stone-100 hover:bg-[#E7DDD0] dark:hover:bg-stone-800/70'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.name}</span>
            </span>
            {item.badge ? (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 tabular-nums ${
                  isActive
                    ? 'bg-white/90 dark:bg-stone-700 text-[#2A211B] dark:text-stone-100'
                    : item.badgeColor
                }`}
              >
                {item.badge}
              </span>
            ) : (
              isActive && <ChevronRight className="w-4 h-4 opacity-70 shrink-0" />
            )}
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-[#FAF7F2] dark:bg-stone-950 flex font-sans text-[#2A211B] dark:text-stone-100">
      <aside className="hidden lg:flex w-72 flex-col bg-[#F2EAE0] dark:bg-stone-900 border-r border-[#E4D6C4] dark:border-stone-800 shrink-0 select-none">
        <div className="h-20 flex items-center px-6 border-b border-[#E4D6C4] dark:border-stone-800 gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#E89650] via-[#F5A764] to-[#FBD6B0] flex items-center justify-center shadow-md text-white font-bold">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-[#2A211B] dark:text-stone-100 block leading-none">
              SFM Moderator
            </span>
            <span className="text-[11px] text-[#845938] dark:text-[#F5A764] font-semibold uppercase tracking-wider mt-1 block">
              {isVi ? 'Kiểm duyệt & Tư vấn' : 'Moderation Desk'}
            </span>
          </div>
        </div>

        <div className="px-4 pt-4 pb-2 space-y-2">
          <Link
            href="/"
            className="flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/80 dark:bg-stone-800 hover:bg-white dark:hover:bg-stone-700 text-[#3B2E24] dark:text-stone-100 text-xs border border-[#E0D0BC] dark:border-stone-700 shadow-2xs transition group"
          >
            <span className="flex items-center gap-2 font-semibold">
              <Store className="w-4 h-4 text-[#8C6645] dark:text-[#F5A764]" />
              {isVi ? 'Về trang bán hàng' : 'View Marketplace'}
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-[#6D5D52] dark:text-stone-400 group-hover:text-[#2A211B] dark:group-hover:text-stone-100" />
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              className="flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#DFCBB2] dark:bg-[#F5A764] hover:bg-[#D5BD9F] dark:hover:bg-[#E89650] text-[#2A211B] dark:text-stone-950 text-xs font-bold border border-[#CBB192] dark:border-[#F5A764] shadow-2xs transition"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                {isVi ? 'Sang Admin Portal (Full)' : 'Switch to Admin Portal'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        <nav
          aria-label={isVi ? 'Điều hướng Kiểm duyệt' : 'Moderator Navigation'}
          className="px-4 py-3 flex-1 overflow-y-auto"
        >
          <div className="px-3 pb-2 text-[11px] font-semibold text-[#6D5D52] dark:text-stone-400 uppercase tracking-wider">
            {isVi ? 'Nhiệm vụ Moderator' : 'Moderator Tasks'}
          </div>
          {renderSidebarLinks()}
        </nav>

        <div className="p-4 border-t border-[#E4D6C4] dark:border-stone-800 bg-[#EAE0D3]/80 dark:bg-stone-900/90">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#DFCBB2] dark:bg-[#F5A764] text-[#2A211B] dark:text-stone-950 font-bold text-xs flex items-center justify-center shrink-0">
                {staffInitial}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#2A211B] dark:text-stone-100 truncate">
                  {staffName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate">
                    {isVi ? `Trực tuyến • ${staffRoleLabel}` : `Online • ${staffRoleLabel}`}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label={isVi ? 'Đăng xuất' : 'Logout'}
              title={isVi ? 'Đăng xuất' : 'Logout'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4E3F33] dark:text-stone-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-xs"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#F2EAE0] dark:bg-stone-900 border-r border-[#E4D6C4] dark:border-stone-800 h-full flex flex-col z-10">
            <div className="h-16 flex items-center justify-between px-5 border-b border-[#E4D6C4] dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#E89650] via-[#F5A764] to-[#FBD6B0] flex items-center justify-center text-white">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span className="font-bold text-sm text-[#2A211B] dark:text-stone-100">
                  SFM Moderator
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                aria-label={isVi ? 'Đóng menu' : 'Close menu'}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4E3F33] dark:text-stone-300 hover:bg-[#E7DDD0] dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 pt-4 pb-2 space-y-2">
              <Link
                href="/"
                onClick={() => setIsMobileSidebarOpen(false)}
                className="flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/80 dark:bg-stone-800 text-xs font-semibold border border-[#E0D0BC] dark:border-stone-700"
              >
                <span className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-[#8C6645] dark:text-[#F5A764]" />
                  {isVi ? 'Về trang bán hàng' : 'View Marketplace'}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#6D5D52]" />
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#DFCBB2] dark:bg-[#F5A764] text-[#2A211B] dark:text-stone-950 text-xs font-bold"
                >
                  <span className="flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    {isVi ? 'Sang Admin Portal' : 'Admin Portal'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              )}
            </div>

            <div className="px-4 py-3 flex-1 overflow-y-auto">
              {renderSidebarLinks(() => setIsMobileSidebarOpen(false))}
            </div>

            <div className="p-4 border-t border-[#E4D6C4] dark:border-stone-800 bg-[#EAE0D3]/80 dark:bg-stone-900">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{isVi ? 'Đăng xuất' : 'Logout'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sm:h-20 surface-translucent bg-white/85 dark:bg-stone-950/90 backdrop-blur-md border-b border-[#E7DAC9] dark:border-stone-800 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label={isVi ? 'Mở menu điều hướng' : 'Open navigation menu'}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[#E7DAC9] dark:border-stone-700 text-[#4E3F33] dark:text-stone-200 hover:bg-[#FAF6F0] dark:hover:bg-stone-800 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[#6D5D52] dark:text-stone-400">
                <span>{isVi ? 'Khu vực Kiểm duyệt' : 'Moderator Console'}</span>
                <ChevronRight className="w-3 h-3 opacity-60" />
                <span className="text-[#845938] dark:text-[#F5A764] font-semibold truncate">
                  {activeNav?.name || (isVi ? 'Tổng quan kiểm duyệt' : 'Moderator Overview')}
                </span>
              </div>
              <h1 className="text-base sm:text-xl font-bold text-[#2A211B] dark:text-stone-100 tracking-tight truncate">
                {activeNav?.name || (isVi ? 'Tổng quan kiểm duyệt' : 'Moderator Overview')}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <StaffNotificationBell
              role="moderator"
              pendingItemsCount={dashboard?.pendingItemsCount ?? 0}
              pendingSellersCount={dashboard?.pendingSellersCount ?? 0}
              openSupportCount={openSupportTotal}
              isVi={isVi}
              recentAlerts={recentAlerts}
            />

            <div ref={languageDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setIsLanguageOpen((o) => !o)}
                aria-expanded={isLanguageOpen}
                className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 min-h-[38px] rounded-full border border-[#DFCEBA] dark:border-stone-700 bg-[#FAF6F0] dark:bg-stone-900 hover:bg-[#F3ECE2] dark:hover:bg-stone-800 text-xs font-semibold text-[#3B2E24] dark:text-stone-200 transition cursor-pointer"
              >
                {language === 'vi' ? <VietnamFlag /> : <UKFlag />}
                <span>{language === 'vi' ? 'VIE' : 'ENG'}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {isLanguageOpen && (
                <div className="absolute right-0 mt-2 w-40 bg-white dark:bg-stone-900 rounded-2xl shadow-xl border border-[#E7DAC9] dark:border-stone-700 py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('vi');
                      setIsLanguageOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center gap-2 cursor-pointer transition ${
                      language === 'vi'
                        ? 'bg-[#FAF6F0] dark:bg-stone-800 font-semibold text-[#845938] dark:text-[#F5A764]'
                        : 'hover:bg-[#FAF6F0] dark:hover:bg-stone-800 text-[#3B2E24] dark:text-stone-200'
                    }`}
                  >
                    <VietnamFlag /> Tiếng Việt
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('en');
                      setIsLanguageOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center gap-2 cursor-pointer transition ${
                      language === 'en'
                        ? 'bg-[#FAF6F0] dark:bg-stone-800 font-semibold text-[#845938] dark:text-[#F5A764]'
                        : 'hover:bg-[#FAF6F0] dark:hover:bg-stone-800 text-[#3B2E24] dark:text-stone-200'
                    }`}
                  >
                    <UKFlag /> English
                  </button>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-[#E7DAC9] dark:border-stone-800">
              <div className="w-9 h-9 rounded-full bg-[#EFE4D5] dark:bg-stone-800 border border-[#DFCEBA] dark:border-stone-700 text-[#6B482C] dark:text-[#F5A764] font-bold text-xs flex items-center justify-center shrink-0">
                {staffInitial}
              </div>
              <div className="text-left leading-tight max-w-[170px]">
                <p className="text-xs font-semibold text-[#2A211B] dark:text-stone-100 truncate">
                  {staffName}
                </p>
                <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate">
                  {user?.email || staffRoleLabel}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>

      {liveToast && (
        <div
          role="status"
          className="fixed bottom-24 right-5 z-50 w-full max-w-sm bg-white dark:bg-stone-900 rounded-2xl border border-[#DFCEBA] dark:border-stone-700 shadow-2xl p-4 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4"
        >
          <div className="w-9 h-9 rounded-xl bg-[#EFE4D5] dark:bg-amber-950/70 text-[#845938] dark:text-[#F5A764] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 text-xs">
            <p className="font-bold text-[#2A211B] dark:text-stone-100">{liveToast.title}</p>
            <p className="text-[#5E4E42] dark:text-stone-300 mt-0.5 leading-relaxed">
              {liveToast.message}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <Link
                href={liveToast.kind === 'seller_request' ? '/moderator/sellers' : '/moderator/items'}
                onClick={() => setLiveToast(null)}
                className="font-bold text-[#B8652B] dark:text-[#F5A764] hover:underline"
              >
                {isVi ? 'Xem & Duyệt ngay →' : 'Review now →'}
              </Link>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                className="text-[#6D5D52] dark:text-stone-400 hover:underline cursor-pointer"
              >
                {isVi ? 'Đóng' : 'Dismiss'}
              </button>
            </div>
          </div>
        </div>
      )}

      <StaffChatWidget role="moderator" supportCount={openSupportTotal} />
    </div>
  );
}
