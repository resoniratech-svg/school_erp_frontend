'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  Download,
  ChevronLeft,
  Layers,
  Users,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Percent,
  Tag,
  RotateCcw,
  Receipt,
  Printer,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { PaymentRecord, resolveStudentEffectiveFee, useFeeStore } from '@/stores/fee.store';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useStudentStore } from '@/stores/student.store';
import { useClassStore } from '@/stores/class.store';
import { TEACHER_CLASS_OPTIONS } from '@/stores/teacher.store';
import { matchesTenantScope } from '@/stores/school.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import {
  FeeCategory,
  StudentFeeDiscountMode,
  StudentFeeOverride,
} from '@/types/fee.types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type ComputedFeeStatus = 'Paid' | 'Partial' | 'Unpaid' | 'Not Set';

interface StudentFeeRow {
  studentId: string;
  rollNo: string;
  admissionNo: string;
  studentName: string;
  className: string;
  baseFee: number;
  discountAmount: number;
  totalFee: number;
  paidAmount: number;
  balanceAmount: number;
  status: ComputedFeeStatus;
  override: StudentFeeOverride | null;
  payments: PaymentRecord[];
}

function formatPaymentReference(payment: PaymentRecord): string {
  if (
    (payment.mode === 'PhonePe' ||
      payment.mode === 'Google Pay' ||
      payment.mode === 'Online') &&
    payment.utrNumber
  ) {
    return `UTR: ${payment.utrNumber}`;
  }
  if (payment.mode === 'Cheque' && payment.chequeNumber) {
    return `CHQ: ${payment.chequeNumber}${payment.bankName ? ` (${payment.bankName})` : ''}`;
  }
  if (
    (payment.mode === 'Credit Card' || payment.mode === 'Debit Card') &&
    payment.cardReference
  ) {
    return `REF: ${payment.cardReference}`;
  }
  return `TXN-${payment.id.split('-').pop()}`;
}

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*|cls-?)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export default function StudentFeesPage() {
  const searchParams = useSearchParams();
  const classParam = searchParams.get('classId') || searchParams.get('class') || '';

  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();
  const { students: allStudents } = useStudentStore();
  const { allClasses } = useClassStore();
  const {
    allStructures,
    allStudentFees,
    allPayments,
    studentFeeOverrides,
    setStudentFeeOverride,
    clearStudentFeeOverride,
  } = useFeeStore();

  const availableClasses = useMemo(() => {
    const list: string[] = [...TEACHER_CLASS_OPTIONS];
    const seen = new Set(list.map((c) => normalizeClassKey(c)));
    const customClasses = allClasses.filter((c) => matchesTenantScope(c, schoolId));
    for (const c of customClasses) {
      const key = normalizeClassKey(c.name);
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c.name);
      }
    }
    return list;
  }, [allClasses, schoolId]);

  const [selectedClass, setSelectedClass] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ComputedFeeStatus>('ALL');

  // Individual Student Fee / Discount Modal State
  const [feeTarget, setFeeTarget] = useState<StudentFeeRow | null>(null);
  const [receiptHistoryTarget, setReceiptHistoryTarget] = useState<StudentFeeRow | null>(null);
  const [printableReceipt, setPrintableReceipt] = useState<PaymentRecord | null>(null);
  const [feeMode, setFeeMode] = useState<StudentFeeDiscountMode>('NONE');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [customItems, setCustomItems] = useState<Array<{ category: string; amount: string }>>([
    { category: '', amount: '' },
  ]);

  useEffect(() => {
    if (!classParam) return;
    const paramKey = normalizeClassKey(classParam);
    const matched = availableClasses.find((c) => normalizeClassKey(c) === paramKey);
    if (matched) {
      setSelectedClass(matched);
    }
  }, [classParam, availableClasses]);

  const schoolStudents = useMemo(
    () => allStudents.filter((s) => matchesTenantScope(s, schoolId)),
    [allStudents, schoolId]
  );

  const classStudentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cls of availableClasses) {
      const clsKey = normalizeClassKey(cls);
      const count = schoolStudents.filter(
        (s) => normalizeClassKey(s.class) === clsKey
      ).length;
      map.set(cls, count);
    }
    return map;
  }, [availableClasses, schoolStudents]);

  const selectedClassKey = normalizeClassKey(selectedClass);

  // Class-wise fee structures & total for the selected class
  const classStructures = useMemo(() => {
    if (!selectedClass) return [];
    return allStructures.filter(
      (st) =>
        matchesTenantScope(st, schoolId) &&
        normalizeClassKey(st.className || st.classId) === selectedClassKey
    );
  }, [allStructures, schoolId, selectedClass, selectedClassKey]);

  const classStructureTotal = useMemo(
    () => classStructures.reduce((sum, st) => sum + (st.totalAmount || 0), 0),
    [classStructures]
  );

  // All students in the selected class with live base/discount/net fee status
  const classStudentRows = useMemo<StudentFeeRow[]>(() => {
    if (!selectedClass) return [];

    const studentsInClass = schoolStudents
      .filter((s) => normalizeClassKey(s.class) === selectedClassKey)
      .sort((a, b) => {
        const rollA = Number.parseInt(a.rollNo || '', 10);
        const rollB = Number.parseInt(b.rollNo || '', 10);
        if (!Number.isNaN(rollA) && !Number.isNaN(rollB) && rollA !== rollB) {
          return rollA - rollB;
        }
        return a.name.localeCompare(b.name);
      });

    return studentsInClass.map((student) => {
      const admLower = (student.admissionNo || '').trim().toLowerCase();
      const nameLower = student.name.trim().toLowerCase();

      const matchedOverride =
        studentFeeOverrides.find(
          (o) => o.studentId === student.id && matchesTenantScope(o, schoolId)
        ) || null;

      const matchedFeeAccount = allStudentFees.find(
        (f) =>
          matchesTenantScope(f, schoolId) &&
          (f.studentId === student.id ||
            (admLower && (f.admissionNumber || '').trim().toLowerCase() === admLower) ||
            f.studentName.trim().toLowerCase() === nameLower)
      );

      const paymentsForStudent = allPayments
        .filter(
          (p) =>
            matchesTenantScope(p, schoolId) &&
            (p.studentId === student.id ||
              (admLower && (p.admissionNumber || '').trim().toLowerCase() === admLower) ||
              (p.student.trim().toLowerCase() === nameLower &&
                (!p.class || normalizeClassKey(p.class) === selectedClassKey)))
        )
        .sort((a, b) => b.date.localeCompare(a.date));

      const paymentsSum = paymentsForStudent
        .filter((p) => p.status === 'Success')
        .reduce((sum, p) => sum + (p.amount || 0), 0);

      const fallbackBase = matchedFeeAccount?.totalFee ?? classStructureTotal;
      const effective = resolveStudentEffectiveFee(fallbackBase, matchedOverride);
      const paidAmount = Math.max(matchedFeeAccount?.paidAmount ?? 0, paymentsSum);
      const balanceAmount = Math.max(0, effective.totalFee - paidAmount);

      let status: ComputedFeeStatus = 'Not Set';
      if (effective.totalFee > 0) {
        if (balanceAmount === 0) status = 'Paid';
        else if (paidAmount > 0) status = 'Partial';
        else status = 'Unpaid';
      } else if (paidAmount > 0) {
        status = 'Paid';
      }

      return {
        studentId: student.id,
        rollNo: student.rollNo || '-',
        admissionNo: student.admissionNo || '-',
        studentName: student.name,
        className: student.class,
        baseFee: effective.baseFee,
        discountAmount: effective.discountAmount,
        totalFee: effective.totalFee,
        paidAmount,
        balanceAmount,
        status,
        override: matchedOverride,
        payments: paymentsForStudent,
      };
    });
  }, [
    selectedClass,
    selectedClassKey,
    schoolStudents,
    studentFeeOverrides,
    allStudentFees,
    allPayments,
    schoolId,
    classStructureTotal,
  ]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classStudentRows.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.studentName.toLowerCase().includes(q) ||
        row.rollNo.toLowerCase().includes(q) ||
        row.admissionNo.toLowerCase().includes(q)
      );
    });
  }, [classStudentRows, searchQuery, statusFilter]);

  const classSummary = useMemo(() => {
    const totalExpected = classStudentRows.reduce((sum, r) => sum + r.totalFee, 0);
    const totalCollected = classStudentRows.reduce((sum, r) => sum + r.paidAmount, 0);
    const totalPending = classStudentRows.reduce((sum, r) => sum + r.balanceAmount, 0);
    return {
      totalStudents: classStudentRows.length,
      totalExpected,
      totalCollected,
      totalPending,
    };
  }, [classStudentRows]);

  const openFeeModal = (row: StudentFeeRow) => {
    setFeeTarget(row);
    const existing = row.override;
    const primaryStructure = classStructures[0];

    if (existing && existing.mode !== 'NONE') {
      setFeeMode(existing.mode);
      setDiscountValue(existing.discountValue ? String(existing.discountValue) : '');
      setDiscountReason(existing.discountReason || '');
    } else {
      setFeeMode('AMOUNT');
      setDiscountValue('');
      setDiscountReason('');
    }

    if (existing?.customCategories && existing.customCategories.length > 0) {
      setCustomItems(
        existing.customCategories.map((c) => ({
          category: c.category,
          amount: String(c.amount || 0),
        }))
      );
    } else if (primaryStructure?.categories && primaryStructure.categories.length > 0) {
      setCustomItems(
        primaryStructure.categories.map((c) => ({
          category: c.category,
          amount: String(c.amount || 0),
        }))
      );
    } else {
      setCustomItems([{ category: '', amount: '' }]);
    }
  };

  const modalPreview = useMemo(() => {
    const base = classStructureTotal;
    if (feeMode === 'NONE') {
      return { base, discount: 0, netTotal: base };
    }
    if (feeMode === 'CUSTOM') {
      const sum = customItems.reduce((acc, item) => {
        const val = Number.parseFloat(item.amount);
        return acc + (!Number.isNaN(val) && val > 0 ? val : 0);
      }, 0);
      return {
        base,
        discount: base > sum ? base - sum : 0,
        netTotal: Math.max(0, sum),
      };
    }
    const rawVal = Math.max(0, Number(discountValue) || 0);
    if (feeMode === 'PERCENT') {
      const pct = Math.min(100, rawVal);
      const disc = Math.round((base * pct) / 100);
      return { base, discount: disc, netTotal: Math.max(0, base - disc) };
    }
    const disc = base > 0 ? Math.min(base, rawVal) : rawVal;
    return { base, discount: disc, netTotal: Math.max(0, base - disc) };
  }, [classStructureTotal, feeMode, discountValue, customItems]);

  const handleSaveStudentFee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeTarget) return;

    if (feeMode === 'NONE') {
      clearStudentFeeOverride(feeTarget.studentId);
      toast.success(`Reset ${feeTarget.studentName} to class default fee`);
      setFeeTarget(null);
      return;
    }

    if (feeMode === 'AMOUNT' || feeMode === 'PERCENT') {
      const val = Number(discountValue);
      if (Number.isNaN(val) || val < 0) {
        toast.error('Please enter a valid discount value.');
        return;
      }
      if (feeMode === 'PERCENT' && val > 100) {
        toast.error('Percentage discount cannot exceed 100%.');
        return;
      }
      if (classStructureTotal <= 0) {
        toast.error(
          `Set a base Fee Structure for ${selectedClass} first, or choose "Custom Fee Breakdown".`
        );
        return;
      }
      if (feeMode === 'AMOUNT' && val > classStructureTotal) {
        toast.error('Fixed discount cannot exceed the class fee.');
        return;
      }

      setStudentFeeOverride({
        studentId: feeTarget.studentId,
        tenantId: schoolId || undefined,
        admissionNumber: feeTarget.admissionNo,
        studentName: feeTarget.studentName,
        className: feeTarget.className,
        mode: feeMode,
        discountValue: val,
        discountAmount: modalPreview.discount,
        discountReason: discountReason.trim() || undefined,
        baseFee: classStructureTotal,
        totalFee: modalPreview.netTotal,
      });
      toast.success(`Updated fee structure with discount for ${feeTarget.studentName}`);
      setFeeTarget(null);
      return;
    }

    // feeMode === 'CUSTOM'
    const sanitizedCustom: { category: FeeCategory; amount: number }[] = [];
    for (const item of customItems) {
      const cleanName = item.category.trim();
      const rawAmt = item.amount.trim();
      const amt = rawAmt === '' ? Number.NaN : Number.parseFloat(rawAmt);
      if (!cleanName && rawAmt === '') continue;
      if (!cleanName) {
        toast.error('Please enter a fee name for each custom row.');
        return;
      }
      if (Number.isNaN(amt) || amt < 0) {
        toast.error(`Please enter a valid amount for "${cleanName}".`);
        return;
      }
      sanitizedCustom.push({ category: cleanName, amount: amt });
    }
    if (sanitizedCustom.length === 0) {
      toast.error('Please enter at least one fee item.');
      return;
    }
    const customTotal = sanitizedCustom.reduce((sum, c) => sum + c.amount, 0);

    setStudentFeeOverride({
      studentId: feeTarget.studentId,
      tenantId: schoolId || undefined,
      admissionNumber: feeTarget.admissionNo,
      studentName: feeTarget.studentName,
      className: feeTarget.className,
      mode: 'CUSTOM',
      discountValue: 0,
      discountAmount: classStructureTotal > customTotal ? classStructureTotal - customTotal : 0,
      discountReason: discountReason.trim() || 'Custom Student Fee',
      baseFee: classStructureTotal,
      customCategories: sanitizedCustom,
      totalFee: customTotal,
    });
    toast.success(`Saved custom fee structure for ${feeTarget.studentName}`);
    setFeeTarget(null);
  };

  const handleResetOverride = () => {
    if (!feeTarget) return;
    clearStudentFeeOverride(feeTarget.studentId);
    toast.success(`${feeTarget.studentName} reset to class default fee`);
    setFeeTarget(null);
  };

  const handleExportLedger = () => {
    if (!selectedClass || filteredRows.length === 0) {
      toast.error('Select a class with students to export.');
      return;
    }

    const headers = [
      'Roll No',
      'Admission No',
      'Student Name',
      'Class',
      'Class Base Fee',
      'Discount',
      'Reason',
      'Net Total Fee',
      'Paid',
      'Balance',
      'Status',
    ];
    const lines = filteredRows.map((r) =>
      [
        `"${r.rollNo}"`,
        `"${r.admissionNo}"`,
        `"${r.studentName.replace(/"/g, '""')}"`,
        `"${r.className}"`,
        r.baseFee,
        r.discountAmount,
        `"${(r.override?.discountReason || '').replace(/"/g, '""')}"`,
        r.totalFee,
        r.paidAmount,
        r.balanceAmount,
        `"${r.status}"`,
      ].join(',')
    );
    const csvContent = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedClass.toLowerCase().replace(/\s+/g, '-')}-fee-ledger.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${selectedClass} fee ledger`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/fees">
            <Button variant="ghost" size="icon">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Student Fee Status</h1>
            <p className="text-muted-foreground">
              Select a class to manage individual student fees and discounts
              {schoolName ? ` at ${schoolName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <select
            aria-label="Select Class"
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSearchQuery('');
              setStatusFilter('ALL');
            }}
            className="h-10 px-3 rounded-md border border-input bg-background text-sm font-medium focus:ring-2 focus:ring-primary outline-none"
          >
            <option value="">Select Class</option>
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls} ({classStudentCounts.get(cls) || 0})
              </option>
            ))}
          </select>

          <Button
            type="button"
            className="gap-2"
            onClick={handleExportLedger}
            disabled={!selectedClass || filteredRows.length === 0}
          >
            <Download className="h-4 w-4" />
            Export Ledger
          </Button>
        </div>
      </div>

      {/* Class Selection Grid */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            Select Class
          </CardTitle>
          <CardDescription>
            Choose a class below to view students and apply individual fee overrides or discounts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {availableClasses.map((cls) => {
              const count = classStudentCounts.get(cls) || 0;
              const isSelected = selectedClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setSelectedClass(cls);
                    setSearchQuery('');
                    setStatusFilter('ALL');
                  }}
                  className={cn(
                    'p-3 rounded-xl border text-left transition-all',
                    isSelected
                      ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                      : 'hover:bg-muted/50 bg-card'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{cls}</span>
                    <Badge variant={isSelected ? 'default' : 'secondary'} className="text-xs">
                      {count}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {count === 1 ? '1 student' : `${count} students`}
                  </p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Class Students Table */}
      {!selectedClass ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-muted-foreground">
            <Layers className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-semibold text-foreground">Select a class to continue</p>
            <p className="text-sm mt-1">
              Pick any class above to view all students in that class and configure individual fees
              or discounts.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Summary for Selected Class */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">
                    Students in {selectedClass}
                  </p>
                  <p className="text-2xl font-bold mt-1">{classSummary.totalStudents}</p>
                </div>
                <Users className="w-5 h-5 text-primary" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Class Base Fee</p>
                  <p className="text-2xl font-bold mt-1">
                    ₹{classStructureTotal.toLocaleString()}
                  </p>
                </div>
                <IndianRupee className="w-5 h-5 text-blue-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Total Collected</p>
                  <p className="text-2xl font-bold mt-1 text-green-600">
                    ₹{classSummary.totalCollected.toLocaleString()}
                  </p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Total Balance</p>
                  <p className="text-2xl font-bold mt-1 text-red-600">
                    ₹{classSummary.totalPending.toLocaleString()}
                  </p>
                </div>
                <AlertCircle className="w-5 h-5 text-red-600" />
              </CardContent>
            </Card>
          </div>

          <Card className="border shadow-sm">
            <CardHeader className="bg-muted/20 border-b">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg">{selectedClass} — Student Accounts</CardTitle>
                  <CardDescription>
                    Showing {filteredRows.length} of {classStudentRows.length} student(s) in{' '}
                    {selectedClass}
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search name, roll no, adm no..."
                      className="pl-9 h-10 w-64"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Filter by fee status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'ALL' | ComputedFeeStatus)
                    }
                    className="h-10 px-3 rounded-md border border-input bg-background text-sm font-medium"
                  >
                    <option value="ALL">All Status</option>
                    <option value="Paid">Paid</option>
                    <option value="Partial">Partial</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Not Set">Not Set</option>
                  </select>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-muted/30 border-b">
                      <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Roll / Adm No
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Student Name
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Total Fee
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Paid
                      </th>
                      <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Balance
                      </th>
                      <th className="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Status
                      </th>
                      <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredRows.map((row) => (
                      <tr key={row.studentId} className="hover:bg-muted/15 transition-colors">
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-sm font-mono font-bold text-primary">
                            Roll #{row.rollNo}
                          </p>
                          <p className="text-xs text-muted-foreground font-mono">
                            Adm: {row.admissionNo}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                              {row.studentName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-semibold">{row.studentName}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-xs text-muted-foreground">
                                  {row.className}
                                </span>
                                {row.override && row.override.mode !== 'NONE' && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] bg-blue-50 text-blue-700 border-blue-200 px-1.5 py-0"
                                  >
                                    {row.override.mode === 'CUSTOM'
                                      ? 'Custom Fee'
                                      : row.override.mode === 'PERCENT'
                                        ? `${row.override.discountValue}% Off`
                                        : `₹${row.discountAmount.toLocaleString()} Off`}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <p className="text-sm font-mono font-semibold">
                            ₹{row.totalFee.toLocaleString()}
                          </p>
                          {row.discountAmount > 0 && (
                            <p className="text-[11px] text-emerald-600 font-medium">
                              Base ₹{row.baseFee.toLocaleString()} (-₹
                              {row.discountAmount.toLocaleString()})
                            </p>
                          )}
                          {row.override?.discountReason && (
                            <p className="text-[10px] text-muted-foreground">
                              {row.override.discountReason}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4 text-sm font-mono font-medium text-green-600">
                          ₹{row.paidAmount.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-sm font-mono font-bold text-red-600">
                          ₹{row.balanceAmount.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Badge
                            className={cn(
                              'text-[10px] font-bold uppercase',
                              row.status === 'Paid'
                                ? 'bg-green-100 text-green-700 border-green-200'
                                : row.status === 'Partial'
                                  ? 'bg-amber-100 text-amber-700 border-amber-200'
                                  : row.status === 'Unpaid'
                                    ? 'bg-red-100 text-red-700 border-red-200'
                                    : 'bg-muted text-muted-foreground border-border'
                            )}
                            variant="outline"
                          >
                            {row.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setReceiptHistoryTarget(row)}
                              className="gap-1 text-xs"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              Receipts ({row.payments.length})
                            </Button>
                            {!isSuperAdmin && row.balanceAmount > 0 && (
                              <Link
                                href={`/dashboard/fees/payments?studentId=${encodeURIComponent(row.studentId)}`}
                              >
                                <Button type="button" size="sm" className="gap-1 text-xs">
                                  <IndianRupee className="w-3.5 h-3.5" />
                                  Collect
                                </Button>
                              </Link>
                            )}
                            {!isSuperAdmin && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openFeeModal(row)}
                                className="gap-1.5 text-xs"
                              >
                                <Percent className="w-3.5 h-3.5" />
                                {row.override ? 'Edit Fee / Discount' : 'Set Fee / Discount'}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-6 py-12 text-center text-muted-foreground"
                        >
                          <Search className="h-10 w-10 mx-auto mb-3 opacity-20" />
                          <p className="font-semibold text-foreground">
                            No students found in {selectedClass}
                          </p>
                          <p className="text-sm mt-1">
                            Enroll students in {selectedClass} or clear your search/status filter.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Individual Student Fee / Discount Modal */}
      <Dialog open={Boolean(feeTarget)} onOpenChange={(open) => !open && setFeeTarget(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary" />
              Individual Student Fee — {feeTarget?.studentName}
            </DialogTitle>
            <DialogDescription>
              {feeTarget?.className} • Adm: {feeTarget?.admissionNo} • Class Base Fee: ₹
              {classStructureTotal.toLocaleString()}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveStudentFee} className="space-y-4">
            <div className="space-y-2">
              <Label>Fee Configuration Mode</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFeeMode('AMOUNT')}
                  className={cn(
                    'py-2 px-3 rounded-lg border text-xs font-semibold transition-colors',
                    feeMode === 'AMOUNT'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background hover:bg-muted'
                  )}
                >
                  Fixed Discount (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setFeeMode('PERCENT')}
                  className={cn(
                    'py-2 px-3 rounded-lg border text-xs font-semibold transition-colors',
                    feeMode === 'PERCENT'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background hover:bg-muted'
                  )}
                >
                  Percentage Discount (%)
                </button>
                <button
                  type="button"
                  onClick={() => setFeeMode('CUSTOM')}
                  className={cn(
                    'py-2 px-3 rounded-lg border text-xs font-semibold transition-colors',
                    feeMode === 'CUSTOM'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background hover:bg-muted'
                  )}
                >
                  Custom Fee Breakdown
                </button>
                <button
                  type="button"
                  onClick={() => setFeeMode('NONE')}
                  className={cn(
                    'py-2 px-3 rounded-lg border text-xs font-semibold transition-colors',
                    feeMode === 'NONE'
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background hover:bg-muted'
                  )}
                >
                  Class Default (No Discount)
                </button>
              </div>
            </div>

            {(feeMode === 'AMOUNT' || feeMode === 'PERCENT') && (
              <div className="space-y-1.5">
                <Label htmlFor="studentDiscountVal">
                  {feeMode === 'PERCENT' ? 'Discount Percentage (%)' : 'Discount Amount (₹)'} *
                </Label>
                <Input
                  id="studentDiscountVal"
                  type="number"
                  min={0}
                  max={feeMode === 'PERCENT' ? 100 : undefined}
                  placeholder={feeMode === 'PERCENT' ? 'e.g. 20' : 'e.g. 5000'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                />
              </div>
            )}

            {feeMode === 'CUSTOM' && (
              <div className="space-y-3 rounded-xl border p-3.5 bg-muted/20">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Custom Fee Items
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setCustomItems((prev) => [...prev, { category: '', amount: '' }])
                    }
                    className="h-7 text-xs gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Add Item
                  </Button>
                </div>
                {customItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-6">
                      <Input
                        type="text"
                        placeholder="Fee Name"
                        value={item.category}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, category: e.target.value } : row
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-span-5">
                      <Input
                        type="number"
                        min={0}
                        placeholder="Amount ₹"
                        value={item.amount}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, amount: e.target.value } : row
                            )
                          )
                        }
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      {customItems.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() =>
                            setCustomItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {feeMode !== 'NONE' && (
              <div className="space-y-1.5">
                <Label htmlFor="discountReasonInput">Concession / Note (Optional)</Label>
                <Input
                  id="discountReasonInput"
                  placeholder="e.g., Sibling Discount, Scholarship, No Transport"
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                />
              </div>
            )}

            {/* Live Calculation Preview */}
            <div className="rounded-xl border bg-muted/40 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Class Base Fee</span>
                <span className="font-mono font-medium">
                  ₹{modalPreview.base.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-emerald-600">
                <span>Discount / Concession</span>
                <span className="font-mono font-semibold">
                  - ₹{modalPreview.discount.toLocaleString()}
                </span>
              </div>
              <div className="pt-2 border-t flex justify-between items-center font-bold text-base">
                <span>Final Student Fee</span>
                <span className="font-mono text-primary">
                  ₹{modalPreview.netTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              {feeTarget?.override && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleResetOverride}
                  className="gap-1.5 mr-auto text-muted-foreground"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Default
                </Button>
              )}
              <Button type="button" variant="outline" onClick={() => setFeeTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Student Fee</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Student Payment Receipt History Dialog */}
      <Dialog
        open={Boolean(receiptHistoryTarget)}
        onOpenChange={(open) => !open && setReceiptHistoryTarget(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Payment Receipt History — {receiptHistoryTarget?.studentName}
            </DialogTitle>
            <DialogDescription>
              {receiptHistoryTarget?.className} • Adm: {receiptHistoryTarget?.admissionNo} • Roll #
              {receiptHistoryTarget?.rollNo}
            </DialogDescription>
          </DialogHeader>

          {receiptHistoryTarget && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 rounded-xl border bg-muted/40 p-3.5 text-center text-xs">
                <div>
                  <p className="text-muted-foreground">Net Total Fee</p>
                  <p className="font-bold font-mono text-sm mt-0.5">
                    ₹{receiptHistoryTarget.totalFee.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Total Paid</p>
                  <p className="font-bold font-mono text-sm text-green-600 mt-0.5">
                    ₹{receiptHistoryTarget.paidAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Balance Due</p>
                  <p className="font-bold font-mono text-sm text-red-600 mt-0.5">
                    ₹{receiptHistoryTarget.balanceAmount.toLocaleString()}
                  </p>
                </div>
              </div>

              {receiptHistoryTarget.payments.length === 0 ? (
                <div className="py-10 text-center border border-dashed rounded-xl text-muted-foreground">
                  <Receipt className="w-10 h-10 mx-auto mb-2 opacity-25" />
                  <p className="font-semibold text-foreground">No payments recorded yet</p>
                  <p className="text-xs mt-1">
                    Payments from School Admin or Parent Portal (PhonePe / Google Pay) will appear
                    here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {receiptHistoryTarget.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="rounded-xl border p-4 space-y-2.5 hover:bg-muted/20 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {payment.id}
                          </span>
                          <Badge variant="outline" className="text-[11px]">
                            {payment.mode}
                          </Badge>
                          <Badge
                            variant="secondary"
                            className={cn(
                              'text-[10px]',
                              payment.paidByRole === 'PARENT'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-muted text-foreground'
                            )}
                          >
                            {payment.paidByRole === 'PARENT'
                              ? 'Paid via Parent Portal'
                              : `Collected by ${payment.collectedBy || 'School Admin'}`}
                          </Badge>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            payment.status === 'Success'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]'
                              : 'bg-amber-50 text-amber-700 border-amber-200 text-[10px]'
                          }
                        >
                          {payment.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="text-xs space-y-0.5">
                          <p className="font-semibold text-sm text-foreground">{payment.type}</p>
                          <p className="text-muted-foreground">
                            Date: {payment.date} • {formatPaymentReference(payment)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="font-mono font-bold text-base text-emerald-600">
                              ₹{payment.amount.toLocaleString()}
                            </p>
                            {payment.balanceAfterPayment !== undefined && (
                              <p className="text-[11px] text-muted-foreground font-mono">
                                Bal: ₹{payment.balanceAfterPayment.toLocaleString()}
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs"
                            onClick={() => {
                              setPrintableReceipt(payment);
                              setTimeout(() => window.print(), 100);
                            }}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setReceiptHistoryTarget(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt for Student Accounts */}
      <div
        className="hidden print:block fixed inset-0 bg-white z-[9999] p-8"
        id="student-accounts-printable-receipt"
      >
        <style
          dangerouslySetInnerHTML={{
            __html: `
              @media print {
                body * { visibility: hidden; }
                #student-accounts-printable-receipt, #student-accounts-printable-receipt * { visibility: visible; }
                #student-accounts-printable-receipt {
                  position: absolute;
                  left: 0;
                  top: 0;
                  width: 100%;
                  background: white !important;
                }
              }
            `,
          }}
        />
        {printableReceipt && (
          <div className="max-w-[750px] mx-auto border-2 border-black p-8 text-black bg-white space-y-6">
            <div className="flex justify-between items-start border-b-2 border-black pb-4">
              <div>
                <h1 className="text-2xl font-black uppercase">
                  {schoolName || 'SCHOOL ERP'}
                </h1>
                <p className="text-xs uppercase font-semibold mt-0.5">Fee Payment Receipt</p>
              </div>
              <div className="text-right">
                <p className="font-mono font-bold text-sm">{printableReceipt.id}</p>
                <p className="text-xs">Date: {printableReceipt.date}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold">Student</p>
                <p className="font-bold">
                  {printableReceipt.student} ({printableReceipt.class})
                </p>
                <p className="text-xs">Adm: {printableReceipt.admissionNumber}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 uppercase font-bold">Paid Via</p>
                <p className="font-bold">{printableReceipt.mode}</p>
                <p className="text-xs font-mono">{formatPaymentReference(printableReceipt)}</p>
              </div>
            </div>
            <div className="border-t border-b border-black py-4 space-y-2 text-sm">
              <div className="flex justify-between font-bold">
                <span>{printableReceipt.type}</span>
                <span className="font-mono">₹{printableReceipt.amount.toLocaleString()}</span>
              </div>
              {printableReceipt.balanceAfterPayment !== undefined && (
                <div className="flex justify-between text-xs pt-2 border-t border-black/20">
                  <span>Remaining Balance</span>
                  <span className="font-mono font-bold">
                    ₹{printableReceipt.balanceAfterPayment.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
