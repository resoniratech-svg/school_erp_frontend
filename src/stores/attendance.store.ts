import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { normalizeAcademicYear } from '@/stores/school.store';

export type AttendanceSession = 'MORNING' | 'EVENING';
export type SessionAttendanceStatus = 'PRESENT' | 'ABSENT';

export interface SessionStudentAttendanceRecord {
  id: string; // `${tenantId}::${academicYear}::${date}::${session}::${studentId}`
  tenantId: string;
  academicYear?: string;
  studentId: string;
  className: string;
  date: string; // YYYY-MM-DD
  session: AttendanceSession;
  status: SessionAttendanceStatus;
  updatedAt: string;
  updatedBy?: string;
}

interface AttendanceState {
  records: SessionStudentAttendanceRecord[];
  saveSessionAttendance: (params: {
    tenantId: string;
    academicYear?: string;
    className: string;
    date: string;
    session: AttendanceSession;
    updatedBy?: string;
    entries: Array<{
      studentId: string;
      status?: SessionAttendanceStatus;
    }>;
  }) => void;
}

export const useAttendanceStore = create<AttendanceState>()(
  persist(
    (set) => ({
      records: [],

      saveSessionAttendance: ({
        tenantId,
        academicYear,
        className,
        date,
        session,
        updatedBy,
        entries,
      }) => {
        const activeYear =
          normalizeAcademicYear(academicYear) ||
          getActiveTenantScope().academicYear;
        const now = new Date().toISOString();
        set((state) => {
          const next = [...state.records];

          for (const entry of entries) {
            const recordId = `${tenantId}::${activeYear}::${date}::${session}::${entry.studentId}`;
            const legacyId = `${tenantId}::${date}::${session}::${entry.studentId}`;
            const idx = next.findIndex(
              (r) => r.id === recordId || r.id === legacyId
            );

            if (!entry.status) {
              if (idx !== -1) {
                next.splice(idx, 1);
              }
              continue;
            }

            const record: SessionStudentAttendanceRecord = {
              id: recordId,
              tenantId,
              academicYear: activeYear,
              studentId: entry.studentId,
              className,
              date,
              session,
              status: entry.status,
              updatedAt: now,
              updatedBy,
            };

            if (idx !== -1) {
              next[idx] = record;
            } else {
              next.unshift(record);
            }
          }

          return { records: next };
        });
      },
    }),
    {
      name: 'school-erp-student-attendance',
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (version < 3) {
          return { records: [] };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);
