'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Navbar } from '@/components/ui/layout/Navbar';
import {
  mapSellerToProfileData,
  ProfileShowcase,
  type UnifiedProfileData,
} from '@/components/ui/profile/ProfileShowcase';
import { subscribeAppSync } from '@/lib/app-sync';
import { useAuthStore } from '@/lib/auth-store';
import { itemsApi } from '@/lib/items-api';
import { useLanguageStore } from '@/lib/language-store';
import { sellerApi, type SellerProfileDto } from '@/lib/seller-api';
import type { ItemSummaryDto } from '@/types/item';

export default function PublicSellerProfilePage() {
  const params = useParams<{ id: string }>();
  const sellerId = params?.id;
  const language = useLanguageStore((s) => s.language);
  const isVi = language === 'vi';
  const viewer = useAuthStore((s) => s.user);
  const isOwner = Boolean(viewer && sellerId && viewer.id === sellerId);

  const [seller, setSeller] = useState<SellerProfileDto | null>(null);
  const [profileOverride, setProfileOverride] = useState<Partial<UnifiedProfileData>>({});
  const [items, setItems] = useState<ItemSummaryDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSeller = useCallback(async () => {
    if (!sellerId) return;
    try {
      const [profileRes, itemsRes] = await Promise.allSettled([
        sellerApi.getPublicProfile(sellerId),
        isOwner
          ? itemsApi.getMyItems({ page: 1, pageSize: 50 })
          : itemsApi.getSellerItems(sellerId, { page: 1, pageSize: 50 }),
      ]);

      if (profileRes.status === 'fulfilled') {
        setSeller(profileRes.value);
        setProfileOverride({});
        setError(null);
      } else {
        setError(
          profileRes.reason instanceof Error
            ? profileRes.reason.message
            : isVi
              ? 'Không tìm thấy hồ sơ người bán.'
              : 'Seller profile not found.'
        );
      }

      if (itemsRes.status === 'fulfilled') {
        setItems(itemsRes.value.items ?? []);
      }
    } finally {
      setIsLoading(false);
      setIsLoadingItems(false);
    }
  }, [sellerId, isOwner, isVi]);

  useEffect(() => {
    if (!sellerId) return;
    let active = true;

    const loadInitial = async () => {
      try {
        const [profileRes, itemsRes] = await Promise.allSettled([
          sellerApi.getPublicProfile(sellerId),
          isOwner
            ? itemsApi.getMyItems({ page: 1, pageSize: 50 })
            : itemsApi.getSellerItems(sellerId, { page: 1, pageSize: 50 }),
        ]);

        if (!active) return;
        if (profileRes.status === 'fulfilled') {
          setSeller(profileRes.value);
          setProfileOverride({});
          setError(null);
        } else {
          setError(
            profileRes.reason instanceof Error
              ? profileRes.reason.message
              : isVi
                ? 'Không tìm thấy hồ sơ người bán.'
                : 'Seller profile not found.'
          );
        }

        if (itemsRes.status === 'fulfilled') {
          setItems(itemsRes.value.items ?? []);
        }
      } finally {
        if (active) {
          setIsLoading(false);
          setIsLoadingItems(false);
        }
      }
    };

    void loadInitial();
    const unsubscribe = subscribeAppSync(['profile', 'seller', 'items'], () => {
      void refreshSeller();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [sellerId, isOwner, isVi, refreshSeller]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-10 h-10 rounded-full border-4 border-[#EADBCE] border-t-[#E89650] animate-spin" />
        </div>
      </div>
    );
  }

  if (error || !seller) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-16 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-bold">
            {isVi ? 'Không tìm thấy hồ sơ người bán' : 'Seller Profile Not Found'}
          </h1>
          <p className="text-sm text-[#6D5D52] dark:text-stone-400">
            {error ||
              (isVi
                ? 'Hồ sơ này không tồn tại hoặc đã bị vô hiệu hóa.'
                : 'This profile does not exist or is unavailable.')}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C46A28] text-white text-xs sm:text-sm font-bold hover:bg-[#B05B1E] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isVi ? 'Về trang chủ' : 'Back to marketplace'}</span>
          </Link>
        </main>
      </div>
    );
  }

  const unifiedProfile: UnifiedProfileData = {
    ...mapSellerToProfileData(seller),
    ...profileOverride,
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col transition-colors duration-200">
      <Navbar />
      <ProfileShowcase
        profile={unifiedProfile}
        isOwner={isOwner}
        language={language}
        rawUser={isOwner ? viewer : null}
        items={items}
        isLoadingItems={isLoadingItems}
        initialReviews={seller.recentReviews ?? []}
        onRefreshProfile={refreshSeller}
        onProfilePatch={(patch) =>
          setProfileOverride((prev) => ({ ...prev, ...patch }))
        }
        onItemDeleted={(itemId) =>
          setItems((prev) => prev.filter((item) => item.id !== itemId))
        }
      />
    </div>
  );
}
