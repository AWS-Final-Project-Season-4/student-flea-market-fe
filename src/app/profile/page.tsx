'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/ui/layout/Navbar';
import {
  mapUserToProfileData,
  ProfileShowcase,
} from '@/components/ui/profile/ProfileShowcase';
import { subscribeAppSync } from '@/lib/app-sync';
import { useAuthStore } from '@/lib/auth-store';
import { itemsApi } from '@/lib/items-api';
import { useLanguageStore } from '@/lib/language-store';
import { profileApi } from '@/lib/profile-api';
import { sellerApi, type SellerProfileDto } from '@/lib/seller-api';
import type { ItemSummaryDto } from '@/types/item';

function ProfileContent() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const setUser = useAuthStore((s) => s.setUser);

  const [publicSnapshot, setPublicSnapshot] = useState<SellerProfileDto | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [myItems, setMyItems] = useState<ItemSummaryDto[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isInitialized, isAuthenticated, router]);

  const refreshProfileAndItems = useCallback(async () => {
    if (!isInitialized || !isAuthenticated) return;

    try {
      const latestUser = await profileApi.getProfile();
      setUser(latestUser);

      // Load public seller snapshot in parallel so recentReviews & fallback trust stay synced
      const [publicRes, itemsRes] = await Promise.allSettled([
        sellerApi.getPublicProfile(latestUser.id),
        itemsApi.getMyItems({ page: 1, pageSize: 50 }),
      ]);

      if (publicRes.status === 'fulfilled') {
        setPublicSnapshot(publicRes.value);
      }

      if (itemsRes.status === 'fulfilled') {
        setMyItems(itemsRes.value.items || []);
        setItemsError(null);
      } else {
        setItemsError(
          language === 'vi'
            ? 'Không thể tải danh sách sản phẩm của bạn.'
            : 'Unable to load your listings.'
        );
      }
    } catch {
      // Fall back to cached auth store user gracefully
    } finally {
      setIsLoadingProfile(false);
      setIsLoadingItems(false);
    }
  }, [isInitialized, isAuthenticated, setUser, language]);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) return;
    let active = true;

    const loadInitial = async () => {
      try {
        const latestUser = await profileApi.getProfile();
        if (!active) return;
        setUser(latestUser);

        const [publicRes, itemsRes] = await Promise.allSettled([
          sellerApi.getPublicProfile(latestUser.id),
          itemsApi.getMyItems({ page: 1, pageSize: 50 }),
        ]);

        if (!active) return;
        if (publicRes.status === 'fulfilled') {
          setPublicSnapshot(publicRes.value);
        }
        if (itemsRes.status === 'fulfilled') {
          setMyItems(itemsRes.value.items || []);
          setItemsError(null);
        } else {
          setItemsError(
            language === 'vi'
              ? 'Không thể tải danh sách sản phẩm của bạn.'
              : 'Unable to load your listings.'
          );
        }
      } catch {
        // Fall back to cached auth store user gracefully
      } finally {
        if (active) {
          setIsLoadingProfile(false);
          setIsLoadingItems(false);
        }
      }
    };

    void loadInitial();
    const unsubscribe = subscribeAppSync(['profile', 'seller', 'items'], () => {
      void refreshProfileAndItems();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isInitialized, isAuthenticated, setUser, language, refreshProfileAndItems]);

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

  if (isLoadingProfile && !user) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-10 h-10 rounded-full border-4 border-[#EADBCE] border-t-[#E89650] animate-spin" />
        </div>
      </div>
    );
  }

  if (!user) return null;

  const profileData = mapUserToProfileData(user, publicSnapshot);

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col transition-colors duration-200">
      <Navbar />
      <ProfileShowcase
        profile={profileData}
        isOwner={true}
        language={language}
        rawUser={user}
        items={myItems}
        isLoadingItems={isLoadingItems}
        itemsError={itemsError}
        initialReviews={publicSnapshot?.recentReviews ?? []}
        onRefreshProfile={refreshProfileAndItems}
        onUserUpdated={(updated) => setUser(updated)}
        onItemDeleted={(itemId) =>
          setMyItems((prev) => prev.filter((item) => item.id !== itemId))
        }
      />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-[#EADBCE] border-t-[#E89650] animate-spin" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
