///////////////////////////////////////////////////////////
//                                                       //
//                  SELLER API SERVICE                   //
//                                                       //
///////////////////////////////////////////////////////////

import { SellerRequestDto, SellerStatusDto, UserDto } from '@/types/auth';
import { apiClient, extractApiErrorMessage } from './api-client';
import { emitAppSync } from './app-sync';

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
};
