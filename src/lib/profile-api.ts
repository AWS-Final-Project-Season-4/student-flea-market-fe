///////////////////////////////////////////////////////////
//                                                       //
//                  PROFILE API SERVICE                  //
//                                                       //
///////////////////////////////////////////////////////////

import {
  ChangePasswordRequestDto,
  UpdateProfileRequestDto,
  UserDto,
} from '@/types/auth';
import { apiClient, extractApiErrorMessage } from './api-client';
import { emitAppSync } from './app-sync';

interface ChangePasswordApiResponse {
  success?: boolean;
  message?: string;
  data?: {
    message?: string;
  };
}

export function extractProfileErrorMessage(err: unknown, fallback: string): string {
  return extractApiErrorMessage(err, fallback);
}

export const profileApi = {
  async getProfile(): Promise<UserDto> {
    try {
      const response = await apiClient.get<UserDto>('/Profile');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractProfileErrorMessage(err, 'Unable to load profile information.'));
    }
  },

  async updateProfile(payload: UpdateProfileRequestDto): Promise<UserDto> {
    try {
      const response = await apiClient.put<UserDto>('/Profile', payload);
      emitAppSync('profile', 'seller');
      return response.data;
    } catch (err: unknown) {
      throw new Error(extractProfileErrorMessage(err, 'Unable to update profile information.'));
    }
  },

  async changePassword(payload: ChangePasswordRequestDto): Promise<{ message: string }> {
    try {
      const response = await apiClient.post<ChangePasswordApiResponse>(
        '/Profile/change-password',
        payload
      );
      return {
        message:
          response.data?.data?.message ||
          response.data?.message ||
          'Password changed successfully. Please log in again.',
      };
    } catch (err: unknown) {
      throw new Error(extractProfileErrorMessage(err, 'Unable to change password.'));
    }
  },
};
