import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Teacher } from '@/types/teacher.types';
import { teacherService } from '@/services/teacher.service';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';

export const TEACHER_CLASS_OPTIONS = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
] as const;

const INITIAL_TEACHERS: Teacher[] = [];

interface TeacherState {
  allTeachers: Teacher[];
  teachers: Teacher[];
  isLoading: boolean;
  error: string | null;
  selectedTeacher: Teacher | null;
  filters: {
    search: string;
    status: string;
  };

  // Actions
  fetchTeachers: () => Promise<void>;
  addTeacher: (teacher: Omit<Teacher, 'id'>) => Teacher;
  toggleTeacherStatus: (id: string) => void;
  resetTeacherPassword: (id: string, newPassword: string) => void;
  deleteTeacher: (id: string) => void;
  setSearch: (query: string) => void;
  setStatusFilter: (status: string) => void;
  selectTeacher: (id: string | null) => void;
}

function applyTeacherFilters(
  list: Teacher[],
  filters: { search: string; status: string },
  schoolId: string | null
): Teacher[] {
  let results = list.filter((t) => matchesTenantScope(t, schoolId));

  if (filters.search) {
    const q = filters.search.toLowerCase();
    results = results.filter(
      (t) =>
        t.firstName.toLowerCase().includes(q) ||
        t.lastName.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        (t.assignedClass || '').toLowerCase().includes(q) ||
        t.specialization.toLowerCase().includes(q)
    );
  }

  if (filters.status && filters.status !== 'ALL') {
    results = results.filter((t) => t.status === filters.status);
  }

  return results;
}

export const useTeacherStore = create<TeacherState>()(
  persist(
    (set, get) => ({
      allTeachers: INITIAL_TEACHERS,
      teachers: INITIAL_TEACHERS,
      isLoading: false,
      error: null,
      selectedTeacher: null,
      filters: {
        search: '',
        status: 'ALL',
      },

      fetchTeachers: async () => {
        set({ isLoading: true, error: null });
        try {
          const { filters, allTeachers } = get();
          const { schoolId } = getActiveTenantScope();
          const filtered = applyTeacherFilters(allTeachers, filters, schoolId);
          set({ teachers: filtered, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      addTeacher: (teacherInput) => {
        const { schoolId } = getActiveTenantScope();
        const normalizedEmail = teacherInput.email.trim().toLowerCase();
        const duplicate = get().allTeachers.some(
          (t) => t.email.toLowerCase() === normalizedEmail
        );
        if (duplicate) {
          throw new Error(`A teacher account with email "${normalizedEmail}" already exists`);
        }

        const newTeacher: Teacher = {
          ...teacherInput,
          email: normalizedEmail,
          id: `tch-${Date.now()}`,
          tenantId: teacherInput.tenantId || schoolId || 'tenant-1',
        };

        set((state) => {
          const updatedAll = [newTeacher, ...state.allTeachers];
          return {
            allTeachers: updatedAll,
            teachers: applyTeacherFilters(updatedAll, state.filters, schoolId),
          };
        });

        return newTeacher;
      },

      toggleTeacherStatus: (id) => {
        const { schoolId } = getActiveTenantScope();
        set((state) => {
          const updatedAll = state.allTeachers.map((t) =>
            t.id === id
              ? { ...t, status: (t.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE') as Teacher['status'] }
              : t
          );
          return {
            allTeachers: updatedAll,
            teachers: applyTeacherFilters(updatedAll, state.filters, schoolId),
          };
        });
      },

      resetTeacherPassword: (id, newPassword) => {
        const { schoolId } = getActiveTenantScope();
        set((state) => {
          const updatedAll = state.allTeachers.map((t) =>
            t.id === id ? { ...t, password: newPassword } : t
          );
          return {
            allTeachers: updatedAll,
            teachers: applyTeacherFilters(updatedAll, state.filters, schoolId),
          };
        });
      },

      deleteTeacher: (id) => {
        const { schoolId } = getActiveTenantScope();
        set((state) => {
          const updatedAll = state.allTeachers.filter((t) => t.id !== id);
          return {
            allTeachers: updatedAll,
            teachers: applyTeacherFilters(updatedAll, state.filters, schoolId),
          };
        });
      },

      setSearch: (query) => {
        set((state) => ({ filters: { ...state.filters, search: query } }));
        get().fetchTeachers();
      },

      setStatusFilter: (status) => {
        set((state) => ({ filters: { ...state.filters, status } }));
        get().fetchTeachers();
      },

      selectTeacher: async (id) => {
        if (!id) {
          set({ selectedTeacher: null });
          return;
        }

        const existing = get().allTeachers.find((t) => t.id === id);
        if (existing) {
          set({ selectedTeacher: existing });
          return;
        }

        try {
          set({ isLoading: true });
          const freshData = await teacherService.getTeacherById(id);
          set({ selectedTeacher: freshData, isLoading: false });
        } catch {
          set({ error: 'Failed to load teacher details', isLoading: false });
        }
      },
    }),
    {
      name: 'school-erp-teachers',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.allTeachers)) {
          return persistedState;
        }
        return {
          ...persistedState,
          allTeachers:
            version < 2
              ? persistedState.allTeachers.filter(
                  (t: any) => t.tenantId !== 'tenant-1' && t.tenantId !== 'tenant-2'
                )
              : persistedState.allTeachers,
        };
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allTeachers: state.allTeachers,
      }),
    }
  )
);
