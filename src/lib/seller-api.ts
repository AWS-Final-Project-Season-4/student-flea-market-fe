///////////////////////////////////////////////////////////
//                                                       //
//                  SELLER API SERVICE                   //
//                                                       //
///////////////////////////////////////////////////////////

import {
  SellerRequestDto,
  SellerStatusDto,
  TrustMetricsDto,
  UserDto,
} from '@/types/auth';
import { PagedResult } from '@/types/item';
import { ReviewDto } from './reviews-api';
import { apiClient, extractApiErrorMessage } from './api-client';
import { emitAppSync } from './app-sync';

export interface SellerProfileDto {
  id: string;
  fullName: string;
  username?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  bio?: string | null;
  schoolName?: string | null;
  studentCode?: string | null;
  commonArea?: string | null;
  dormitory?: string | null;
  isEmailVerified?: boolean;
  sellerStatus?: number;
  canSell?: boolean;
  followersCount?: number;
  followingCount?: number;
  isFollowedByViewer?: boolean;
  memberSince: string;
  sellerApprovedAt?: string | null;
  activeItemCount: number;
  trust: TrustMetricsDto;
  recentReviews: ReviewDto[];
  hasViewerReviewed: boolean;
}

export interface FollowUserDto {
  id: string;
  fullName: string;
  username?: string | null;
  avatarUrl?: string | null;
  schoolName?: string | null;
  isEmailVerified: boolean;
  canSell: boolean;
  trustPoints: number;
  rankName: string;
  hasVerifiedBadge: boolean;
  isFollowedByViewer: boolean;
}

export interface FollowToggleResultDto {
  targetUserId: string;
  isFollowing: boolean;
  followersCount: number;
}

export function extractSellerErrorMessage(err: unknown, fallback: string): string {
  return extractApiErrorMessage(err, fallback);
}

export function canUserSell(user: UserDto | null | undefined): boolean {
  if (!user) return false;
  return Boolean(
    user.canSell ||
      user.isAdmin ||
      user.isModerator ||
      user.isStaff ||
      user.role === 1 ||
      user.role === 3 ||
      user.roleName === 'Admin' ||
      user.roleName === 'Moderator' ||
      user.sellerStatus === 2
  );
}

export const sellerApi = {
  async getStatus(): Promise<SellerStatusDto> {
    try {
      const response = await apiClient.get<SellerStatusDto>('/Seller/status');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to load seller status.'));
    }
  },

  async requestSeller(payload: SellerRequestDto): Promise<SellerStatusDto> {
    try {
      const response = await apiClient.post<SellerStatusDto>('/Seller/request', payload);
      emitAppSync('seller', 'profile', 'staff-queue', 'notifications');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to submit seller request.'));
    }
  },

  async cancelRequest(): Promise<SellerStatusDto> {
    try {
      const response = await apiClient.post<SellerStatusDto>('/Seller/request/cancel');
      emitAppSync('seller', 'profile', 'staff-queue', 'notifications');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to cancel seller request.'));
    }
  },

  async getPublicProfile(sellerId: string): Promise<SellerProfileDto> {
    try {
      const response = await apiClient.get<SellerProfileDto>(`/Sellers/${sellerId}/profile`);
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to load seller profile.'));
    }
  },

  async followUser(targetUserId: string): Promise<FollowToggleResultDto> {
    try {
      const response = await apiClient.post<FollowToggleResultDto>(`/Sellers/${targetUserId}/follow`);
      emitAppSync('profile', 'seller');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to follow this user.'));
    }
  },

  async unfollowUser(targetUserId: string): Promise<FollowToggleResultDto> {
    try {
      const response = await apiClient.delete<FollowToggleResultDto>(`/Sellers/${targetUserId}/follow`);
      emitAppSync('profile', 'seller');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to unfollow this user.'));
    }
  },

  async listFollowers(
    targetUserId: string,
    page = 1,
    pageSize = 20
  ): Promise<PagedResult<FollowUserDto>> {
    try {
      const response = await apiClient.get<PagedResult<FollowUserDto>>(
        `/Sellers/${targetUserId}/followers`,
        { params: { page, pageSize } }
      );
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to load followers.'));
    }
  },

  async listFollowing(
    targetUserId: string,
    page = 1,
    pageSize = 20
  ): Promise<PagedResult<FollowUserDto>> {
    try {
      const response = await apiClient.get<PagedResult<FollowUserDto>>(
        `/Sellers/${targetUserId}/following`,
        { params: { page, pageSize } }
      );
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractSellerErrorMessage(err, 'Unable to load following users.'));
    }
  },
};
