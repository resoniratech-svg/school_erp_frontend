import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type TeacherAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE';

export interface TeacherAttendanceRecord {
  id: string; // `${tenantId}::${date}::${teacherId}`
  tenantId: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  status: TeacherAttendanceStatus;
  updatedAt: string;
  updatedBy?: string;
}

interface TeacherAttendanceState {
  records: TeacherAttendanceRecord[];
  saveTeacherAttendance: (params: {
    tenantId: string;
    date: string;
    updatedBy?: string;
    entries: Array<{
      teacherId: string;
      status?: TeacherAttendanceStatus;
    }>;
  }) => void;
}

export const useTeacherAttendanceStore = create<TeacherAttendanceState>()(
  persist(
    (set) => ({
      records: [],

      saveTeacherAttendance: ({ tenantId, date, updatedBy, entries }) => {
        const now = new Date().toISOString();
        set((state) => {
          const next = [...state.records];

          for (const entry of entries) {
            const recordId = `${tenantId}::${date}::${entry.teacherId}`;
            const idx = next.findIndex((r) => r.id === recordId);

            if (!entry.status) {
              if (idx !== -1) {
                next.splice(idx, 1);
              }
              continue;
            }

            const record: TeacherAttendanceRecord = {
              id: recordId,
              tenantId,
              teacherId: entry.teacherId,
              date,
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
      name: 'school-erp-teacher-attendance',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (version < 2) {
          return { records: [] };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);
