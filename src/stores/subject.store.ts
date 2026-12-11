import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';

export interface SubjectRecord {
  id: string;
  tenantId: string;
  academicYear?: string;
  name: string;
  code: string;
  department: string;
  type: string;
  classes: string[]; // e.g. ['Class 1'], ['Class 1', ..., 'Class 10'], or ['ALL']
  iconKey?: 'calculator' | 'beaker' | 'languages' | 'globe' | 'book';
}

function isDummyDefaultSubject(subject: SubjectRecord): boolean {
  return /-SUB00[1-8]$/.test(subject.id || '');
}

interface SubjectState {
  subjects: SubjectRecord[];
  initializedTenants: string[];
  ensureDefaultsForTenant: (tenantId: string, academicYear?: string) => void;
  addSubject: (subject: Omit<SubjectRecord, 'id'>) => SubjectRecord;
  updateSubject: (id: string, updates: Partial<SubjectRecord>) => void;
  deleteSubject: (id: string) => void;
}

export const useSubjectStore = create<SubjectState>()(
  persist(
    (set) => ({
      subjects: [],
      initializedTenants: [],

      // Dummy default subjects disabled: keep only user-added subjects per school & academic year.
      ensureDefaultsForTenant: () => {},

      addSubject: (subject) => {
        const { academicYear } = getActiveTenantScope();
        const created: SubjectRecord = {
          ...subject,
          academicYear: subject.academicYear || academicYear,
          id: `SUB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        };
        set((state) => ({
          subjects: [created, ...state.subjects],
        }));
        return created;
      },

      updateSubject: (id, updates) => {
        set((state) => ({
          subjects: state.subjects.map((sub) =>
            sub.id === id ? { ...sub, ...updates } : sub
          ),
        }));
      },

      deleteSubject: (id) => {
        set((state) => ({
          subjects: state.subjects.filter((sub) => sub.id !== id),
        }));
      },
    }),
    {
      name: 'school-erp-subjects',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: (persistedState: unknown, version: number) => {
        const state = (persistedState || {}) as Partial<SubjectState>;
        if (version < 2) {
          const existingSubjects = Array.isArray(state.subjects) ? state.subjects : [];
          return {
            ...state,
            subjects: existingSubjects.filter((sub) => !isDummyDefaultSubject(sub)),
            initializedTenants: [],
          };
        }
        return state as SubjectState;
      },
    }
  )
);
