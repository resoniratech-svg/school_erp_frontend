import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { CreateLeavePayload, Leave, LeaveRole } from '@/types/leave';
import { leaveService } from '@/services/leave.service';
import { toast } from 'sonner';

interface LeaveState {
  myLeaves: Leave[];
  studentLeaves: Leave[];
  persistedStudentLeaves: Leave[];
  persistedTeacherLeaves: Leave[];
  teacherLeaves: Leave[];
  selectedLeave: Leave | null;
  isLoading: boolean;
  isSubmitting: boolean;

  // Actions
  fetchMyLeaves: () => Promise<void>;
  fetchStudentLeaves: () => Promise<void>;
  fetchTeacherLeaves: () => Promise<void>;
  setSelectedLeave: (leave: Leave | null) => void;
  applyLeave: (payload: CreateLeavePayload, role: LeaveRole) => Promise<boolean>;
  approveLeave: (leaveId: string) => Promise<void>;
  rejectLeave: (leaveId: string, reason: string) => Promise<void>;
}

export const useLeaveStore = create<LeaveState>()(
  persist(
    (set, get) => ({
      myLeaves: [],
      studentLeaves: [],
      persistedStudentLeaves: [],
      persistedTeacherLeaves: [],
      teacherLeaves: [],
      selectedLeave: null,
      isLoading: false,
      isSubmitting: false,

      setSelectedLeave: (leave) => set({ selectedLeave: leave }),

      fetchMyLeaves: async () => {
        set({ isLoading: true });
        try {
          const persisted = [
            ...get().persistedTeacherLeaves,
            ...get().persistedStudentLeaves,
          ];
          set({ myLeaves: persisted });
        } finally {
          set({ isLoading: false });
        }
      },

      fetchStudentLeaves: async () => {
        set({ isLoading: true });
        try {
          const persisted = get().persistedStudentLeaves;
          set({ studentLeaves: [...persisted] });
        } finally {
          set({ isLoading: false });
        }
      },

      fetchTeacherLeaves: async () => {
        set({ isLoading: true });
        try {
          const persisted = get().persistedTeacherLeaves;
          set({ teacherLeaves: [...persisted] });
        } finally {
          set({ isLoading: false });
        }
      },

      applyLeave: async (payload, role) => {
        set({ isSubmitting: true });
        try {
          const { academicYear } = getActiveTenantScope();
          const resolvedYear = payload.academicYear || academicYear;
          const now = new Date().toISOString();

          if (role === 'STUDENT') {
            const newLeave: Leave = {
              id: `SLV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              userId: payload.userId || payload.studentId || 'student',
              userName: payload.studentName || payload.userName || 'Student',
              role: 'STUDENT',
              tenantId: payload.tenantId,
              academicYear: resolvedYear,
              studentId: payload.studentId,
              studentName: payload.studentName || payload.userName,
              rollNo: payload.rollNo,
              className: payload.className,
              parentName: payload.parentName,
              fromDate: payload.fromDate.toISOString(),
              toDate: payload.toDate.toISOString(),
              reason: payload.reason,
              status: 'PENDING',
              createdAt: now,
              updatedAt: now,
            };

            set((state) => ({
              persistedStudentLeaves: [newLeave, ...state.persistedStudentLeaves],
              studentLeaves: [newLeave, ...state.persistedStudentLeaves],
              myLeaves: [newLeave, ...state.myLeaves],
            }));
            toast.success('Leave application submitted successfully');
            return true;
          }

          if (role === 'TEACHER') {
            const newLeave: Leave = {
              id: `TLV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              userId: payload.userId || 'teacher',
              userName: payload.userName || 'Teacher',
              role: 'TEACHER',
              tenantId: payload.tenantId,
              academicYear: resolvedYear,
              className: payload.className,
              fromDate: payload.fromDate.toISOString(),
              toDate: payload.toDate.toISOString(),
              reason: payload.reason,
              status: 'PENDING',
              createdAt: now,
              updatedAt: now,
            };

            set((state) => ({
              persistedTeacherLeaves: [newLeave, ...state.persistedTeacherLeaves],
              teacherLeaves: [newLeave, ...state.persistedTeacherLeaves],
              myLeaves: [newLeave, ...state.myLeaves],
            }));
            toast.success('Leave application submitted successfully');
            return true;
          }

          const newLeave = await leaveService.applyLeave(payload, role);
          set((state) => ({
            myLeaves: [newLeave, ...state.myLeaves],
          }));
          toast.success('Leave application submitted successfully');
          return true;
        } catch (error) {
          console.error(error);
          toast.error('Failed to submit leave application');
          return false;
        } finally {
          set({ isSubmitting: false });
        }
      },

      approveLeave: async (leaveId) => {
        const localStudentLeave = get().persistedStudentLeaves.find(
          (l) => l.id === leaveId
        );
        if (localStudentLeave) {
          const updated: Leave = {
            ...localStudentLeave,
            status: 'APPROVED',
            updatedAt: new Date().toISOString(),
          };
          set((state) => {
            const nextPersisted = state.persistedStudentLeaves.map((l) =>
              l.id === leaveId ? updated : l
            );
            return {
              persistedStudentLeaves: nextPersisted,
              studentLeaves: nextPersisted,
              myLeaves: state.myLeaves.map((l) => (l.id === leaveId ? updated : l)),
            };
          });
          toast.success('Leave approved');
          return;
        }

        const localTeacherLeave = get().persistedTeacherLeaves.find(
          (l) => l.id === leaveId
        );
        if (localTeacherLeave) {
          const updated: Leave = {
            ...localTeacherLeave,
            status: 'APPROVED',
            updatedAt: new Date().toISOString(),
          };
          set((state) => {
            const nextPersisted = state.persistedTeacherLeaves.map((l) =>
              l.id === leaveId ? updated : l
            );
            return {
              persistedTeacherLeaves: nextPersisted,
              teacherLeaves: nextPersisted,
              myLeaves: state.myLeaves.map((l) => (l.id === leaveId ? updated : l)),
            };
          });
          toast.success('Leave approved');
          return;
        }

        try {
          const updatedLeave = await leaveService.approveLeave(leaveId);
          set((state) => ({
            studentLeaves: state.studentLeaves.map((l) =>
              l.id === leaveId ? updatedLeave : l
            ),
            teacherLeaves: state.teacherLeaves.map((l) =>
              l.id === leaveId ? updatedLeave : l
            ),
            myLeaves: state.myLeaves.map((l) =>
              l.id === leaveId ? updatedLeave : l
            ),
          }));
          toast.success('Leave approved');
        } catch (error) {
          toast.error('Failed to approve leave');
        }
      },

      rejectLeave: async (leaveId, reason) => {
        const localStudentLeave = get().persistedStudentLeaves.find(
          (l) => l.id === leaveId
        );
        if (localStudentLeave) {
          const updated: Leave = {
            ...localStudentLeave,
            status: 'REJECTED',
            rejectionReason: reason,
            updatedAt: new Date().toISOString(),
          };
          set((state) => {
            const nextPersisted = state.persistedStudentLeaves.map((l) =>
              l.id === leaveId ? updated : l
            );
            return {
              persistedStudentLeaves: nextPersisted,
              studentLeaves: nextPersisted,
              myLeaves: state.myLeaves.map((l) => (l.id === leaveId ? updated : l)),
            };
          });
          toast.success('Leave rejected');
          return;
        }

        const localTeacherLeave = get().persistedTeacherLeaves.find(
          (l) => l.id === leaveId
        );
        if (localTeacherLeave) {
          const updated: Leave = {
            ...localTeacherLeave,
            status: 'REJECTED',
            rejectionReason: reason,
            updatedAt: new Date().toISOString(),
          };
          set((state) => {
            const nextPersisted = state.persistedTeacherLeaves.map((l) =>
              l.id === leaveId ? updated : l
            );
            return {
              persistedTeacherLeaves: nextPersisted,
              teacherLeaves: nextPersisted,
              myLeaves: state.myLeaves.map((l) => (l.id === leaveId ? updated : l)),
            };
          });
          toast.success('Leave rejected');
          return;
        }

        try {
          const updatedLeave = await leaveService.rejectLeave(leaveId, reason);
          set((state) => ({
            studentLeaves: state.studentLeaves.map((l) =>
              l.id === leaveId ? updatedLeave : l
            ),
            teacherLeaves: state.teacherLeaves.map((l) =>
              l.id === leaveId ? updatedLeave : l
            ),
            myLeaves: state.myLeaves.map((l) =>
              l.id === leaveId ? updatedLeave : l
            ),
          }));
          toast.success('Leave rejected');
        } catch (error) {
          toast.error('Failed to reject leave');
        }
      },
    }),
    {
      name: 'school-erp-leaves',
      version: 3,
      migrate: (persistedState: any, version: number) => {
        if (version < 3) {
          return {
            persistedStudentLeaves: [],
            persistedTeacherLeaves: [],
          };
        }
        return persistedState;
      },
      partialize: (state) => ({
        persistedStudentLeaves: state.persistedStudentLeaves,
        persistedTeacherLeaves: state.persistedTeacherLeaves,
      }),
      storage: createJSONStorage(() => localStorage),
    }
  )
);
