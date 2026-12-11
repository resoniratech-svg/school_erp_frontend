import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';

export type AnnouncementAudience = 'All' | 'Parents' | 'Teachers' | 'Students';
export type AnnouncementPriority = 'Low' | 'Medium' | 'High';

export interface AnnouncementRecord {
  id: string;
  tenantId: string;
  academicYear?: string;
  title: string;
  content: string;
  category: string;
  priority: AnnouncementPriority;
  audience: AnnouncementAudience;
  targetClass?: string; // 'ALL' or e.g. 'Class 1'
  includeParents?: boolean; // true = With Parent Portal, false = Without Parent Portal
  authorId?: string;
  author: string;
  authorRole: 'SCHOOL_ADMIN' | 'TEACHER';
  date: string;
  createdAt: string;
}

export function normalizeAnnouncementClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export function isAnnouncementVisibleToParents(item: AnnouncementRecord): boolean {
  if (item.includeParents !== undefined) {
    return item.includeParents;
  }
  return item.audience !== 'Teachers';
}

interface AnnouncementState {
  announcements: AnnouncementRecord[];
  addAnnouncement: (
    input: Omit<AnnouncementRecord, 'id' | 'createdAt'>
  ) => AnnouncementRecord;
  deleteAnnouncement: (id: string) => void;
}

export const useAnnouncementStore = create<AnnouncementState>()(
  persist(
    (set) => ({
      announcements: [],

      addAnnouncement: (input) => {
        const { academicYear } = getActiveTenantScope();
        const created: AnnouncementRecord = {
          ...input,
          academicYear: input.academicYear || academicYear,
          id: `ANN-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          announcements: [created, ...state.announcements],
        }));
        return created;
      },

      deleteAnnouncement: (id) => {
        set((state) => ({
          announcements: state.announcements.filter((a) => a.id !== id),
        }));
      },
    }),
    {
      name: 'school-erp-announcements',
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.announcements)) {
          return { announcements: [] };
        }
        const cleaned = persistedState.announcements
          .filter((a: any) => (version < 2 ? Boolean(a.tenantId) : true))
          .map((a: any) => ({
            ...a,
            includeParents:
              a.includeParents !== undefined
                ? Boolean(a.includeParents)
                : a.audience !== 'Teachers',
          }));
        return {
          ...persistedState,
          announcements: cleaned,
        };
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);
