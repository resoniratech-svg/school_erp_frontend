import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Class, ClassFilters, TimetableEntry, Student } from '@/types/class.types';
import { classService } from '@/services/class.service';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';

const INITIAL_CLASSES: Class[] = [];

interface ClassState {
  allClasses: Class[];
  classes: Class[];
  isLoading: boolean;
  error: string | null;
  selectedClass: Class | null;
  timetable: TimetableEntry[];
  students: Student[];
  filters: ClassFilters;

  // Actions
  fetchClasses: () => Promise<void>;
  fetchClassById: (id: string) => Promise<void>;
  fetchTimetable: (classId: string, sectionId: string) => Promise<void>;
  fetchStudents: (classId: string, sectionId?: string) => Promise<void>;
  setFilters: (filters: Partial<ClassFilters>) => void;
  assignTeacher: (classId: string, sectionId: string, teacherId: string) => Promise<void>;
  assignMonitor: (classId: string, sectionId: string, monitorId: string) => Promise<void>;
  createClass: (data: Omit<Class, 'id' | 'sections'>) => Promise<void>;
  addSection: (classId: string, data: { name: string; capacity: number }) => Promise<void>;
}

function applyClassFilters(
  list: Class[],
  filters: ClassFilters,
  schoolId: string | null
): Class[] {
  let results = list.filter((c) => matchesTenantScope(c, schoolId));

  if (filters.status && filters.status !== 'ALL') {
    results = results.filter((c) => c.status === filters.status);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    results = results.filter((c) => c.name.toLowerCase().includes(q));
  }

  return results;
}

export const useClassStore = create<ClassState>()(
  persist(
    (set, get) => ({
      allClasses: INITIAL_CLASSES,
      classes: INITIAL_CLASSES,
      isLoading: false,
      error: null,
      selectedClass: null,
      timetable: [],
      students: [],
      filters: {
        academicYear: '2023-2024',
        status: 'ALL',
        search: '',
      },

      fetchClasses: async () => {
        set({ isLoading: true, error: null });
        try {
          const { allClasses, filters } = get();
          const { schoolId } = getActiveTenantScope();
          const filtered = applyClassFilters(allClasses, filters, schoolId);
          set({ classes: filtered, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      fetchClassById: async (id: string) => {
        set({ isLoading: true, error: null });
        try {
          const found = get().allClasses.find((c) => c.id === id) || (await classService.getClassById(id));
          set({ selectedClass: found, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      fetchTimetable: async (classId, sectionId) => {
        set({ isLoading: true, error: null });
        try {
          const data = await classService.getTimetable(classId, sectionId);
          set({ timetable: data, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      fetchStudents: async (classId, sectionId) => {
        set({ isLoading: true, error: null });
        try {
          const data = await classService.getStudents(classId, sectionId);
          set({ students: data, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      setFilters: (newFilters) => {
        set((state) => ({ filters: { ...state.filters, ...newFilters } }));
        get().fetchClasses();
      },

      assignTeacher: async (classId, sectionId, teacherId) => {
        set({ isLoading: true });
        try {
          await classService.assignClassTeacher({
            classId,
            sectionId,
            teacherId,
            academicYear: get().filters.academicYear || '2023-2024',
          });
          set((state) => ({
            allClasses: state.allClasses.map((cls) =>
              cls.id === classId
                ? {
                    ...cls,
                    sections: cls.sections.map((sec) =>
                      sec.id === sectionId ? { ...sec, classTeacherId: teacherId } : sec
                    ),
                  }
                : cls
            ),
          }));
          await get().fetchClassById(classId);
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      assignMonitor: async (classId, sectionId, monitorId) => {
        set({ isLoading: true });
        try {
          await classService.assignClassMonitor({
            classId,
            sectionId,
            monitorId,
            academicYear: get().filters.academicYear || '2023-2024',
          });
          set((state) => ({
            allClasses: state.allClasses.map((cls) =>
              cls.id === classId
                ? {
                    ...cls,
                    sections: cls.sections.map((sec) =>
                      sec.id === sectionId ? { ...sec, classMonitorId: monitorId } : sec
                    ),
                  }
                : cls
            ),
          }));
          await get().fetchClassById(classId);
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      createClass: async (data) => {
        set({ isLoading: true, error: null });
        try {
          const { schoolId } = getActiveTenantScope();
          const newClass: Class = {
            ...data,
            id: `cls-${Date.now()}`,
            tenantId: data.tenantId || schoolId || 'tenant-1',
            sections: [],
          };
          set((state) => ({
            allClasses: [...state.allClasses, newClass],
          }));
          await get().fetchClasses();
          set({ isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      addSection: async (classId, data) => {
        set({ isLoading: true, error: null });
        try {
          const newSection = {
            ...data,
            id: `sec-${Date.now()}`,
            studentCount: 0,
          };
          set((state) => ({
            allClasses: state.allClasses.map((cls) =>
              cls.id === classId
                ? { ...cls, sections: [...cls.sections, newSection] }
                : cls
            ),
          }));
          await get().fetchClassById(classId);
          await get().fetchClasses();
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },
    }),
    {
      name: 'school-erp-classes',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.allClasses)) {
          return persistedState;
        }
        return {
          ...persistedState,
          allClasses:
            version < 2
              ? persistedState.allClasses.filter(
                  (c: any) => c.tenantId !== 'tenant-1' && c.tenantId !== 'tenant-2'
                )
              : persistedState.allClasses,
        };
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allClasses: state.allClasses,
      }),
    }
  )
);
