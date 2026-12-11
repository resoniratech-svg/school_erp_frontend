import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  FeeStructure,
  ClassFeeSummary,
  StudentFeeStatus,
  StudentFeeOverride,
} from '@/types/fee.types';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';

export interface PaymentRecord {
  id: string;
  tenantId?: string;
  academicYear?: string;
  studentId?: string;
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
  cardReference?: string;
  paidByRole?: 'SCHOOL_ADMIN' | 'PARENT';
  collectedBy?: string;
  balanceAfterPayment?: number;
}

export function resolveStudentEffectiveFee(
  classBaseFee: number,
  override?: StudentFeeOverride | null
): {
  baseFee: number;
  discountAmount: number;
  totalFee: number;
} {
  if (!override || override.mode === 'NONE') {
    return {
      baseFee: classBaseFee,
      discountAmount: 0,
      totalFee: classBaseFee,
    };
  }

  const effectiveBase = classBaseFee > 0 ? classBaseFee : override.baseFee || 0;

  if (override.mode === 'CUSTOM') {
    const customTotal = Math.max(0, override.totalFee);
    const diff = effectiveBase > customTotal ? effectiveBase - customTotal : 0;
    return {
      baseFee: effectiveBase,
      discountAmount: diff,
      totalFee: customTotal,
    };
  }

  if (override.mode === 'PERCENT') {
    const pct = Math.min(100, Math.max(0, override.discountValue || 0));
    const discountAmount = Math.round((effectiveBase * pct) / 100);
    return {
      baseFee: effectiveBase,
      discountAmount,
      totalFee: Math.max(0, effectiveBase - discountAmount),
    };
  }

  // mode === 'AMOUNT'
  const rawDiscount = Math.max(0, override.discountValue || 0);
  const discountAmount =
    effectiveBase > 0 ? Math.min(effectiveBase, rawDiscount) : rawDiscount;
  return {
    baseFee: effectiveBase,
    discountAmount,
    totalFee: Math.max(0, effectiveBase - discountAmount),
  };
}

export interface FeeItemBalance {
  label: string;
  configuredAmount: number;
  paidAmount: number;
  remainingAmount: number;
}

export function computeFeeItemBalances(
  items: { label: string; amount: number }[],
  payments: PaymentRecord[],
  netTotalFee: number,
  totalPaidOverall?: number
): FeeItemBalance[] {
  if (items.length === 0) return [];

  const successPayments = payments.filter((p) => p.status === 'Success');
  const labelMap = new Map<string, number>();
  items.forEach((item, idx) => {
    const key = item.label.trim().toLowerCase();
    if (!labelMap.has(key)) {
      labelMap.set(key, idx);
    }
  });

  const remaining = items.map((item) => Math.max(0, item.amount || 0));
  let unallocatedPool = 0;

  // 1. Apply direct payments matching each fee item name
  let matchedPaidTotal = 0;
  for (const p of successPayments) {
    const amt = Math.max(0, p.amount || 0);
    matchedPaidTotal += amt;
    const idx = labelMap.get((p.type || '').trim().toLowerCase());
    if (idx !== undefined) {
      const deduct = Math.min(remaining[idx], amt);
      remaining[idx] -= deduct;
      if (amt > deduct) {
        unallocatedPool += amt - deduct;
      }
    } else {
      unallocatedPool += amt;
    }
  }

  // 2. Include any student discount or legacy paidAmount differences in unallocatedPool
  const rawConfiguredSum = items.reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0);
  const discountDiff =
    rawConfiguredSum > netTotalFee ? rawConfiguredSum - Math.max(0, netTotalFee) : 0;
  const legacyPaidExtra =
    totalPaidOverall !== undefined && totalPaidOverall > matchedPaidTotal
      ? totalPaidOverall - matchedPaidTotal
      : 0;

  unallocatedPool += discountDiff + legacyPaidExtra;

  // 3. Waterfall unallocated payments & discounts across remaining balances
  for (let i = 0; i < remaining.length && unallocatedPool > 0; i++) {
    const deduct = Math.min(remaining[i], unallocatedPool);
    remaining[i] -= deduct;
    unallocatedPool -= deduct;
  }

  return items.map((item, idx) => {
    const configured = Math.max(0, item.amount || 0);
    const rem = Math.max(0, remaining[idx]);
    return {
      label: item.label,
      configuredAmount: configured,
      paidAmount: Math.max(0, configured - rem),
      remainingAmount: rem,
    };
  });
}

const INITIAL_STRUCTURES: FeeStructure[] = [];
const INITIAL_SUMMARIES: ClassFeeSummary[] = [];
const INITIAL_STUDENT_FEES: StudentFeeStatus[] = [];
const INITIAL_PAYMENTS: PaymentRecord[] = [];
const INITIAL_OVERRIDES: StudentFeeOverride[] = [];

interface FeeState {
  allStructures: FeeStructure[];
  allSummaries: ClassFeeSummary[];
  allStudentFees: StudentFeeStatus[];
  allPayments: PaymentRecord[];
  studentFeeOverrides: StudentFeeOverride[];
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
  updateStructure: (id: string, updates: Partial<FeeStructure>) => Promise<void>;
  deleteStructure: (id: string) => void;
  renameClassForTenant: (
    schoolId: string | null,
    matchKeys: string[],
    newClassName: string
  ) => void;
  setStudentFeeOverride: (override: Omit<StudentFeeOverride, 'updatedAt'>) => void;
  clearStudentFeeOverride: (studentId: string) => void;
  collectPayment: (
    payment: Omit<PaymentRecord, 'id' | 'status'> & { status?: PaymentRecord['status'] }
  ) => PaymentRecord;
}

export const useFeeStore = create<FeeState>()(
  persist(
    (set, get) => ({
      allStructures: INITIAL_STRUCTURES,
      allSummaries: INITIAL_SUMMARIES,
      allStudentFees: INITIAL_STUDENT_FEES,
      allPayments: INITIAL_PAYMENTS,
      studentFeeOverrides: INITIAL_OVERRIDES,
      structures: INITIAL_STRUCTURES,
      summaries: INITIAL_SUMMARIES,
      studentFees: INITIAL_STUDENT_FEES,
      payments: INITIAL_PAYMENTS,
      isLoading: false,
      error: null,

      fetchStructures: async () => {
        const { schoolId } = getActiveTenantScope();
        const filtered = get().allStructures.filter((s) =>
          matchesTenantScope(s, schoolId)
        );
        set({ structures: filtered, isLoading: false, error: null });
      },

      fetchSummaries: async () => {
        const { schoolId } = getActiveTenantScope();
        const filteredSummaries = get().allSummaries.filter((s) =>
          matchesTenantScope(s, schoolId)
        );
        const filteredPayments = get().allPayments.filter((p) =>
          matchesTenantScope(p, schoolId)
        );
        set({
          summaries: filteredSummaries,
          payments: filteredPayments,
          isLoading: false,
          error: null,
        });
      },

      fetchStudentFees: async (classId?: string) => {
        const { schoolId } = getActiveTenantScope();
        let filtered = get().allStudentFees.filter((s) =>
          matchesTenantScope(s, schoolId)
        );
        if (classId && classId !== 'all') {
          filtered = filtered.filter((s) => s.classId === classId);
        }
        const filteredPayments = get().allPayments.filter((p) =>
          matchesTenantScope(p, schoolId)
        );
        set({
          studentFees: filtered,
          payments: filteredPayments,
          isLoading: false,
          error: null,
        });
      },

      addStructure: async (structure: Partial<FeeStructure>) => {
        const { schoolId } = getActiveTenantScope();
        const newStructure: FeeStructure = {
          id: `fee-${Date.now()}`,
          tenantId: structure.tenantId || schoolId || 'tenant-1',
          classId: structure.classId || `cls-${Date.now()}`,
          className: structure.className || 'Class',
          academicYear: structure.academicYear || '2026-27',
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

      updateStructure: async (id: string, updates: Partial<FeeStructure>) => {
        const { schoolId } = getActiveTenantScope();
        set((state) => {
          const updated = state.allStructures.map((s) =>
            s.id === id
              ? {
                  ...s,
                  ...updates,
                  updatedAt: new Date().toISOString(),
                }
              : s
          );
          return {
            allStructures: updated,
            structures: updated.filter((s) => matchesTenantScope(s, schoolId)),
            isLoading: false,
          };
        });
      },

      deleteStructure: (id: string) => {
        const { schoolId } = getActiveTenantScope();
        set((state) => {
          const updated = state.allStructures.filter((s) => s.id !== id);
          return {
            allStructures: updated,
            structures: updated.filter((s) => matchesTenantScope(s, schoolId)),
          };
        });
      },

      renameClassForTenant: (schoolId, matchKeys, newClassName) => {
        const keySet = new Set(matchKeys.map((k) => k.trim().toLowerCase()));
        const normalizeCls = (value?: string | null) => {
          const trimmed = (value || '').trim();
          const m = trimmed.match(/^(?:class\s*|cls-?)?(\d+)(?:\b|[-_\s]|$)/i);
          return m ? `class-${m[1]}` : trimmed.toLowerCase();
        };
        set((state) => {
          const matchesTarget = (rawClass?: string | null) =>
            keySet.has(normalizeCls(rawClass));

          const nextStructures = state.allStructures.map((s) =>
            matchesTenantScope(s, schoolId) && matchesTarget(s.className || s.classId)
              ? { ...s, className: newClassName }
              : s
          );
          const nextSummaries = state.allSummaries.map((s) =>
            matchesTenantScope(s, schoolId) && matchesTarget(s.className || s.classId)
              ? { ...s, className: newClassName }
              : s
          );
          const nextStudentFees = state.allStudentFees.map((s) =>
            matchesTenantScope(s, schoolId) && matchesTarget(s.className || s.classId)
              ? { ...s, className: newClassName }
              : s
          );
          const nextPayments = state.allPayments.map((p) =>
            matchesTenantScope(p, schoolId) && matchesTarget(p.class)
              ? { ...p, class: newClassName }
              : p
          );
          const activeId = getActiveTenantScope().schoolId;
          return {
            allStructures: nextStructures,
            structures: nextStructures.filter((s) => matchesTenantScope(s, activeId)),
            allSummaries: nextSummaries,
            summaries: nextSummaries.filter((s) => matchesTenantScope(s, activeId)),
            allStudentFees: nextStudentFees,
            studentFees: nextStudentFees.filter((s) => matchesTenantScope(s, activeId)),
            allPayments: nextPayments,
            payments: nextPayments.filter((p) => matchesTenantScope(p, activeId)),
          };
        });
      },

      setStudentFeeOverride: (overrideInput) => {
        const { schoolId, academicYear } = getActiveTenantScope();
        const resolvedYear = overrideInput.academicYear || academicYear;
        const nextRecord: StudentFeeOverride = {
          ...overrideInput,
          academicYear: resolvedYear,
          tenantId: overrideInput.tenantId || schoolId || undefined,
          updatedAt: new Date().toISOString(),
        };
        set((state) => {
          const filtered = state.studentFeeOverrides.filter(
            (o) =>
              !(
                o.studentId === nextRecord.studentId &&
                (o.academicYear || resolvedYear) === resolvedYear
              )
          );
          return {
            studentFeeOverrides: [nextRecord, ...filtered],
          };
        });
      },

      clearStudentFeeOverride: (studentId: string) => {
        const { academicYear } = getActiveTenantScope();
        set((state) => ({
          studentFeeOverrides: state.studentFeeOverrides.filter(
            (o) =>
              !(
                o.studentId === studentId &&
                (!o.academicYear || o.academicYear === academicYear)
              )
          ),
        }));
      },

      collectPayment: (payment) => {
        const { schoolId, academicYear } = getActiveTenantScope();
        const existingCount = get().allPayments.length;
        const newId = `RCP-${new Date().getFullYear()}-${String(existingCount + 1).padStart(3, '0')}`;
        const newStatus = payment.status || 'Success';
        const newPayment: PaymentRecord = {
          ...payment,
          academicYear: payment.academicYear || academicYear,
          id: newId,
          tenantId: payment.tenantId || schoolId || undefined,
          status: newStatus,
        };
        set((state) => {
          const updatedPayments = [newPayment, ...state.allPayments];
          return {
            allPayments: updatedPayments,
            payments: updatedPayments.filter((p) => matchesTenantScope(p, schoolId)),
          };
        });
        return newPayment;
      },
    }),
    {
      name: 'school-erp-fees',
      version: 4,
      migrate: (persistedState: any, version: number) => {
        if (version < 4) {
          return {
            allStructures: [],
            allSummaries: [],
            allStudentFees: [],
            allPayments: [],
            studentFeeOverrides: [],
          };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allStructures: state.allStructures,
        allSummaries: state.allSummaries,
        allStudentFees: state.allStudentFees,
        allPayments: state.allPayments,
        studentFeeOverrides: state.studentFeeOverrides,
      }),
    }
  )
);
