import { apiClient } from './api-client';
import { extractAdminErrorMessage } from './admin-api';
import type { PagedResult } from '@/types/item';
import type {
  CreateSupportThreadRequestDto,
  SupportMessageDto,
  SupportThreadDto,
} from '@/types/support';

export const supportApi = {
  async createThread(payload: CreateSupportThreadRequestDto): Promise<SupportThreadDto> {
    try {
      const res = await apiClient.post<SupportThreadDto>('/Support/threads', payload);
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to create support request.'));
    }
  },

  async listMyThreads(page = 1, pageSize = 20): Promise<PagedResult<SupportThreadDto>> {
    try {
      const res = await apiClient.get<PagedResult<SupportThreadDto>>('/Support/threads/mine', {
        params: { page, pageSize },
      });
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to load support history.'));
    }
  },

  async listMessages(threadId: string): Promise<SupportMessageDto[]> {
    try {
      const res = await apiClient.get<SupportMessageDto[]>(`/Support/threads/${threadId}/messages`);
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to load support messages.'));
    }
  },

  async sendMessage(threadId: string, content: string): Promise<SupportMessageDto> {
    try {
      const res = await apiClient.post<SupportMessageDto>(`/Support/threads/${threadId}/messages`, {
        content,
      });
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to send support message.'));
    }
  },

  async markRead(threadId: string): Promise<void> {
    await apiClient.post(`/Support/threads/${threadId}/read`);
  },

  async resolveThread(threadId: string): Promise<SupportThreadDto> {
    try {
      const res = await apiClient.post<SupportThreadDto>(`/Support/threads/${threadId}/resolve`);
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractAdminErrorMessage(err, 'Unable to close support thread.'));
    }
  },
};
