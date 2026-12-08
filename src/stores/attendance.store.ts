import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type AttendanceSession = 'MORNING' | 'EVENING';
export type SessionAttendanceStatus = 'PRESENT' | 'ABSENT';

export interface SessionStudentAttendanceRecord {
  id: string; // `${tenantId}::${date}::${session}::${studentId}`
  tenantId: string;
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
        className,
        date,
        session,
        updatedBy,
        entries,
      }) => {
        const now = new Date().toISOString();
        set((state) => {
          const next = [...state.records];

          for (const entry of entries) {
            const recordId = `${tenantId}::${date}::${session}::${entry.studentId}`;
            const idx = next.findIndex((r) => r.id === recordId);

            if (!entry.status) {
              if (idx !== -1) {
                next.splice(idx, 1);
              }
              continue;
            }

            const record: SessionStudentAttendanceRecord = {
              id: recordId,
              tenantId,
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
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.records)) {
          return { records: [] };
        }
        if (version >= 2) {
          return persistedState;
        }
        const migrated: SessionStudentAttendanceRecord[] = [];
        for (const old of persistedState.records) {
          if (!old?.tenantId || !old?.studentId || !old?.date) continue;
          const now = old.updatedAt || new Date().toISOString();
          if (old.morning === 'PRESENT' || old.morning === 'ABSENT') {
            migrated.push({
              id: `${old.tenantId}::${old.date}::MORNING::${old.studentId}`,
              tenantId: old.tenantId,
              studentId: old.studentId,
              className: old.className || '',
              date: old.date,
              session: 'MORNING',
              status: old.morning,
              updatedAt: now,
              updatedBy: old.updatedBy,
            });
          }
          if (old.evening === 'PRESENT' || old.evening === 'ABSENT') {
            migrated.push({
              id: `${old.tenantId}::${old.date}::EVENING::${old.studentId}`,
              tenantId: old.tenantId,
              studentId: old.studentId,
              className: old.className || '',
              date: old.date,
              session: 'EVENING',
              status: old.evening,
              updatedAt: now,
              updatedBy: old.updatedBy,
            });
          }
        }
        return { ...persistedState, records: migrated };
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);
