import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { FeeStructure, ClassFeeSummary, StudentFeeStatus } from '@/types/fee.types';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';

export interface PaymentRecord {
  id: string;
  tenantId?: string;
  student: string;
  admissionNumber: string;
  class: string;
  type: string;
  amount: number;
  date: string;
  mode: string;
  status: 'Success' | 'Pending' | 'Failed';
  utrNumber?: string;
  chequeNumber?: string;
  bankName?: string;
}

const INITIAL_STRUCTURES: FeeStructure[] = [];

const INITIAL_SUMMARIES: ClassFeeSummary[] = [];

const INITIAL_STUDENT_FEES: StudentFeeStatus[] = [];

const INITIAL_PAYMENTS: PaymentRecord[] = [];

interface FeeState {
  allStructures: FeeStructure[];
  allSummaries: ClassFeeSummary[];
  allStudentFees: StudentFeeStatus[];
  allPayments: PaymentRecord[];
  structures: FeeStructure[];
  summaries: ClassFeeSummary[];
  studentFees: StudentFeeStatus[];
  payments: PaymentRecord[];
  isLoading: boolean;
  error: string | null;

  fetchStructures: () => Promise<void>;
  fetchSummaries: () => Promise<void>;
  fetchStudentFees: (classId?: string) => Promise<void>;
  addStructure: (structure: Partial<FeeStructure>) => Promise<void>;
  collectPayment: (payment: Omit<PaymentRecord, 'id' | 'status'> & { status?: PaymentRecord['status'] }) => void;
}

export const useFeeStore = create<FeeState>()(
  persist(
    (set, get) => ({
      allStructures: INITIAL_STRUCTURES,
      allSummaries: INITIAL_SUMMARIES,
      allStudentFees: INITIAL_STUDENT_FEES,
      allPayments: INITIAL_PAYMENTS,
      structures: INITIAL_STRUCTURES,
      summaries: INITIAL_SUMMARIES,
      studentFees: INITIAL_STUDENT_FEES,
      payments: INITIAL_PAYMENTS,
      isLoading: false,
      error: null,

      fetchStructures: async () => {
        const { schoolId } = getActiveTenantScope();
        const filtered = get().allStructures.filter((s) => matchesTenantScope(s, schoolId));
        set({ structures: filtered, isLoading: false, error: null });
      },

      fetchSummaries: async () => {
        const { schoolId } = getActiveTenantScope();
        const filteredSummaries = get().allSummaries.filter((s) => matchesTenantScope(s, schoolId));
        const filteredPayments = get().allPayments.filter((p) => matchesTenantScope(p, schoolId));
        set({ summaries: filteredSummaries, payments: filteredPayments, isLoading: false, error: null });
      },

      fetchStudentFees: async (classId?: string) => {
        const { schoolId } = getActiveTenantScope();
        let filtered = get().allStudentFees.filter((s) => matchesTenantScope(s, schoolId));
        if (classId && classId !== 'all') {
          filtered = filtered.filter((s) => s.classId === classId);
        }
        const filteredPayments = get().allPayments.filter((p) => matchesTenantScope(p, schoolId));
        set({ studentFees: filtered, payments: filteredPayments, isLoading: false, error: null });
      },

      addStructure: async (structure: Partial<FeeStructure>) => {
        const { schoolId } = getActiveTenantScope();
        const newStructure: FeeStructure = {
          id: `fee-${Date.now()}`,
          tenantId: structure.tenantId || schoolId || 'tenant-1',
          classId: structure.classId || `cls-${Date.now()}`,
          className: structure.className || 'Class',
          academicYear: structure.academicYear || '2025-26',
          categories: structure.categories || [],
          totalAmount: structure.totalAmount || 0,
          updatedAt: new Date().toISOString(),
        };
        set((state) => {
          const updated = [newStructure, ...state.allStructures];
          return {
            allStructures: updated,
            structures: updated.filter((s) => matchesTenantScope(s, schoolId)),
            isLoading: false,
          };
        });
      },

      collectPayment: (payment) => {
        const { schoolId } = getActiveTenantScope();
        set((state) => {
          const newId = `RCP-2024-${String(state.allPayments.length + 1).padStart(3, '0')}`;
          const newStatus = payment.status || 'Success';
          const newPayment: PaymentRecord = {
            ...payment,
            id: newId,
            tenantId: payment.tenantId || schoolId || 'tenant-1',
            status: newStatus,
          };
          const updatedPayments = [newPayment, ...state.allPayments];
          return {
            allPayments: updatedPayments,
            payments: updatedPayments.filter((p) => matchesTenantScope(p, schoolId)),
          };
        });
      },
    }),
    {
      name: 'school-erp-fees',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState) return persistedState;
        const filterDemo = (arr: any[]) =>
          Array.isArray(arr)
            ? version < 2
              ? arr.filter((x) => x.tenantId !== 'tenant-1' && x.tenantId !== 'tenant-2')
              : arr
            : [];
        return {
          ...persistedState,
          allStructures: filterDemo(persistedState.allStructures),
          allSummaries: filterDemo(persistedState.allSummaries),
          allStudentFees: filterDemo(persistedState.allStudentFees),
          allPayments: filterDemo(persistedState.allPayments),
        };
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allStructures: state.allStructures,
        allSummaries: state.allSummaries,
        allStudentFees: state.allStudentFees,
        allPayments: state.allPayments,
      }),
    }
  )
);
