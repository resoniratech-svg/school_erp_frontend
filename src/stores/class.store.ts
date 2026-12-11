import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Class, ClassFilters, TimetableEntry, Student } from '@/types/class.types';
import { classService } from '@/services/class.service';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import {
  DEFAULT_ACADEMIC_YEAR,
  matchesAcademicYearScope,
  matchesTenantScope,
  normalizeAcademicYear,
} from '@/stores/school.store';

const INITIAL_CLASSES: Class[] = [];

export const STANDARD_CLASS_OPTIONS = [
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

export function normalizeSchoolClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*|cls-?)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export function getClassScopeKey(
  schoolId: string | null,
  academicYear?: string | null
): string {
  const year = normalizeAcademicYear(academicYear) || DEFAULT_ACADEMIC_YEAR;
  return `${schoolId || 'global'}::${year}`;
}

export interface EffectiveSchoolClassItem {
  key: string;
  name: string;
  originalName: string;
  academicYear: string;
  isStandard: boolean;
  customId?: string;
  status: string;
  aliases: string[];
}

/**
 * Resolves the active school's live classes for a given Academic Year
 * from classes created in Academic Classes.
 */
export function buildEffectiveSchoolClassItems(params: {
  schoolId: string | null;
  academicYear?: string | null;
  allClasses: Class[];
  standardClassOverrides: Record<string, Record<string, string>>;
  hiddenStandardClasses: Record<string, string[]>;
}): EffectiveSchoolClassItem[] {
  const { schoolId, academicYear, allClasses } = params;
  const activeYear = normalizeAcademicYear(academicYear) || DEFAULT_ACADEMIC_YEAR;

  const items: EffectiveSchoolClassItem[] = [];
  const seenKeys = new Set<string>();

  const schoolClasses = allClasses.filter(
    (c) =>
      matchesTenantScope(c, schoolId) &&
      matchesAcademicYearScope(c, activeYear)
  );
  for (const cls of schoolClasses) {
    const key = normalizeSchoolClassKey(cls.name);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    items.push({
      key,
      name: cls.name,
      originalName: cls.name,
      academicYear: normalizeAcademicYear(cls.academicYear) || activeYear,
      isStandard: false,
      customId: cls.id,
      status: cls.status || 'ACTIVE',
      aliases: [key],
    });
  }

  return items;
}

export function matchesEffectiveClass(
  recordClass: string | undefined | null,
  targetClassOrItem: string | EffectiveSchoolClassItem,
  allItems?: EffectiveSchoolClassItem[]
): boolean {
  const recKey = normalizeSchoolClassKey(recordClass);
  if (!recKey) return false;

  if (typeof targetClassOrItem !== 'string') {
    return targetClassOrItem.aliases.includes(recKey);
  }

  const targetKey = normalizeSchoolClassKey(targetClassOrItem);
  if (recKey === targetKey) return true;

  if (allItems) {
    const matchedItem = allItems.find(
      (item) =>
        item.name.trim().toLowerCase() === targetClassOrItem.trim().toLowerCase() ||
        item.originalName.trim().toLowerCase() === targetClassOrItem.trim().toLowerCase() ||
        item.aliases.includes(targetKey)
    );
    if (matchedItem) {
      return matchedItem.aliases.includes(recKey);
    }
  }
  return false;
}

export function resolveEffectiveClassName(
  rawClass: string | undefined | null,
  allItems: EffectiveSchoolClassItem[]
): string {
  const trimmed = (rawClass || '').trim();
  if (!trimmed) return '';
  const key = normalizeSchoolClassKey(trimmed);
  const lower = trimmed.toLowerCase();
  const matchedItem = allItems.find(
    (item) =>
      item.name.trim().toLowerCase() === lower ||
      item.originalName.trim().toLowerCase() === lower ||
      item.aliases.includes(key)
  );
  return matchedItem ? matchedItem.name : trimmed;
}

interface ClassState {
  allClasses: Class[];
  classes: Class[];
  standardClassOverrides: Record<string, Record<string, string>>;
  hiddenStandardClasses: Record<string, string[]>;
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
  renameClass: (params: {
    schoolId: string | null;
    academicYear?: string | null;
    key: string;
    newName: string;
    customId?: string;
  }) => void;
  deleteClass: (params: {
    schoolId: string | null;
    academicYear?: string | null;
    key: string;
    customId?: string;
  }) => void;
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
      standardClassOverrides: {},
      hiddenStandardClasses: {},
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
          const { schoolId, academicYear: activeYear } = getActiveTenantScope();
          const normalizedYear =
            normalizeAcademicYear(data.academicYear) || activeYear;
          const newClass: Class = {
            ...data,
            academicYear: normalizedYear,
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

      renameClass: ({ schoolId, academicYear, key, newName, customId }) => {
        const cleanName = newName.trim();
        if (!cleanName) return;
        const activeYear =
          normalizeAcademicYear(academicYear) ||
          getActiveTenantScope().academicYear ||
          DEFAULT_ACADEMIC_YEAR;
        const yearScopeKey = getClassScopeKey(schoolId, activeYear);
        const legacyScopeKey = schoolId || 'global';

        if (customId) {
          set((state) => {
            const updatedAll = state.allClasses.map((cls) =>
              cls.id === customId ? { ...cls, name: cleanName } : cls
            );
            return {
              allClasses: updatedAll,
              classes: applyClassFilters(updatedAll, state.filters, schoolId),
            };
          });
          return;
        }

        set((state) => {
          const baseOverrides =
            activeYear === DEFAULT_ACADEMIC_YEAR
              ? {
                  ...(state.standardClassOverrides[legacyScopeKey] || {}),
                  ...(state.standardClassOverrides[yearScopeKey] || {}),
                }
              : state.standardClassOverrides[yearScopeKey] || {};
          return {
            standardClassOverrides: {
              ...state.standardClassOverrides,
              [yearScopeKey]: {
                ...baseOverrides,
                [key]: cleanName,
              },
            },
          };
        });
      },

      deleteClass: ({ schoolId, academicYear, key, customId }) => {
        const activeYear =
          normalizeAcademicYear(academicYear) ||
          getActiveTenantScope().academicYear ||
          DEFAULT_ACADEMIC_YEAR;
        const yearScopeKey = getClassScopeKey(schoolId, activeYear);
        const legacyScopeKey = schoolId || 'global';

        if (customId) {
          set((state) => {
            const updatedAll = state.allClasses.filter((cls) => cls.id !== customId);
            return {
              allClasses: updatedAll,
              classes: applyClassFilters(updatedAll, state.filters, schoolId),
            };
          });
          return;
        }

        set((state) => {
          const prevHidden =
            state.hiddenStandardClasses[yearScopeKey] !== undefined
              ? state.hiddenStandardClasses[yearScopeKey]
              : activeYear === DEFAULT_ACADEMIC_YEAR
                ? state.hiddenStandardClasses[legacyScopeKey] || []
                : [];
          const baseOverrides =
            activeYear === DEFAULT_ACADEMIC_YEAR
              ? {
                  ...(state.standardClassOverrides[legacyScopeKey] || {}),
                  ...(state.standardClassOverrides[yearScopeKey] || {}),
                }
              : { ...(state.standardClassOverrides[yearScopeKey] || {}) };
          delete baseOverrides[key];
          return {
            hiddenStandardClasses: {
              ...state.hiddenStandardClasses,
              [yearScopeKey]: prevHidden.includes(key) ? prevHidden : [...prevHidden, key],
            },
            standardClassOverrides: {
              ...state.standardClassOverrides,
              [yearScopeKey]: baseOverrides,
            },
          };
        });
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
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (version < 3) {
          return {
            allClasses: [],
            standardClassOverrides: {},
            hiddenStandardClasses: {},
          };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allClasses: state.allClasses,
        standardClassOverrides: state.standardClassOverrides,
        hiddenStandardClasses: state.hiddenStandardClasses,
      }),
    }
  )
);
