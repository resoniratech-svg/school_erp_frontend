// Feedback Service Layer (delegates to persisted Zustand store)
// ==============================================================

import {
  Feedback,
  FeedbackFormData,
  FeedbackSummary,
  FeedbackFilters,
} from '@/types/feedback.types';
import { useFeedbackStore } from '@/stores/feedback.store';

export const feedbackService = {
  async getFeedback(filters?: FeedbackFilters): Promise<Feedback[]> {
    await useFeedbackStore.getState().fetchFeedback(filters);
    return useFeedbackStore.getState().feedbackList;
  },

  async getSummary(): Promise<FeedbackSummary> {
    await useFeedbackStore.getState().fetchSummary();
    return (
      useFeedbackStore.getState().summary || {
        totalCount: 0,
        positiveCount: 0,
        negativeCount: 0,
        neutralCount: 0,
        pendingCount: 0,
        resolvedCount: 0,
      }
    );
  },

  async getFeedbackById(id: string): Promise<Feedback | null> {
    await useFeedbackStore.getState().fetchFeedbackById(id);
    return useFeedbackStore.getState().selectedFeedback;
  },

  async submitFeedback(data: FeedbackFormData): Promise<Feedback | null> {
    const ok = await useFeedbackStore.getState().submitFeedback(data);
    return ok ? useFeedbackStore.getState().allFeedback[0] || null : null;
  },

  async updateFeedbackStatus(
    id: string,
    status: 'pending' | 'reviewed' | 'resolved',
    notes?: string
  ): Promise<Feedback | null> {
    await useFeedbackStore.getState().updateStatus(id, status, notes);
    return (
      useFeedbackStore.getState().allFeedback.find((f) => f.id === id) || null
    );
  },
};
