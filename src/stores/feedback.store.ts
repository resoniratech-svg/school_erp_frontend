// Feedback State Management (Zustand, persisted & tenant-scoped)
// ================================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import {
  Feedback,
  FeedbackFormData,
  FeedbackSummary,
  FeedbackFilters,
} from '@/types/feedback.types';

function computeSummary(items: Feedback[]): FeedbackSummary {
  return {
    totalCount: items.length,
    positiveCount: items.filter((f) => f.type === 'positive').length,
    negativeCount: items.filter((f) => f.type === 'negative').length,
    neutralCount: items.filter((f) => f.type === 'neutral').length,
    pendingCount: items.filter((f) => f.status === 'pending').length,
    resolvedCount: items.filter((f) => f.status === 'resolved').length,
  };
}

function applyFeedbackFilters(items: Feedback[], filters?: FeedbackFilters): Feedback[] {
  let result = [...items];
  if (filters) {
    if (filters.type) {
      result = result.filter((f) => f.type === filters.type);
    }
    if (filters.category) {
      result = result.filter((f) => f.category === filters.category);
    }
    if (filters.status) {
      result = result.filter((f) => f.status === filters.status);
    }
    if (filters.isAnonymous !== undefined) {
      result = result.filter((f) => f.isAnonymous === filters.isAnonymous);
    }
  }
  return result.sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
}

interface FeedbackState {
  allFeedback: Feedback[];
  feedbackList: Feedback[];
  summary: FeedbackSummary | null;
  selectedFeedback: Feedback | null;
  filters: FeedbackFilters;

  isLoading: boolean;
  isSubmitting: boolean;

  fetchFeedback: (filters?: FeedbackFilters) => Promise<void>;
  fetchSummary: () => Promise<void>;
  fetchFeedbackById: (id: string) => Promise<void>;
  submitFeedback: (data: FeedbackFormData) => Promise<boolean>;
  updateStatus: (
    id: string,
    status: 'pending' | 'reviewed' | 'resolved',
    notes?: string
  ) => Promise<boolean>;
  deleteFeedback: (id: string) => void;
  setFilters: (filters: FeedbackFilters) => void;
  clearSelectedFeedback: () => void;
}

export const useFeedbackStore = create<FeedbackState>()(
  persist(
    (set, get) => ({
      allFeedback: [],
      feedbackList: [],
      summary: {
        totalCount: 0,
        positiveCount: 0,
        negativeCount: 0,
        neutralCount: 0,
        pendingCount: 0,
        resolvedCount: 0,
      },
      selectedFeedback: null,
      filters: {},
      isLoading: false,
      isSubmitting: false,

      fetchFeedback: async (filters?: FeedbackFilters) => {
        const activeFilters = filters ?? get().filters;
        const { schoolId } = getActiveTenantScope();
        const scoped = get().allFeedback.filter((f) => matchesTenantScope(f, schoolId));
        const filtered = applyFeedbackFilters(scoped, activeFilters);
        set({
          feedbackList: filtered,
          summary: computeSummary(scoped),
          isLoading: false,
        });
      },

      fetchSummary: async () => {
        const { schoolId } = getActiveTenantScope();
        const scoped = get().allFeedback.filter((f) => matchesTenantScope(f, schoolId));
        set({ summary: computeSummary(scoped) });
      },

      fetchFeedbackById: async (id: string) => {
        const { schoolId } = getActiveTenantScope();
        const found =
          get().allFeedback.find(
            (f) => f.id === id && matchesTenantScope(f, schoolId)
          ) || null;
        set({ selectedFeedback: found, isLoading: false });
      },

      submitFeedback: async (data: FeedbackFormData) => {
        set({ isSubmitting: true });
        try {
          const { schoolId } = getActiveTenantScope();
          const tenantId = data.tenantId || schoolId || undefined;
          const newFeedback: Feedback = {
            id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            tenantId,
            type: data.type,
            category: data.category,
            message: data.message.trim(),
            isAnonymous: data.isAnonymous,
            authorId: data.authorId || data.submittedBy?.id,
            submittedBy: data.isAnonymous ? undefined : data.submittedBy,
            submittedAt: new Date().toISOString(),
            status: 'pending',
          };

          const updatedAll = [newFeedback, ...get().allFeedback];
          const scoped = updatedAll.filter((f) => matchesTenantScope(f, schoolId));
          set({
            allFeedback: updatedAll,
            feedbackList: applyFeedbackFilters(scoped, get().filters),
            summary: computeSummary(scoped),
            isSubmitting: false,
          });
          return true;
        } catch (error) {
          console.error('Failed to submit feedback:', error);
          set({ isSubmitting: false });
          return false;
        }
      },

      updateStatus: async (
        id: string,
        status: 'pending' | 'reviewed' | 'resolved',
        notes?: string
      ) => {
        const { schoolId } = getActiveTenantScope();
        const updatedAll = get().allFeedback.map((f) =>
          f.id === id
            ? {
                ...f,
                status,
                ...(notes !== undefined ? { adminNotes: notes } : {}),
              }
            : f
        );
        const scoped = updatedAll.filter((f) => matchesTenantScope(f, schoolId));
        const currentSelected = get().selectedFeedback;
        const nextSelected =
          currentSelected?.id === id
            ? updatedAll.find((f) => f.id === id) || null
            : currentSelected;

        set({
          allFeedback: updatedAll,
          feedbackList: applyFeedbackFilters(scoped, get().filters),
          summary: computeSummary(scoped),
          selectedFeedback: nextSelected,
        });
        return true;
      },

      deleteFeedback: (id: string) => {
        const { schoolId } = getActiveTenantScope();
        const updatedAll = get().allFeedback.filter((f) => f.id !== id);
        const scoped = updatedAll.filter((f) => matchesTenantScope(f, schoolId));
        set({
          allFeedback: updatedAll,
          feedbackList: applyFeedbackFilters(scoped, get().filters),
          summary: computeSummary(scoped),
          selectedFeedback:
            get().selectedFeedback?.id === id ? null : get().selectedFeedback,
        });
      },

      setFilters: (filters: FeedbackFilters) => {
        set({ filters });
      },

      clearSelectedFeedback: () => {
        set({ selectedFeedback: null });
      },
    }),
    {
      name: 'school-erp-feedback',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.allFeedback)) {
          return { allFeedback: [] };
        }
        return {
          ...persistedState,
          allFeedback:
            version < 2
              ? persistedState.allFeedback.filter((f: any) => Boolean(f.tenantId))
              : persistedState.allFeedback,
        };
      },
      partialize: (state) => ({
        allFeedback: state.allFeedback,
      }),
      storage: createJSONStorage(() => localStorage),
    }
  )
);
