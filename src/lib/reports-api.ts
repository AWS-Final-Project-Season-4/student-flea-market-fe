import { apiClient, extractApiErrorMessage } from './api-client';
import { emitAppSync } from './app-sync';
import type { PagedResult } from '@/types/item';

export interface MyReportDto {
  id: string;
  reason: number;
  reasonName: string;
  status: number; // 1 = Pending, 2 = Reviewing, 3 = Resolved, 4 = Rejected
  statusName: string;
  description: string;
  adminNote?: string | null;
  isFalseReport?: boolean;
  itemId?: string | null;
  itemCode?: string | null;
  itemTitle?: string | null;
  reportedUserName?: string | null;
  messageId?: string | null;
  messageEvidence?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface CreateItemReportPayload {
  itemCode: string;
  reason: number;
  description: string;
}

export const reportsApi = {
  async createItemReport(payload: CreateItemReportPayload): Promise<MyReportDto> {
    try {
      const res = await apiClient.post<MyReportDto>('/Reports', payload);
      emitAppSync('staff-queue', 'notifications');
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to submit listing report.'));
    }
  },

  async listMine(page = 1, pageSize = 20): Promise<PagedResult<MyReportDto>> {
    try {
      const res = await apiClient.get<PagedResult<MyReportDto>>('/Reports', {
        params: { page, pageSize },
      });
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to load your reports.'));
    }
  },
};
