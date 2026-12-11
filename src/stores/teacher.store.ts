import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Teacher } from '@/types/teacher.types';
import { teacherService } from '@/services/teacher.service';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import {
  DEFAULT_ACADEMIC_YEAR,
  matchesTenantScope,
  normalizeAcademicYear,
} from '@/stores/school.store';

export function getTeacherClassForYear(
  teacher:
    | {
        assignedClass?: string | null;
        assignedClassByYear?: Record<string, string>;
      }
    | null
    | undefined,
  academicYear?: string | null
): string {
  if (!teacher) return '';
  const year = normalizeAcademicYear(academicYear) || DEFAULT_ACADEMIC_YEAR;
  if (
    teacher.assignedClassByYear &&
    teacher.assignedClassByYear[year] !== undefined
  ) {
    return teacher.assignedClassByYear[year];
  }
  return year === DEFAULT_ACADEMIC_YEAR ? teacher.assignedClass || '' : '';
}

export function getTeacherPrimaryClassEntry(
  teacher:
    | {
        assignedClass?: string | null;
        assignedClassByYear?: Record<string, string>;
      }
    | null
    | undefined,
  preferredYear?: string | null
): { className: string; academicYear: string } | null {
  if (!teacher) return null;
  const prefYear = normalizeAcademicYear(preferredYear) || DEFAULT_ACADEMIC_YEAR;
  const direct = getTeacherClassForYear(teacher, prefYear);
  if (direct) {
    return { className: direct, academicYear: prefYear };
  }
  const entries = Object.entries(teacher.assignedClassByYear || {}).filter(
    ([, cls]) => Boolean((cls || '').trim())
  );
  if (entries.length > 0) {
    const [yr, cls] = entries[0];
    return { className: cls, academicYear: normalizeAcademicYear(yr) || yr };
  }
  if (teacher.assignedClass) {
    return { className: teacher.assignedClass, academicYear: DEFAULT_ACADEMIC_YEAR };
  }
  return null;
}

export function encodeClassYearValue(
  className: string,
  academicYear?: string | null
): string {
  const cleanCls = className.trim();
  const cleanYear = normalizeAcademicYear(academicYear) || DEFAULT_ACADEMIC_YEAR;
  return `${cleanCls}:::${cleanYear}`;
}

export function decodeClassYearValue(
  rawValue: string,
  fallbackYear?: string | null
): { className: string; academicYear: string } {
  const parts = (rawValue || '').split(':::');
  if (parts.length === 2) {
    return {
      className: parts[0].trim(),
      academicYear:
        normalizeAcademicYear(parts[1]) ||
        normalizeAcademicYear(fallbackYear) ||
        DEFAULT_ACADEMIC_YEAR,
    };
  }
  return {
    className: (rawValue || '').trim(),
    academicYear: normalizeAcademicYear(fallbackYear) || DEFAULT_ACADEMIC_YEAR,
  };
}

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
  renameAssignedClassForTenant: (
    schoolId: string | null,
    matchKeys: string[],
    newClassName: string,
    academicYear?: string | null
  ) => void;
  assignTeacherClassForYear: (
    id: string,
    className: string,
    academicYear?: string | null
  ) => void;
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
        const { schoolId, academicYear } = getActiveTenantScope();
        const year = normalizeAcademicYear(academicYear) || DEFAULT_ACADEMIC_YEAR;
        const normalizedEmail = teacherInput.email.trim().toLowerCase();
        const duplicate = get().allTeachers.some(
          (t) => t.email.toLowerCase() === normalizedEmail
        );
        if (duplicate) {
          throw new Error(`A teacher account with email "${normalizedEmail}" already exists`);
        }

        const assignedMap =
          teacherInput.assignedClassByYear ||
          (teacherInput.assignedClass
            ? { [year]: teacherInput.assignedClass }
            : undefined);

        const newTeacher: Teacher = {
          ...teacherInput,
          email: normalizedEmail,
          assignedClass:
            year === DEFAULT_ACADEMIC_YEAR ? teacherInput.assignedClass : undefined,
          assignedClassByYear: assignedMap,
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

      renameAssignedClassForTenant: (schoolId, matchKeys, newClassName, academicYear) => {
        const year =
          normalizeAcademicYear(academicYear) ||
          getActiveTenantScope().academicYear ||
          DEFAULT_ACADEMIC_YEAR;
        const keySet = new Set(matchKeys.map((k) => k.trim().toLowerCase()));
        const normalizeCls = (v?: string | null) => {
          const t = (v || '').trim();
          const m = t.match(/^(?:class\s*|cls-?)?(\d+)(?:\b|[-_\s]|$)/i);
          return m ? `class-${m[1]}` : t.toLowerCase();
        };
        set((state) => {
          const updatedAll = state.allTeachers.map((t) => {
            if (!matchesTenantScope(t, schoolId)) return t;
            const currentCls = getTeacherClassForYear(t, year);
            const k = normalizeCls(currentCls);
            if (!keySet.has(k)) return t;
            return {
              ...t,
              assignedClass:
                year === DEFAULT_ACADEMIC_YEAR ? newClassName : t.assignedClass,
              assignedClassByYear: {
                ...(t.assignedClassByYear || {}),
                [year]: newClassName,
              },
            };
          });
          return {
            allTeachers: updatedAll,
            teachers: applyTeacherFilters(updatedAll, state.filters, schoolId),
          };
        });
      },

      assignTeacherClassForYear: (id, className, academicYear) => {
        const { schoolId, academicYear: activeYear } = getActiveTenantScope();
        const year =
          normalizeAcademicYear(academicYear) ||
          activeYear ||
          DEFAULT_ACADEMIC_YEAR;
        set((state) => {
          const updatedAll = state.allTeachers.map((t) => {
            if (t.id !== id) return t;
            return {
              ...t,
              assignedClass:
                year === DEFAULT_ACADEMIC_YEAR ? className : t.assignedClass,
              assignedClassByYear: {
                ...(t.assignedClassByYear || {}),
                [year]: className,
              },
            };
          });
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
      version: 3,
      migrate: (_persistedState: any, version: number) => {
        if (version < 3) {
          return {
            allTeachers: [],
            teachers: [],
            selectedTeacher: null,
          };
        }
        return _persistedState;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allTeachers: state.allTeachers,
      }),
    }
  )
);
