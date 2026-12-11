import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { normalizeAcademicYear } from '@/stores/school.store';

export const TIMETABLE_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const DEFAULT_TIME_SLOTS = [
  '09:00 - 10:00',
  '10:00 - 11:00',
  '11:00 - 11:15',
  '11:15 - 12:15',
  '12:15 - 01:00',
];

export type TimetableSlotType = 'CLASS' | 'BREAK' | 'FREE';

export interface TimetableCell {
  type: TimetableSlotType;
  subject: string;
  room?: string;
  teacherName?: string;
}

export interface ClassTimetable {
  id: string; // `${tenantId}::${academicYear}::${normalizedClassKey}`
  tenantId: string;
  academicYear?: string;
  className: string;
  timeSlots: string[];
  grid: Record<string, Record<string, TimetableCell>>;
  updatedAt: string;
  updatedBy?: string;
}

export function normalizeTimetableClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export function createDefaultTimetableGrid(
  timeSlots: string[] = DEFAULT_TIME_SLOTS
): Record<string, Record<string, TimetableCell>> {
  const grid: Record<string, Record<string, TimetableCell>> = {};
  for (const day of TIMETABLE_DAYS) {
    grid[day] = {};
    for (const slot of timeSlots) {
      if (slot === '11:00 - 11:15') {
        grid[day][slot] = { type: 'BREAK', subject: 'Break Time' };
      } else {
        grid[day][slot] = { type: 'FREE', subject: 'Free Period' };
      }
    }
  }
  return grid;
}

interface TimetableState {
  timetables: ClassTimetable[];
  saveClassTimetable: (params: {
    tenantId: string;
    academicYear?: string;
    className: string;
    timeSlots: string[];
    grid: Record<string, Record<string, TimetableCell>>;
    updatedBy?: string;
  }) => void;
}

export const useTimetableStore = create<TimetableState>()(
  persist(
    (set) => ({
      timetables: [],

      saveClassTimetable: ({
        tenantId,
        academicYear,
        className,
        timeSlots,
        grid,
        updatedBy,
      }) => {
        const activeYear =
          normalizeAcademicYear(academicYear) ||
          getActiveTenantScope().academicYear;
        const classKey = normalizeTimetableClassKey(className);
        const id = `${tenantId}::${activeYear}::${classKey}`;
        const now = new Date().toISOString();

        set((state) => {
          const next = [...state.timetables];
          const idx = next.findIndex((t) => t.id === id);
          const updated: ClassTimetable = {
            id,
            tenantId,
            academicYear: activeYear,
            className,
            timeSlots: [...timeSlots],
            grid,
            updatedAt: now,
            updatedBy,
          };
          if (idx !== -1) {
            next[idx] = updated;
          } else {
            next.unshift(updated);
          }
          return { timetables: next };
        });
      },
    }),
    {
      name: 'school-erp-timetables',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (version < 2) {
          return { timetables: [] };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);
