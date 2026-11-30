import { apiClient, extractApiErrorMessage } from './api-client';
import { emitAppSync } from './app-sync';
import type { PagedResult } from '@/types/item';

export interface ReviewDto {
  id: string;
  rating: number;
  comment?: string | null;
  reviewerName: string;
  reviewerAvatarUrl?: string | null;
  itemTitle: string;
  createdAt: string;
  updatedAt?: string | null;
  canEdit: boolean;
}

export interface PendingReviewDto {
  transactionId: string;
  itemCode: string;
  itemTitle: string;
  itemImageUrl?: string | null;
  revieweeName: string;
  revieweeId: string;
  amount: number;
  completedAt: string;
  countsTowardsTrust: boolean;
  isTwoWay: boolean;
}

export interface ReviewEligibilityDto {
  canReview: boolean;
  alreadyReviewed: boolean;
  reason?: string | null;
  countsTowardsTrust: boolean;
  isTwoWay: boolean;
}

export interface CreateReviewPayload {
  rating: number;
  comment?: string;
}

export const reviewsApi = {
  async create(transactionId: string, payload: CreateReviewPayload): Promise<ReviewDto> {
    try {
      const res = await apiClient.post<ReviewDto>(
        `/Reviews/transactions/${transactionId}`,
        payload
      );
      emitAppSync('transactions', 'items', 'notifications');
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to submit review.'));
    }
  },

  async update(reviewId: string, payload: CreateReviewPayload): Promise<ReviewDto> {
    try {
      const res = await apiClient.put<ReviewDto>(`/Reviews/${reviewId}`, payload);
      emitAppSync('items');
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to update review.'));
    }
  },

  async listForUser(
    userId: string,
    page = 1,
    pageSize = 20
  ): Promise<PagedResult<ReviewDto>> {
    try {
      const res = await apiClient.get<PagedResult<ReviewDto>>(`/Reviews/users/${userId}`, {
        params: { page, pageSize },
      });
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to load seller reviews.'));
    }
  },

  async getEligibility(transactionId: string): Promise<ReviewEligibilityDto> {
    try {
      const res = await apiClient.get<ReviewEligibilityDto>(
        `/Reviews/transactions/${transactionId}/eligibility`
      );
      return res.data;
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to check review eligibility.'));
    }
  },

  async listPending(): Promise<PendingReviewDto[]> {
    try {
      const res = await apiClient.get<PendingReviewDto[]>('/Reviews/pending');
      return Array.isArray(res.data) ? res.data : [];
    } catch (err: unknown) {
      throw new Error(extractApiErrorMessage(err, 'Unable to load pending reviews.'));
    }
  },
};
