import { apiClient } from './api-client';
import { emitAppSync } from './app-sync';
import { extractAdminErrorMessage } from './admin-api';
import type { ItemImageDto, PagedResult } from '@/types/item';
import type { SupportMessageDto, SupportThreadDto } from '@/types/support';

export interface ModeratorDashboardDto {
  pendingItemsCount: number;
  approvedItemsCount: number;
  rejectedItemsCount: number;
  pendingSellersCount: number;
  openSupportThreadsCount: number;
  inProgressSupportThreadsCount: number;
  myAssignedSupportCount: number;
}

export interface ModerationQueueItemDto {
  id: string;
  title: string;
  slug: string;
  itemCode: string;
  description?: string | null;
  color?: string | null;
  quantity: number;
  price: number;
  condition: number;
  conditionName: string;
  isExchangeEnabled: boolean;
  location: string;
  status: number; // 1 = Available, 5 = PendingApproval, 6 = Rejected
  statusName: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  sellerId: string;
  sellerName: string;
  sellerEmail?: string | null;
  sellerSchool?: string | null;
  images: ItemImageDto[];
  rejectionReason?: string | null;
  reviewedByUserId?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const moderatorApi = {
  async getDashboard(): Promise<ModeratorDashboardDto> {
    try {
      const res = await apiClient.get<ModeratorDashboardDto>('/Moderator/dashboard');
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to load moderator dashboard.'));
    }
  },

  async listItems(params?: {
    status?: number;
    categoryId?: number;
    keyword?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<ModerationQueueItemDto>> {
    try {
      const res = await apiClient.get<PagedResult<ModerationQueueItemDto>>('/Moderator/items', {
        params,
      });
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to load moderation queue.'));
    }
  },

  async approveItem(id: string): Promise<ModerationQueueItemDto> {
    try {
      const res = await apiClient.post<ModerationQueueItemDto>(`/Moderator/items/${id}/approve`);
      emitAppSync('staff-queue', 'items', 'notifications');
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to approve listing.'));
    }
  },

  async rejectItem(id: string, reason: string): Promise<ModerationQueueItemDto> {
    try {
      const res = await apiClient.post<ModerationQueueItemDto>(`/Moderator/items/${id}/reject`, {
        reason,
      });
      emitAppSync('staff-queue', 'items', 'notifications');
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to reject listing.'));
    }
  },

  async listSupportThreads(params?: {
    status?: number;
    onlyMine?: boolean;
    keyword?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResult<SupportThreadDto>> {
    try {
      const res = await apiClient.get<PagedResult<SupportThreadDto>>('/Moderator/support/threads', {
        params,
      });
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to load support threads.'));
    }
  },

  async listSupportMessages(threadId: string): Promise<SupportMessageDto[]> {
    try {
      const res = await apiClient.get<SupportMessageDto[]>(
        `/Moderator/support/threads/${threadId}/messages`
      );
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to load support messages.'));
    }
  },

  async claimSupportThread(threadId: string): Promise<SupportThreadDto> {
    try {
      const res = await apiClient.post<SupportThreadDto>(
        `/Moderator/support/threads/${threadId}/claim`
      );
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to claim support thread.'));
    }
  },

  async sendSupportMessage(threadId: string, content: string): Promise<SupportMessageDto> {
    try {
      const res = await apiClient.post<SupportMessageDto>(
        `/Moderator/support/threads/${threadId}/messages`,
        { content }
      );
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to send support reply.'));
    }
  },

  async markSupportRead(threadId: string): Promise<void> {
    await apiClient.post(`/Moderator/support/threads/${threadId}/read`);
  },

  async resolveSupportThread(threadId: string): Promise<SupportThreadDto> {
    try {
      const res = await apiClient.post<SupportThreadDto>(
        `/Moderator/support/threads/${threadId}/resolve`
      );
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to resolve support thread.'));
    }
  },
};
