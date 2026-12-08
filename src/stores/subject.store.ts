import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { TEACHER_CLASS_OPTIONS } from '@/stores/teacher.store';

export interface SubjectRecord {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  department: string;
  type: string;
  classes: string[]; // e.g. ['Class 1'], ['Class 1', ..., 'Class 10'], or ['ALL']
  iconKey?: 'calculator' | 'beaker' | 'languages' | 'globe' | 'book';
}

function buildDefaultSubjectsForTenant(tenantId: string): SubjectRecord[] {
  const classes1To10 = [...TEACHER_CLASS_OPTIONS];
  const classes1To5 = TEACHER_CLASS_OPTIONS.slice(0, 5);
  const classes3To10 = TEACHER_CLASS_OPTIONS.slice(2);
  const classes6To10 = TEACHER_CLASS_OPTIONS.slice(5);
  const classes7To10 = TEACHER_CLASS_OPTIONS.slice(6);

  return [
    {
      id: `${tenantId}-SUB001`,
      tenantId,
      name: 'Mathematics',
      code: 'MATH-001',
      department: 'Mathematics',
      type: 'Theory',
      classes: classes1To10,
      iconKey: 'calculator',
    },
    {
      id: `${tenantId}-SUB002`,
      tenantId,
      name: 'Science',
      code: 'SCI-001',
      department: 'Science',
      type: 'Theory + Practical',
      classes: classes1To5,
      iconKey: 'beaker',
    },
    {
      id: `${tenantId}-SUB003`,
      tenantId,
      name: 'English',
      code: 'ENG-001',
      department: 'Languages',
      type: 'Theory',
      classes: classes1To10,
      iconKey: 'languages',
    },
    {
      id: `${tenantId}-SUB004`,
      tenantId,
      name: 'Social Studies',
      code: 'SST-001',
      department: 'Social Sciences',
      type: 'Theory',
      classes: classes3To10,
      iconKey: 'globe',
    },
    {
      id: `${tenantId}-SUB005`,
      tenantId,
      name: 'Physics',
      code: 'PHY-011',
      department: 'Science',
      type: 'Theory + Practical',
      classes: classes6To10,
      iconKey: 'beaker',
    },
    {
      id: `${tenantId}-SUB006`,
      tenantId,
      name: 'Chemistry',
      code: 'CHEM-011',
      department: 'Science',
      type: 'Theory + Practical',
      classes: classes6To10,
      iconKey: 'beaker',
    },
    {
      id: `${tenantId}-SUB007`,
      tenantId,
      name: 'Biology',
      code: 'BIO-011',
      department: 'Science',
      type: 'Theory + Practical',
      classes: classes6To10,
      iconKey: 'beaker',
    },
    {
      id: `${tenantId}-SUB008`,
      tenantId,
      name: 'Computer Science',
      code: 'CS-011',
      department: 'Computer Science',
      type: 'Practical',
      classes: classes7To10,
      iconKey: 'book',
    },
  ];
}

interface SubjectState {
  subjects: SubjectRecord[];
  initializedTenants: string[];
  ensureDefaultsForTenant: (tenantId: string) => void;
  addSubject: (subject: Omit<SubjectRecord, 'id'>) => SubjectRecord;
  updateSubject: (id: string, updates: Partial<SubjectRecord>) => void;
  deleteSubject: (id: string) => void;
}

export const useSubjectStore = create<SubjectState>()(
  persist(
    (set, get) => ({
      subjects: [],
      initializedTenants: [],

      ensureDefaultsForTenant: (tenantId: string) => {
        if (!tenantId) return;
        if (get().initializedTenants.includes(tenantId)) return;
        const defaults = buildDefaultSubjectsForTenant(tenantId);
        set((state) => ({
          initializedTenants: [...state.initializedTenants, tenantId],
          subjects: [...state.subjects, ...defaults],
        }));
      },

      addSubject: (subject) => {
        const created: SubjectRecord = {
          ...subject,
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
      version: 1,
      storage: createJSONStorage(() => localStorage),
    }
  )
);
