'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  FileText,
  GraduationCap,
  IdCard,
  ImagePlus,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmDeleteItemModal } from '@/components/ui/items/ConfirmDeleteItemModal';
import { SellerRequestCard } from '@/components/ui/seller/SellerRequestCard';
import { useAuthStore } from '@/lib/auth-store';
import { itemsApi } from '@/lib/items-api';
import {
  ALLOWED_IMAGE_TYPES,
  removeAvatar,
  removeCover,
} from '@/lib/media-api';
import { profileApi } from '@/lib/profile-api';
import { reviewsApi, type ReviewDto } from '@/lib/reviews-api';
import {
  type FollowUserDto,
  type SellerProfileDto,
  sellerApi,
} from '@/lib/seller-api';
import { isStaffUser, type TrustMetricsDto, type UserDto } from '@/types/auth';
import { formatItemCodeDisplay, type ItemSummaryDto } from '@/types/item';
import { EditProfileModal } from './EditProfileModal';
import { ProfileImageCropModal } from './ProfileImageCropModal';
import {
  formatFullDate,
  formatMemberSince,
  normalizeTrustRank,
  translateProfileServerMessage,
  TRUST_MILESTONES,
  uploadCroppedProfileImage,
  validateProfileSourceFile,
} from './profile-helpers';

export type ProfileTabKey = 'products' | 'about' | 'reviews' | 'followers' | 'following';

export interface UnifiedProfileData {
  id: string;
  fullName: string;
  username?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  bio?: string | null;
  schoolName?: string | null;
  studentCode?: string | null;
  commonArea?: string | null;
  dormitory?: string | null;
  role?: number;
  roleName?: string;
  isAdmin?: boolean;
  isModerator?: boolean;
  isEmailVerified: boolean;
  sellerStatus: number;
  sellerStatusName?: string;
  canSell: boolean;
  memberSince?: string | null;
  sellerApprovedAt?: string | null;
  followersCount: number;
  followingCount: number;
  isFollowedByViewer?: boolean;
  activeItemCount?: number;
  trust?: TrustMetricsDto | null;
}

export function mapUserToProfileData(
  user: UserDto,
  publicProfile?: SellerProfileDto | null
): UnifiedProfileData {
  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username ?? publicProfile?.username,
    email: user.email,
    phoneNumber: user.phoneNumber,
    avatarUrl: user.avatarUrl ?? publicProfile?.avatarUrl,
    coverUrl: user.coverUrl ?? publicProfile?.coverUrl,
    bio: user.bio ?? publicProfile?.bio,
    schoolName: user.schoolName ?? publicProfile?.schoolName,
    studentCode: user.studentCode ?? publicProfile?.studentCode,
    commonArea: user.commonArea ?? publicProfile?.commonArea,
    dormitory: user.dormitory ?? publicProfile?.dormitory,
    role: user.role,
    roleName: user.roleName,
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    isEmailVerified: user.isEmailVerified,
    sellerStatus: user.sellerStatus ?? publicProfile?.sellerStatus ?? 0,
    sellerStatusName: user.sellerStatusName,
    canSell: Boolean(
      user.canSell ||
        user.isAdmin ||
        user.isModerator ||
        user.role === 1 ||
        user.role === 3 ||
        user.sellerStatus === 2 ||
        publicProfile?.canSell
    ),
    memberSince: user.createdAt ?? publicProfile?.memberSince,
    sellerApprovedAt: publicProfile?.sellerApprovedAt ?? null,
    followersCount: user.followersCount ?? publicProfile?.followersCount ?? 0,
    followingCount: user.followingCount ?? publicProfile?.followingCount ?? 0,
    isFollowedByViewer: false,
    activeItemCount: publicProfile?.activeItemCount,
    trust: user.trust ?? publicProfile?.trust ?? null,
  };
}

export function mapSellerToProfileData(seller: SellerProfileDto): UnifiedProfileData {
  return {
    id: seller.id,
    fullName: seller.fullName,
    username: seller.username,
    avatarUrl: seller.avatarUrl,
    coverUrl: seller.coverUrl,
    bio: seller.bio,
    schoolName: seller.schoolName,
    studentCode: seller.studentCode,
    commonArea: seller.commonArea,
    dormitory: seller.dormitory,
    isEmailVerified: seller.isEmailVerified ?? true,
    sellerStatus: seller.sellerStatus ?? (seller.canSell ? 2 : 0),
    canSell: Boolean(seller.canSell ?? (seller.sellerStatus === 2 || Boolean(seller.sellerApprovedAt))),
    memberSince: seller.memberSince,
    sellerApprovedAt: seller.sellerApprovedAt,
    followersCount: seller.followersCount ?? 0,
    followingCount: seller.followingCount ?? 0,
    isFollowedByViewer: Boolean(seller.isFollowedByViewer),
    activeItemCount: seller.activeItemCount,
    trust: seller.trust,
  };
}

interface ProfileShowcaseProps {
  profile: UnifiedProfileData;
  isOwner: boolean;
  language: 'vi' | 'en';
  rawUser?: UserDto | null;
  items: ItemSummaryDto[];
  isLoadingItems?: boolean;
  itemsError?: string | null;
  initialReviews?: ReviewDto[];
  onRefreshProfile?: () => Promise<void> | void;
  onProfilePatch?: (patch: Partial<UnifiedProfileData>) => void;
  onUserUpdated?: (user: UserDto) => void;
  onItemDeleted?: (itemId: string) => void;
}

const FALLBACK_ITEM_IMAGE =
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&auto=format&fit=crop&q=80';

export function ProfileShowcase({
  profile,
  isOwner,
  language,
  rawUser,
  items,
  isLoadingItems = false,
  itemsError = null,
  initialReviews = [],
  onRefreshProfile,
  onProfilePatch,
  onUserUpdated,
  onItemDeleted,
}: ProfileShowcaseProps) {
  const isVi = language === 'vi';
  const router = useRouter();
  const viewer = useAuthStore((s) => s.user);
  const isStaffViewer = isStaffUser(viewer);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setAuthUser = useAuthStore((s) => s.setUser);

  const [activeTab, setActiveTab] = useState<ProfileTabKey>('products');
  const [itemSearch, setItemSearch] = useState('');
  const [ownerStatusFilter, setOwnerStatusFilter] = useState<'all' | 'available' | 'pending'>('all');

  // Edit profile modal
  const [isEditOpen, setIsEditOpen] = useState(false);

  // Media upload menus & state (owner)
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const avatarMenuRef = useRef<HTMLDivElement>(null);
  const coverMenuRef = useRef<HTMLDivElement>(null);
  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState(false);
  const [isCoverMenuOpen, setIsCoverMenuOpen] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [cropDraft, setCropDraft] = useState<{ file: File; kind: 'avatar' | 'cover' } | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [failedCoverUrl, setFailedCoverUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isAvatarMenuOpen && !isCoverMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (isAvatarMenuOpen && avatarMenuRef.current && !avatarMenuRef.current.contains(target)) {
        setIsAvatarMenuOpen(false);
      }
      if (isCoverMenuOpen && coverMenuRef.current && !coverMenuRef.current.contains(target)) {
        setIsCoverMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isAvatarMenuOpen, isCoverMenuOpen]);

  // Follow state (public viewer) — derived from props + optimistic override without effect syncing
  const [followOverride, setFollowOverride] = useState<{
    targetId: string;
    isFollowing: boolean;
    followersCount: number;
  } | null>(null);
  const [isTogglingFollow, setIsTogglingFollow] = useState(false);

  const isFollowing =
    followOverride?.targetId === profile.id
      ? followOverride.isFollowing
      : Boolean(profile.isFollowedByViewer);
  const followersCount =
    followOverride?.targetId === profile.id
      ? followOverride.followersCount
      : profile.followersCount;

  // Delete listing state (owner)
  const [itemToDelete, setItemToDelete] = useState<ItemSummaryDto | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [deleteItemError, setDeleteItemError] = useState<string | null>(null);
  const [itemNotice, setItemNotice] = useState<string | null>(null);

  // Reviews state
  const [fetchedReviews, setFetchedReviews] = useState<ReviewDto[]>([]);
  const [fetchedReviewsTotal, setFetchedReviewsTotal] = useState<number>(0);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [reviewsLoadedForId, setReviewsLoadedForId] = useState<string | null>(null);

  const reviews = reviewsLoadedForId === profile.id ? fetchedReviews : initialReviews;
  const reviewsTotal =
    reviewsLoadedForId === profile.id
      ? fetchedReviewsTotal
      : Math.max(initialReviews.length, profile.trust?.totalReviewCount ?? 0);

  // Followers / Following lists
  const [followersList, setFollowersList] = useState<FollowUserDto[]>([]);
  const [followingList, setFollowingList] = useState<FollowUserDto[]>([]);
  const [isLoadingFollowers, setIsLoadingFollowers] = useState(false);
  const [isLoadingFollowing, setIsLoadingFollowing] = useState(false);
  const [followActionId, setFollowActionId] = useState<string | null>(null);

  // Change password inline state (Inside About tab when owner)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const trustRank = useMemo(
    () => normalizeTrustRank(profile.trust, language),
    [profile.trust, language]
  );

  const loadReviews = useCallback(async () => {
    setIsLoadingReviews(true);
    try {
      const res = await reviewsApi.listForUser(profile.id, 1, 20);
      setFetchedReviews(res.items ?? []);
      setFetchedReviewsTotal(res.totalCount ?? res.items?.length ?? 0);
      setReviewsLoadedForId(profile.id);
    } catch {
      // Keep fallback initialReviews gracefully
    } finally {
      setIsLoadingReviews(false);
    }
  }, [profile.id]);

  const loadFollowers = useCallback(async () => {
    setIsLoadingFollowers(true);
    try {
      const res = await sellerApi.listFollowers(profile.id, 1, 30);
      setFollowersList(res.items ?? []);
    } catch {
      setFollowersList([]);
    } finally {
      setIsLoadingFollowers(false);
    }
  }, [profile.id]);

  const loadFollowing = useCallback(async () => {
    setIsLoadingFollowing(true);
    try {
      const res = await sellerApi.listFollowing(profile.id, 1, 30);
      setFollowingList(res.items ?? []);
    } catch {
      setFollowingList([]);
    } finally {
      setIsLoadingFollowing(false);
    }
  }, [profile.id]);

  const handleSelectTab = useCallback(
    (tab: ProfileTabKey) => {
      setActiveTab(tab);
      if (tab === 'reviews' && reviewsLoadedForId !== profile.id) {
        void loadReviews();
      } else if (tab === 'followers') {
        void loadFollowers();
      } else if (tab === 'following') {
        void loadFollowing();
      }
    },
    [profile.id, reviewsLoadedForId, loadReviews, loadFollowers, loadFollowing]
  );

  const handleToggleMainFollow = async () => {
    if (!isAuthenticated || !viewer) {
      router.push('/login');
      return;
    }
    if (isOwner || isTogglingFollow) return;
    setIsTogglingFollow(true);
    try {
      const res = isFollowing
        ? await sellerApi.unfollowUser(profile.id)
        : await sellerApi.followUser(profile.id);
      setFollowOverride({
        targetId: profile.id,
        isFollowing: res.isFollowing,
        followersCount: res.followersCount,
      });
      onProfilePatch?.({
        isFollowedByViewer: res.isFollowing,
        followersCount: res.followersCount,
      });
    } catch {
      // ignore noisy failure
    } finally {
      setIsTogglingFollow(false);
    }
  };

  const handleToggleListUserFollow = async (target: FollowUserDto) => {
    if (!isAuthenticated || !viewer) {
      router.push('/login');
      return;
    }
    if (viewer.id === target.id || followActionId) return;
    setFollowActionId(target.id);
    try {
      const res = target.isFollowedByViewer
        ? await sellerApi.unfollowUser(target.id)
        : await sellerApi.followUser(target.id);

      setFollowersList((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, isFollowedByViewer: res.isFollowing } : u))
      );
      setFollowingList((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, isFollowedByViewer: res.isFollowing } : u))
      );
      if (isOwner && onRefreshProfile) {
        void onRefreshProfile();
      }
    } finally {
      setFollowActionId(null);
    }
  };

  const handleSelectImageForCrop = (file: File, kind: 'avatar' | 'cover') => {
    setMediaError(null);
    setMediaNotice(null);
    setIsAvatarMenuOpen(false);
    setIsCoverMenuOpen(false);

    const validationErr = validateProfileSourceFile(file, language);
    if (validationErr) {
      setMediaError(validationErr);
      return;
    }

    setCropDraft({ file, kind });
  };

  const handleUploadImage = async (
    file: File,
    kind: 'avatar' | 'cover'
  ) => {
    setMediaError(null);
    setMediaNotice(null);

    if (kind === 'avatar') setIsUploadingAvatar(true);
    else setIsUploadingCover(true);

    try {
      const updated = await uploadCroppedProfileImage(file, kind, language);
      setAuthUser(updated);
      onUserUpdated?.(updated);
      setFailedAvatarUrl(null);
      setFailedCoverUrl(null);
      setCropDraft(null);
      setMediaNotice(
        kind === 'avatar'
          ? isVi
            ? 'Đã cập nhật ảnh đại diện mới.'
            : 'Avatar updated.'
          : isVi
            ? 'Đã cập nhật ảnh bìa mới.'
            : 'Cover photo updated.'
      );
      void onRefreshProfile?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setMediaError(
        msg ||
          (isVi ? 'Không thể tải ảnh lên. Vui lòng thử lại.' : 'Unable to upload image.')
      );
      throw err instanceof Error
        ? err
        : new Error(isVi ? 'Không thể tải ảnh lên. Vui lòng thử lại.' : 'Unable to upload image.');
    } finally {
      if (kind === 'avatar') {
        setIsUploadingAvatar(false);
        setIsAvatarMenuOpen(false);
      } else {
        setIsUploadingCover(false);
        setIsCoverMenuOpen(false);
      }
    }
  };

  const handleRemoveImage = async (kind: 'avatar' | 'cover') => {
    setMediaError(null);
    setMediaNotice(null);
    if (kind === 'avatar') setIsUploadingAvatar(true);
    else setIsUploadingCover(true);

    try {
      const updated = kind === 'avatar' ? await removeAvatar() : await removeCover();
      setAuthUser(updated);
      onUserUpdated?.(updated);
      setMediaNotice(
        kind === 'avatar'
          ? isVi
            ? 'Đã gỡ ảnh đại diện.'
            : 'Avatar removed.'
          : isVi
            ? 'Đã gỡ ảnh bìa.'
            : 'Cover photo removed.'
      );
      void onRefreshProfile?.();
    } catch (err: unknown) {
      setMediaError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể gỡ ảnh.'
            : 'Unable to remove image.'
      );
    } finally {
      if (kind === 'avatar') {
        setIsUploadingAvatar(false);
        setIsAvatarMenuOpen(false);
      } else {
        setIsUploadingCover(false);
        setIsCoverMenuOpen(false);
      }
    }
  };

  const handleConfirmDeleteItem = async () => {
    if (!itemToDelete) return;
    setIsDeletingItem(true);
    setDeleteItemError(null);
    try {
      await itemsApi.deleteItem(itemToDelete.id);
      const removedTitle = itemToDelete.title;
      setItemToDelete(null);
      onItemDeleted?.(itemToDelete.id);
      setItemNotice(
        isVi
          ? `Đã gỡ tin đăng "${removedTitle}".`
          : `Removed listing "${removedTitle}".`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setDeleteItemError(
        msg || (isVi ? 'Không thể gỡ tin đăng. Vui lòng thử lại.' : 'Failed to remove listing.')
      );
    } finally {
      setIsDeletingItem(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    if (!currentPassword || !newPassword || newPassword !== confirmPassword) {
      setPasswordMessage({
        type: 'err',
        text: isVi
          ? 'Vui lòng nhập đầy đủ mật khẩu hiện tại và xác nhận mật khẩu khớp nhau.'
          : 'Please check your current password and make sure passwords match.',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await profileApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage({
        type: 'ok',
        text: res.message,
      });
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : '';
      setPasswordMessage({
        type: 'err',
        text: translateProfileServerMessage(raw, language),
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const visibleItems = useMemo(
    () => items.filter((item) => item.status !== 2 && item.status !== 4),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return visibleItems.filter((item) => {
      if (isOwner) {
        if (ownerStatusFilter === 'available' && item.status !== 1 && item.status !== 3) return false;
        if (ownerStatusFilter === 'pending' && item.status !== 5 && item.status !== 6) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.itemCode || '').toLowerCase().includes(q) ||
        (item.categoryName || '').toLowerCase().includes(q)
      );
    });
  }, [visibleItems, itemSearch, isOwner, ownerStatusFilter]);

  const productCount = isOwner
    ? visibleItems.length
    : Math.max(visibleItems.length, profile.activeItemCount ?? 0);
  const displayHandle = profile.username
    ? `@${profile.username}`
    : profile.email
      ? `@${profile.email.split('@')[0]}`
      : `@${profile.id.slice(0, 8)}`;

  const hasCover = Boolean(profile.coverUrl && failedCoverUrl !== profile.coverUrl);
  const hasAvatar = Boolean(profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl);
  const avatarInitial = (profile.fullName || 'S').charAt(0).toUpperCase();
  const memberSinceLabel = formatMemberSince(profile.memberSince, language);
  const sellerApprovedLabel = formatFullDate(profile.sellerApprovedAt, language);

  const tabs: Array<{ key: ProfileTabKey; label: string; count?: number }> = [
    { key: 'products', label: isVi ? 'Sản phẩm' : 'Products', count: productCount },
    { key: 'about', label: isVi ? 'Giới thiệu' : 'About' },
    {
      key: 'reviews',
      label: isVi ? 'Đánh giá' : 'Reviews',
      count: Math.max(reviewsTotal, trustRank.ratingCount, reviews.length),
    },
    { key: 'followers', label: isVi ? 'Người theo dõi' : 'Followers', count: followersCount },
    {
      key: 'following',
      label: isVi ? 'Đang theo dõi' : 'Following',
      count: profile.followingCount,
    },
  ];

  const getSellerBadgeMeta = () => {
    if (profile.canSell) {
      return {
        label: 'Seller',
        isGreenSeller: true,
        className:
          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    }
    if (profile.sellerStatus === 1) {
      return {
        label: isVi ? 'Chờ duyệt Seller' : 'Seller Pending',
        isGreenSeller: false,
        className:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    }
    if (profile.sellerStatus === 3) {
      return {
        label: isVi ? 'Chưa đạt duyệt Seller' : 'Seller Rejected',
        isGreenSeller: false,
        className:
          'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    }
    return {
      label: isVi ? 'Người mua' : 'Buyer',
      isGreenSeller: false,
      className:
        'bg-[#FAF7F2] dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300 border-[#EADBCE] dark:border-stone-700',
    };
  };

  const sellerBadge = getSellerBadgeMeta();

  return (
    <main
      id="main-content"
      className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6"
    >
      {/* Back link */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D5D52] dark:text-stone-400 hover:text-[#C46A28] dark:hover:text-[#F5A764] transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isVi ? 'Quay lại trang chủ' : 'Back to marketplace'}</span>
        </Link>
      </div>

      {mediaNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{mediaNotice}</span>
        </div>
      )}

      {mediaError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{mediaError}</span>
        </div>
      )}

      {/* ============================================================ HERO CARD */}
      <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 shadow-[0_8px_30px_rgba(195,170,140,0.14)] dark:shadow-none overflow-visible">
        {/* Cover Banner (inner wrapper clips background/image so popovers & buttons never clip) */}
        <div className="relative h-48 sm:h-60 md:h-64 rounded-t-3xl">
          <div className="absolute inset-0 rounded-t-3xl overflow-hidden bg-gradient-to-br from-[#F9E3C8] via-[#F2BE8A] to-[#C87434] dark:from-stone-800 dark:via-[#5E381B] dark:to-[#8C4D1E]">
            {hasCover ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profile.coverUrl!}
                alt={isVi ? 'Ảnh bìa trang cá nhân' : 'Profile cover photo'}
                onError={() => setFailedCoverUrl(profile.coverUrl ?? null)}
                className="block w-full h-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0">
                <div
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage: 'radial-gradient(#2A211B 1px, transparent 1px)',
                    backgroundSize: '20px 20px',
                  }}
                />
                <div className="absolute -right-12 -top-12 w-72 h-72 rounded-full bg-white/20 blur-2xl" />
              </div>
            )}

            {/* Soft bottom legibility scrim */}
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/25 to-transparent pointer-events-none" />
          </div>

          {/* Cover Upload Control (Owner only) */}
          {isOwner && (
            <div ref={coverMenuRef} className="absolute right-4 bottom-4 z-20">
              <input
                ref={coverInputRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(',')}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectImageForCrop(f, 'cover');
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isUploadingCover}
                onClick={() => {
                  if (!hasCover) {
                    coverInputRef.current?.click();
                  } else {
                    setIsCoverMenuOpen((v) => !v);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 dark:bg-stone-900/90 hover:bg-white dark:hover:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-xs font-bold text-[#2A211B] dark:text-stone-100 shadow-md transition cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                <span>
                  {isUploadingCover
                    ? isVi
                      ? 'Đang tải ảnh bìa...'
                      : 'Uploading cover...'
                    : isVi
                      ? 'Chỉnh sửa ảnh bìa'
                      : 'Edit Cover'}
                </span>
              </button>

              {hasCover && isCoverMenuOpen && (
                <div className="absolute right-0 bottom-full mb-2 w-48 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 shadow-xl py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#2A211B] dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                    <span>{isVi ? 'Tải ảnh bìa mới' : 'Upload new cover'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemoveImage('cover')}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Gỡ ảnh bìa' : 'Remove cover'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Identity Row (Overlapping Avatar + Name + Badges + Actions) */}
        <div className="px-5 sm:px-8 pb-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5">
              {/* Overlapping Avatar */}
              <div ref={avatarMenuRef} className="relative -mt-14 sm:-mt-16 shrink-0 self-start">
                <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full ring-4 ring-white dark:ring-stone-900 bg-gradient-to-br from-[#E89650] to-[#C46A28] text-white text-4xl font-bold shadow-lg overflow-hidden">
                  {hasAvatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={profile.avatarUrl!}
                      alt={profile.fullName}
                      onError={() => setFailedAvatarUrl(profile.avatarUrl ?? null)}
                      className="block w-full h-full object-cover object-center"
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center">
                      {avatarInitial}
                    </span>
                  )}
                </div>

                {isOwner && (
                  <>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept={ALLOWED_IMAGE_TYPES.join(',')}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleSelectImageForCrop(f, 'avatar');
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      disabled={isUploadingAvatar}
                      onClick={() => {
                        if (!hasAvatar) {
                          avatarInputRef.current?.click();
                        } else {
                          setIsAvatarMenuOpen((v) => !v);
                        }
                      }}
                      aria-label={isVi ? 'Cập nhật ảnh đại diện' : 'Update avatar'}
                      className="absolute right-1 bottom-1 w-9 h-9 rounded-full bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 shadow-md flex items-center justify-center text-[#2A211B] dark:text-stone-100 hover:bg-[#FAF7F2] dark:hover:bg-stone-700 transition cursor-pointer disabled:opacity-60"
                    >
                      <Camera className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />
                    </button>

                    {hasAvatar && isAvatarMenuOpen && (
                      <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-48 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 shadow-xl py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#2A211B] dark:text-stone-200 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                          <span>{isVi ? 'Tải ảnh đại diện mới' : 'Upload new avatar'}</span>
                        </button>
                        {hasAvatar && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveImage('avatar')}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isVi ? 'Gỡ ảnh đại diện' : 'Remove avatar'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Name + Blue Verified Checkmark + @handle + Rank + Badges */}
              <div className="pt-1 sm:pb-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2A211B] dark:text-stone-100 leading-tight">
                    {profile.fullName}
                  </h1>
                  {trustRank.hasVerifiedBadge && (
                    <span
                      title={
                        isVi
                          ? 'Tích xanh Uy tín: Đạt mốc Seller Uy tín & không có vi phạm'
                          : 'Verified Reputation Badge'
                      }
                      className="inline-flex items-center"
                    >
                      <BadgeCheck className="w-6 h-6 text-sky-500 fill-sky-500/15" />
                    </span>
                  )}
                </div>

                {/* @username • Rank Title */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400">
                  <span className="font-medium">{displayHandle}</span>
                  <span>•</span>
                  <span
                    className={`font-bold ${
                      trustRank.hasWarning
                        ? 'text-rose-600 dark:text-rose-400'
                        : trustRank.hasVerifiedBadge
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-[#C46A28] dark:text-[#F5A764]'
                    }`}
                  >
                    {trustRank.rankName}
                  </span>
                </div>

                {/* Retained Verification Badges: Email Verified + Seller Green Check + Role */}
                <div className="flex flex-wrap items-center gap-2">
                  {profile.isEmailVerified && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#2A211B] dark:text-stone-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{isVi ? 'Đã xác thực Email' : 'Email Verified'}</span>
                    </span>
                  )}

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${sellerBadge.className}`}
                  >
                    {sellerBadge.isGreenSeller ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 fill-emerald-500/20" />
                    ) : (
                      <Store className="w-3.5 h-3.5" />
                    )}
                    <span>{sellerBadge.label}</span>
                  </span>

                  {(profile.isAdmin || profile.isModerator) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FBD6B0]/50 dark:bg-amber-950/60 border border-[#E89650]/40 dark:border-amber-800 text-[#9F511A] dark:text-[#F5A764]">
                      <ShieldCheck className="w-3 h-3" />
                      <span>{profile.isAdmin ? 'Admin' : 'Moderator'}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 md:pb-1">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(true)}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-800 hover:bg-[#EFE8DD] dark:hover:bg-stone-700 text-xs sm:text-sm font-bold text-[#2A211B] dark:text-stone-100 inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                    <span>{isVi ? 'Chỉnh sửa hồ sơ' : 'Edit Profile'}</span>
                  </button>

                  {!profile.canSell && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('about')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs transition cursor-pointer"
                    >
                      <Store className="w-4 h-4" />
                      <span>{isVi ? 'Kích hoạt Seller' : 'Become Seller'}</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={isTogglingFollow}
                  onClick={() => void handleToggleMainFollow()}
                  className={`min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60 ${
                    isFollowing
                      ? 'border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-800 text-[#2A211B] dark:text-stone-100 hover:bg-[#EFE8DD] dark:hover:bg-stone-700'
                      : 'bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 shadow-xs'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <UserCheck className="w-4 h-4 text-emerald-600 dark:text-stone-950" />
                      <span>{isVi ? 'Đang theo dõi' : 'Following'}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>{isVi ? 'Theo dõi' : 'Follow'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Counters Row + Điểm Tín Nhiệm Progress Bar */}
          <div className="mt-4 pt-4 border-t border-[#EFE8DD] dark:border-stone-800 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400">
              <button
                type="button"
                onClick={() => handleSelectTab('products')}
                className="hover:text-[#C46A28] dark:hover:text-[#F5A764] transition cursor-pointer"
              >
                <strong className="font-bold text-[#2A211B] dark:text-stone-100 tabular-nums">
                  {productCount}
                </strong>{' '}
                {isVi ? 'sản phẩm' : 'products'}
              </button>
              <span>•</span>
              <span title={isVi ? 'Điểm tích lũy từ đơn bán sạch và đánh giá của người mua' : 'Trust points'}>
                <strong className="font-bold text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                  {trustRank.trustPoints}
                </strong>{' '}
                {isVi ? 'điểm tín nhiệm' : 'trust points'}
              </span>
              <span>•</span>
              <button
                type="button"
                onClick={() => handleSelectTab('followers')}
                className="hover:text-[#C46A28] dark:hover:text-[#F5A764] transition cursor-pointer"
              >
                <strong className="font-bold text-[#2A211B] dark:text-stone-100 tabular-nums">
                  {followersCount}
                </strong>{' '}
                {isVi ? 'người theo dõi' : 'followers'}
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => handleSelectTab('following')}
                className="hover:text-[#C46A28] dark:hover:text-[#F5A764] transition cursor-pointer"
              >
                <strong className="font-bold text-[#2A211B] dark:text-stone-100 tabular-nums">
                  {profile.followingCount}
                </strong>{' '}
                {isVi ? 'đang theo dõi' : 'following'}
              </button>
            </div>

            {/* Reputation Progress Bar */}
            <div className="lg:col-span-5">
              <div className="flex items-center justify-between text-xs mb-1.5">
                {trustRank.hasWarning ? (
                  <span className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {isVi
                      ? 'Đang có vi phạm xác nhận — tạm thu hồi tích xanh'
                      : 'Confirmed violation active — badge suspended'}
                  </span>
                ) : trustRank.nextRankName ? (
                  <span className="text-[#6D5D52] dark:text-stone-400">
                    {isVi ? 'Còn ' : ''}
                    <strong className="font-bold text-[#2A211B] dark:text-stone-100 tabular-nums">
                      {trustRank.pointsToNextRank}
                    </strong>{' '}
                    {isVi
                      ? `điểm để lên ${trustRank.nextRankName}`
                      : `pts to reach ${trustRank.nextRankName}`}
                  </span>
                ) : (
                  <span className="font-semibold text-[#C46A28] dark:text-[#F5A764] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    {isVi
                      ? 'Đã đạt cấp Đối tác Vàng cao nhất'
                      : 'Top tier reached: Gold Partner'}
                  </span>
                )}

                {!trustRank.hasVerifiedBadge && !trustRank.hasWarning && (
                  <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400 flex items-center gap-1">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Mốc 100đ' : '100 pts'}</span>
                  </span>
                )}
              </div>

              <div className="h-2 w-full rounded-full bg-[#EFE8DD] dark:bg-stone-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    trustRank.hasWarning
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-[#C46A28] via-[#E89650] to-[#F5A764]'
                  }`}
                  style={{ width: `${trustRank.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Tabs Navigation */}
          <nav
            aria-label={isVi ? 'Điều hướng hồ sơ' : 'Profile sections'}
            className="mt-5 -mb-5 border-t border-[#EFE8DD] dark:border-stone-800 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectTab(tab.key)}
                  className={`relative px-3.5 sm:px-4 py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#C46A28] dark:text-[#F5A764]'
                      : 'text-[#6D5D52] dark:text-stone-400 hover:text-[#2A211B] dark:hover:text-stone-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
                        isActive
                          ? 'bg-[#FBD6B0]/60 dark:bg-stone-800 text-[#9F511A] dark:text-[#F5A764]'
                          : 'bg-[#FAF7F2] dark:bg-stone-800 text-[#75675C] dark:text-stone-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#C46A28] dark:bg-[#F5A764]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* ============================================================ TAB CONTENT */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT SIDEBAR: Intro + Reputation Card */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Giới thiệu Card */}
            <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Giới thiệu' : 'Intro'}
                </h2>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(true)}
                    className="text-xs font-semibold text-[#C46A28] dark:text-[#F5A764] hover:underline cursor-pointer"
                  >
                    {isVi ? 'Chỉnh sửa' : 'Edit'}
                  </button>
                )}
              </div>

              <p className="text-sm text-[#2A211B] dark:text-stone-300 leading-relaxed whitespace-pre-wrap">
                {profile.bio?.trim()
                  ? profile.bio
                  : isOwner
                    ? isVi
                      ? 'Bạn chưa thêm giới thiệu. Hãy mô tả ngắn để người mua tin tưởng hơn!'
                      : 'Add a short bio so campus buyers know more about you.'
                    : isVi
                      ? `${profile.fullName} chưa viết giới thiệu.`
                      : `${profile.fullName} hasn't written a bio yet.`}
              </p>

              {/* Quick Highlights */}
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FBF8F3] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#9F511A] dark:text-[#F5A764]">
                  <Award className="w-3.5 h-3.5" />
                  <span>{trustRank.rankName}</span>
                </span>
                {trustRank.hasVerifiedBadge && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Tích xanh Uy tín' : 'Verified'}</span>
                  </span>
                )}
                {profile.canSell && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Seller</span>
                  </span>
                )}
              </div>

              <div className="pt-3 border-t border-[#EFE8DD] dark:border-stone-800 space-y-2.5 text-xs sm:text-sm text-[#6D5D52] dark:text-stone-300">
                {profile.schoolName && (
                  <div className="flex items-start gap-2.5">
                    <GraduationCap className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764] shrink-0 mt-0.5" />
                    <span>{profile.schoolName}</span>
                  </div>
                )}
                {profile.commonArea && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764] shrink-0 mt-0.5" />
                    <span>{profile.commonArea}</span>
                  </div>
                )}
                {profile.dormitory && (
                  <div className="flex items-start gap-2.5">
                    <Building2 className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764] shrink-0 mt-0.5" />
                    <span>{profile.dormitory}</span>
                  </div>
                )}
                {memberSinceLabel && (
                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764] shrink-0 mt-0.5" />
                    <span>
                      {isVi ? `Tham gia ${memberSinceLabel}` : `Joined ${memberSinceLabel}`}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Điểm Tín Nhiệm Breakdown Card */}
            <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Tín nhiệm & Đánh giá' : 'Trust & Reputation'}
                </h2>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                  {trustRank.trustPoints} {isVi ? 'điểm' : 'pts'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-[#FBF8F3] dark:bg-stone-800/70 border border-[#EFE8DD] dark:border-stone-800 p-2.5">
                  <p className="text-base font-extrabold text-[#2A211B] dark:text-stone-100 tabular-nums">
                    {trustRank.completedSalesCount}
                  </p>
                  <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                    {isVi ? 'Đơn bán' : 'Sales'}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FBF8F3] dark:bg-stone-800/70 border border-[#EFE8DD] dark:border-stone-800 p-2.5">
                  <p className="text-base font-extrabold text-[#C46A28] dark:text-[#F5A764] tabular-nums flex items-center justify-center gap-0.5">
                    <span>
                      {trustRank.ratingAverage !== null
                        ? trustRank.ratingAverage.toFixed(1)
                        : '—'}
                    </span>
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  </p>
                  <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                    {isVi ? `${trustRank.ratingCount} đánh giá` : `${trustRank.ratingCount} rated`}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FBF8F3] dark:bg-stone-800/70 border border-[#EFE8DD] dark:border-stone-800 p-2.5">
                  <p
                    className={`text-base font-extrabold tabular-nums ${
                      trustRank.confirmedReportCount > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {trustRank.confirmedReportCount}
                  </p>
                  <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                    {isVi ? 'Vi phạm' : 'Reports'}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#6D5D52] dark:text-stone-400 leading-relaxed">
                {isVi
                  ? 'Điểm tăng từ các đơn bán thành công không nhận báo cáo vi phạm và đánh giá sao thực từ người mua. Đạt từ 100 điểm với đánh giá tốt sẽ được cấp Tích xanh Uy tín.'
                  : 'Earned from clean completed sales and verified buyer star ratings. Reach 100 pts with good ratings to unlock the Verified Badge.'}
              </p>
            </section>

            {/* Seller Request Card in sidebar when Owner is not approved yet */}
            {isOwner && !profile.canSell && <SellerRequestCard variant="card" />}
          </aside>

          {/* RIGHT FEED: Products Showcase */}
          <section
            id="my-listings"
            className="lg:col-span-8 rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EFE8DD] dark:border-stone-800">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#C46A28] dark:text-[#F5A764]" />
                  <span>
                    {isOwner
                      ? isVi
                        ? 'Sản phẩm của tôi'
                        : 'My Products'
                      : isVi
                        ? 'Sản phẩm đang bán'
                        : 'Seller Listings'}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#9F511A] dark:text-[#F5A764] tabular-nums">
                    {filteredItems.length}
                  </span>
                </h2>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#75675C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder={isVi ? 'Tìm theo tên hoặc mã...' : 'Search item or code...'}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/70 dark:bg-stone-800 text-xs sm:text-sm text-[#2A211B] dark:text-stone-100 placeholder:text-[#75675C] focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
                />
              </div>
            </div>

            {isOwner && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { key: 'all', label: isVi ? 'Tất cả' : 'All' },
                      { key: 'available', label: isVi ? 'Đang bán' : 'Available' },
                      { key: 'pending', label: isVi ? 'Chờ duyệt / Từ chối' : 'Pending / Rejected' },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setOwnerStatusFilter(pill.key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        ownerStatusFilter === pill.key
                          ? 'bg-[#C46A28] text-white border-[#C46A28] dark:bg-[#F5A764] dark:text-stone-950 dark:border-[#F5A764]'
                          : 'bg-[#FAF7F2] dark:bg-stone-800 border-[#EADBCE] dark:border-stone-700 text-[#6D5D52] dark:text-stone-300 hover:bg-[#EFE8DD] dark:hover:bg-stone-700'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
                <Link
                  href="/transactions"
                  className="text-xs font-semibold text-[#C46A28] dark:text-[#F5A764] hover:underline"
                >
                  {isVi ? 'Xem đồ đã bán tại Lịch sử giao dịch →' : 'View sold items in Transactions →'}
                </Link>
              </div>
            )}

            {itemNotice && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{itemNotice}</span>
              </div>
            )}

            {itemsError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{itemsError}</span>
              </div>
            )}

            {isLoadingItems ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-56 rounded-2xl bg-[#FAF7F2] dark:bg-stone-800 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-2xl bg-[#FAF7F2]/60 dark:bg-stone-800/40 border border-dashed border-[#EADBCE] dark:border-stone-700">
                <Package className="w-10 h-10 mx-auto text-[#C46A28]/50 dark:text-[#F5A764]/50 mb-2.5" />
                <p className="text-sm font-bold text-[#2A211B] dark:text-stone-200">
                  {isVi ? 'Chưa có sản phẩm nào phù hợp.' : 'No matching products found.'}
                </p>
                <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                  {isOwner
                    ? isVi
                      ? 'Các món đồ bạn đăng bán hoặc tặng miễn phí sẽ xuất hiện tại đây.'
                      : 'Items you list on the marketplace will appear here.'
                    : isVi
                      ? 'Người bán này hiện chưa có món đồ đang hiển thị.'
                      : 'This seller has no active products right now.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredItems.map((it) => {
                  const statusMeta = getItemStatusMeta(it.status, isVi);
                  return (
                    <article
                      key={it.id}
                      className="group rounded-2xl border border-[#EADBCE] dark:border-stone-800 bg-[#FAF7F2]/40 dark:bg-stone-800/40 overflow-hidden flex flex-col hover:border-[#E89650] dark:hover:border-[#F5A764]/60 transition"
                    >
                      <Link
                        href={`/items/${it.id}`}
                        className="relative aspect-[16/10] bg-stone-200 dark:bg-stone-800 overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={it.primaryImageUrl || FALLBACK_ITEM_IMAGE}
                          alt={it.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <span
                          className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-xs backdrop-blur-xs ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </Link>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <Link
                            href={`/items/${it.id}`}
                            className="font-bold text-sm text-[#2A211B] dark:text-stone-100 hover:text-[#C46A28] dark:hover:text-[#F5A764] line-clamp-1"
                          >
                            {it.title}
                          </Link>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-extrabold text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                              {it.price === 0
                                ? isVi
                                  ? 'Miễn phí (0 ₫)'
                                  : 'Free (0 VND)'
                                : `${it.price.toLocaleString('vi-VN')} ₫`}
                            </span>
                            <span className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                              {it.categoryName}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#75675C] dark:text-stone-400">
                            {it.itemCode ? (
                              <span className="font-mono">{formatItemCodeDisplay(it.itemCode)}</span>
                            ) : (
                              <span />
                            )}
                            <span className="tabular-nums">
                              {isVi ? 'SL:' : 'Qty:'} {it.availableQuantity ?? it.quantity ?? 1}
                            </span>
                          </div>
                          {isOwner && it.status === 6 && it.rejectionReason && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg px-2 py-1">
                              <strong>{isVi ? 'Từ chối:' : 'Rejected:'}</strong> {it.rejectionReason}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-[#EFE8DD] dark:border-stone-800">
                          <Link
                            href={`/items/${it.id}`}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 text-xs font-semibold text-[#2A211B] dark:text-stone-200 flex items-center justify-center transition"
                          >
                            {isVi ? 'Xem chi tiết' : 'View'}
                          </Link>

                          {(isOwner || isStaffViewer) && it.status !== 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteItemError(null);
                                setItemNotice(null);
                                setItemToDelete(it);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1 cursor-pointer transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isVi ? 'Gỡ' : 'Delete'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ============================================================ TAB: ABOUT */}
      {activeTab === 'about' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Student Identity & Bio */}
            <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE8DD] dark:border-stone-800">
                <h2 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#C46A28] dark:text-[#F5A764]" />
                  <span>{isVi ? 'Thông tin giới thiệu' : 'Profile & Campus Info'}</span>
                </h2>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C46A28] dark:text-[#F5A764] hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Cập nhật' : 'Edit'}</span>
                  </button>
                )}
              </div>

              <p className="text-sm text-[#2A211B] dark:text-stone-200 leading-relaxed whitespace-pre-wrap">
                {profile.bio?.trim() ||
                  (isVi ? 'Chưa có mô tả giới thiệu.' : 'No bio provided.')}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs sm:text-sm">
                <InfoTile
                  icon={<GraduationCap className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                  label={isVi ? 'Trường học' : 'University'}
                  value={profile.schoolName || '—'}
                />
                <InfoTile
                  icon={<MapPin className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                  label={isVi ? 'Khu vực giao dịch' : 'Meetup Area'}
                  value={profile.commonArea || '—'}
                />
                <InfoTile
                  icon={<Building2 className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                  label={isVi ? 'Ký túc xá / Nơi ở' : 'Dormitory'}
                  value={profile.dormitory || '—'}
                />
                <InfoTile
                  icon={<Calendar className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                  label={isVi ? 'Thành viên từ' : 'Member Since'}
                  value={memberSinceLabel || '—'}
                />
                {sellerApprovedLabel && (
                  <InfoTile
                    icon={<CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                    label={isVi ? 'Duyệt quyền Seller' : 'Seller Approved'}
                    value={sellerApprovedLabel}
                  />
                )}
                {isOwner && profile.email && (
                  <InfoTile
                    icon={<Mail className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                    label="Email"
                    value={profile.email}
                  />
                )}
                {isOwner && profile.phoneNumber && (
                  <InfoTile
                    icon={<Phone className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                    label={isVi ? 'Số điện thoại (Zalo)' : 'Phone (Zalo)'}
                    value={profile.phoneNumber}
                  />
                )}
                {isOwner && profile.studentCode && (
                  <InfoTile
                    icon={<IdCard className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />}
                    label={isVi ? 'Mã sinh viên' : 'Student ID'}
                    value={profile.studentCode}
                  />
                )}
              </div>
            </section>

            {/* Seller Request Card for Owner */}
            {isOwner && <SellerRequestCard variant="card" />}

            {/* Change Password Card for Owner */}
            {isOwner && (
              <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
                <div className="pb-3 border-b border-[#EFE8DD] dark:border-stone-800">
                  <h2 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-[#C46A28] dark:text-[#F5A764]" />
                    <span>{isVi ? 'Đổi mật khẩu tài khoản' : 'Change Password'}</span>
                  </h2>
                  <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                    {isVi
                      ? 'Sau khi đổi mật khẩu, hệ thống sẽ đăng xuất các phiên đăng nhập cũ để bảo vệ tài khoản.'
                      : 'All older login sessions will be revoked after password update.'}
                  </p>
                </div>

                {passwordMessage && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      passwordMessage.type === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {passwordMessage.text}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={isVi ? 'Mật khẩu hiện tại' : 'Current password'}
                    className="px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={isVi ? 'Mật khẩu mới' : 'New password'}
                    className="px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={isVi ? 'Nhập lại mật khẩu mới' : 'Confirm new password'}
                    className="px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={isChangingPassword}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF7F2] dark:bg-stone-800 hover:bg-[#EFE8DD] dark:hover:bg-stone-700 border border-[#EADBCE] dark:border-stone-700 text-xs font-bold text-[#C46A28] dark:text-[#F5A764] transition cursor-pointer disabled:opacity-60"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{isChangingPassword ? (isVi ? 'Đang cập nhật...' : 'Updating...') : isVi ? 'Cập nhật mật khẩu' : 'Update Password'}</span>
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>

          {/* RIGHT: Trust Rank Progression Roadmap */}
          <aside className="lg:col-span-5 rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
            <div className="pb-3 border-b border-[#EFE8DD] dark:border-stone-800">
              <h2 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
                <Award className="w-5 h-5 text-[#C46A28] dark:text-[#F5A764]" />
                <span>{isVi ? 'Lộ trình Bậc Tín Nhiệm' : 'Reputation Rank Roadmap'}</span>
              </h2>
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                {isVi
                  ? 'Bán hàng uy tín, giao đúng mô tả và nhận đánh giá tốt để thăng hạng & mở khóa Tích xanh.'
                  : 'Complete clean sales and earn positive buyer ratings to unlock higher tiers and Verified Badge.'}
              </p>
            </div>

            <div className="space-y-3">
              {TRUST_MILESTONES.map((tier) => {
                const unlocked = !trustRank.hasWarning && trustRank.trustPoints >= tier.minPoints;
                return (
                  <div
                    key={tier.minPoints}
                    className={`rounded-2xl border p-4 transition ${
                      unlocked
                        ? 'bg-[#FBF8F3] dark:bg-stone-800/70 border-[#E89650]/60 dark:border-[#F5A764]/40'
                        : 'bg-white dark:bg-stone-900 border-[#EFE8DD] dark:border-stone-800 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#2A211B] dark:text-stone-100">
                          {isVi ? tier.viTitle : tier.enTitle}
                        </span>
                        {tier.verified && (
                          <BadgeCheck className="w-4 h-4 text-sky-500" />
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                          unlocked
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-stone-100 dark:bg-stone-800 text-[#6D5D52] dark:text-stone-400'
                        }`}
                      >
                        {tier.minPoints}+ {isVi ? 'điểm' : 'pts'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                      {isVi ? tier.viDesc : tier.enDesc}
                    </p>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* ============================================================ TAB: REVIEWS */}
      {activeTab === 'reviews' && (
        <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFE8DD] dark:border-stone-800">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100">
                {isVi ? 'Đánh giá từ người mua' : 'Buyer Reviews'}
              </h2>
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1">
                {isVi
                  ? 'Tổng hợp nhận xét sau các phiên giao dịch hoàn thành.'
                  : 'Verified buyer feedback from completed orders.'}
              </p>
            </div>

            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#FBF8F3] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700">
              <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              <span className="text-xl font-extrabold text-[#2A211B] dark:text-stone-100 tabular-nums">
                {trustRank.ratingAverage !== null ? trustRank.ratingAverage.toFixed(1) : '0.0'}
              </span>
              <span className="text-xs text-[#6D5D52] dark:text-stone-400">
                ({reviewsTotal} {isVi ? 'đánh giá' : 'reviews'})
              </span>
            </div>
          </div>

          {isLoadingReviews ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-24 rounded-2xl bg-[#FAF7F2] dark:bg-stone-800 animate-pulse" />
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="py-12 text-center rounded-2xl bg-[#FAF7F2]/60 dark:bg-stone-800/40 border border-dashed border-[#EADBCE] dark:border-stone-700">
              <Star className="w-9 h-9 mx-auto text-[#C46A28]/40 dark:text-[#F5A764]/40 mb-2" />
              <p className="text-sm font-bold text-[#2A211B] dark:text-stone-200">
                {isVi ? 'Chưa có đánh giá nào.' : 'No reviews yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-[#EFE8DD] dark:border-stone-800 bg-[#FBF8F3]/60 dark:bg-stone-800/40 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-[#E89650]/20 dark:bg-stone-700 flex items-center justify-center text-xs font-bold text-[#C46A28] dark:text-[#F5A764] overflow-hidden shrink-0">
                        {rev.reviewerAvatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={rev.reviewerAvatarUrl}
                            alt={rev.reviewerName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          rev.reviewerName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-[#2A211B] dark:text-stone-100">
                          {rev.reviewerName}
                        </p>
                        {rev.itemTitle && (
                          <p className="text-[11px] text-[#75675C] dark:text-stone-400">
                            {isVi ? 'Sản phẩm:' : 'Item:'} {rev.itemTitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-stone-300 dark:text-stone-700'
                          }`}
                        />
                      ))}
                      <span className="ml-1.5 text-[11px] text-[#75675C] dark:text-stone-400">
                        {formatFullDate(rev.createdAt, language)}
                      </span>
                    </div>
                  </div>

                  {rev.comment && (
                    <p className="text-xs sm:text-sm text-[#2A211B] dark:text-stone-200 leading-relaxed">
                      {rev.comment}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ============================================================ TAB: FOLLOWERS / FOLLOWING */}
      {(activeTab === 'followers' || activeTab === 'following') && (
        <FollowDirectoryPanel
          title={
            activeTab === 'followers'
              ? isVi
                ? 'Người theo dõi'
                : 'Followers'
              : isVi
                ? 'Đang theo dõi'
                : 'Following'
          }
          users={activeTab === 'followers' ? followersList : followingList}
          isLoading={activeTab === 'followers' ? isLoadingFollowers : isLoadingFollowing}
          viewerId={viewer?.id ?? null}
          followActionId={followActionId}
          language={language}
          onToggleFollow={(u) => void handleToggleListUserFollow(u)}
        />
      )}

      {/* Edit Profile Modal (conditional mount keeps state synced cleanly) */}
      {isOwner && isEditOpen && rawUser && (
        <EditProfileModal
          user={rawUser}
          language={language}
          onClose={() => setIsEditOpen(false)}
          onMediaUpdated={(updated) => {
            onUserUpdated?.(updated);
            setFailedAvatarUrl(null);
            setFailedCoverUrl(null);
            void onRefreshProfile?.();
          }}
          onUpdated={(updated) => {
            onUserUpdated?.(updated);
            setMediaNotice(isVi ? 'Đã lưu thay đổi hồ sơ.' : 'Profile updated.');
            void onRefreshProfile?.();
          }}
        />
      )}

      {isOwner && cropDraft && (
        <ProfileImageCropModal
          key={`${cropDraft.kind}-${cropDraft.file.name}-${cropDraft.file.lastModified}`}
          file={cropDraft.file}
          mode={cropDraft.kind}
          language={language}
          isUploading={cropDraft.kind === 'avatar' ? isUploadingAvatar : isUploadingCover}
          onCancel={() => {
            if (!isUploadingAvatar && !isUploadingCover) {
              setCropDraft(null);
            }
          }}
          onConfirm={(croppedFile) => handleUploadImage(croppedFile, cropDraft.kind)}
        />
      )}

      <ConfirmDeleteItemModal
        item={itemToDelete}
        isDeleting={isDeletingItem}
        error={deleteItemError}
        isStaffModeration={!isOwner && isStaffViewer}
        onCancel={() => {
          if (!isDeletingItem) {
            setItemToDelete(null);
            setDeleteItemError(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteItem()}
      />
    </main>
  );
}

function InfoTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-[#FBF8F3] dark:bg-stone-800/60 border border-[#EFE8DD] dark:border-stone-800 p-3 flex items-start gap-2.5">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[#75675C] dark:text-stone-400">{label}</p>
        <p className="font-semibold text-[#2A211B] dark:text-stone-100 truncate">{value}</p>
      </div>
    </div>
  );
}

function FollowDirectoryPanel({
  title,
  users,
  isLoading,
  viewerId,
  followActionId,
  language,
  onToggleFollow,
}: {
  title: string;
  users: FollowUserDto[];
  isLoading: boolean;
  viewerId: string | null;
  followActionId: string | null;
  language: 'vi' | 'en';
  onToggleFollow: (user: FollowUserDto) => void;
}) {
  const isVi = language === 'vi';

  return (
    <section className="rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-5">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE8DD] dark:border-stone-800">
        <h2 className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
          <Users className="w-5 h-5 text-[#C46A28] dark:text-[#F5A764]" />
          <span>{title}</span>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#9F511A] dark:text-[#F5A764] tabular-nums">
            {users.length}
          </span>
        </h2>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-[#FAF7F2] dark:bg-stone-800 animate-pulse" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="py-12 text-center rounded-2xl bg-[#FAF7F2]/60 dark:bg-stone-800/40 border border-dashed border-[#EADBCE] dark:border-stone-700">
          <Users className="w-9 h-9 mx-auto text-[#C46A28]/40 dark:text-[#F5A764]/40 mb-2" />
          <p className="text-sm font-bold text-[#2A211B] dark:text-stone-200">
            {isVi ? 'Chưa có ai trong danh sách này.' : 'No users in this list yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {users.map((u) => {
            const isSelf = viewerId === u.id;
            return (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[#EFE8DD] dark:border-stone-800 bg-[#FBF8F3]/70 dark:bg-stone-800/50"
              >
                <Link
                  href={`/sellers/${u.id}`}
                  className="flex items-center gap-3 min-w-0 group"
                >
                  <div className="w-11 h-11 rounded-full bg-[#E89650]/20 dark:bg-stone-700 flex items-center justify-center font-bold text-sm text-[#C46A28] dark:text-[#F5A764] overflow-hidden shrink-0">
                    {u.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={u.avatarUrl} alt={u.fullName} className="w-full h-full object-cover" />
                    ) : (
                      u.fullName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs sm:text-sm font-bold text-[#2A211B] dark:text-stone-100 group-hover:text-[#C46A28] dark:group-hover:text-[#F5A764] truncate">
                        {u.fullName}
                      </p>
                      {u.hasVerifiedBadge && <BadgeCheck className="w-4 h-4 text-sky-500 shrink-0" />}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                      <span>{u.rankName}</span>
                      {u.canSell && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                          • <CheckCircle2 className="w-3 h-3" /> Seller
                        </span>
                      )}
                    </div>
                  </div>
                </Link>

                {!isSelf && (
                  <button
                    type="button"
                    disabled={followActionId === u.id}
                    onClick={() => onToggleFollow(u)}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                      u.isFollowedByViewer
                        ? 'border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 text-[#6D5D52] dark:text-stone-300'
                        : 'bg-[#C46A28] text-white dark:bg-[#F5A764] dark:text-stone-950'
                    }`}
                  >
                    {u.isFollowedByViewer
                      ? isVi
                        ? 'Đang theo dõi'
                        : 'Following'
                      : isVi
                        ? 'Theo dõi'
                        : 'Follow'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function getItemStatusMeta(status: number, isVi: boolean) {
  if (status === 1) {
    return {
      label: isVi ? 'Đang bán' : 'Available',
      className:
        'bg-emerald-50/95 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    };
  }
  if (status === 3 || status === 5) {
    return {
      label:
        status === 3
          ? isVi
            ? 'Đang giữ chỗ'
            : 'Reserved'
          : isVi
            ? 'Chờ duyệt'
            : 'Pending',
      className:
        'bg-amber-50/95 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    };
  }
  if (status === 4) {
    return {
      label: isVi ? 'Đã bán' : 'Sold',
      className:
        'bg-stone-100/95 dark:bg-stone-800/90 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700',
    };
  }
  return {
    label: status === 6 ? (isVi ? 'Bị từ chối' : 'Rejected') : isVi ? 'Đã gỡ' : 'Removed',
    className:
      'bg-rose-50/95 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  };
}
