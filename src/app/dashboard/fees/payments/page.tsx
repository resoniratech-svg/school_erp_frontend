'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  Download,
  IndianRupee,
  Printer,
  Eye,
  FileText,
  User,
  Calendar,
  CreditCard,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  computeFeeItemBalances,
  PaymentRecord,
  resolveStudentEffectiveFee,
  useFeeStore,
} from '@/stores/fee.store';
import { useAuthStore, useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { formatClassWithYear, useSchoolClasses } from '@/hooks/useSchoolClasses';
import {
  matchesAcademicYearScope,
  matchesTenantAndYearScope,
  useSchoolStore,
} from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';

const ADMIN_PAYMENT_MODES = [
  'Cash',
  'PhonePe',
  'Google Pay',
  'Cheque',
  'Credit Card',
  'Debit Card',
] as const;

const FEE_TYPES = [
  'Annual Fee',
  'Tuition Fee',
  'Term 1 Tuition',
  'Term 2 Tuition',
  'Term 3 Tuition',
  'Transport Fee',
  'Examination Fee',
  'Partial Installment',
];

function formatPaymentReference(payment: PaymentRecord | null): string {
  if (!payment) return '-';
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

export default function FeePaymentsPage() {
  const searchParams = useSearchParams();
  const studentIdParam = searchParams.get('studentId') || '';

  const { user } = useAuthStore();
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const { matchesClass, resolveClassName, formatClassLabel } = useSchoolClasses();
  const { schools } = useSchoolStore();
  const { students: allStudents } = useStudentStore();
  const {
    payments,
    collectPayment,
    studentFees,
    fetchStudentFees,
    allStructures,
    allPayments,
    studentFeeOverrides,
  } = useFeeStore();

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) || null,
    [schools, schoolId]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showCollectDialog, setShowCollectDialog] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const [formData, setFormData] = useState({
    studentId: '',
    studentName: '',
    admissionNumber: '',
    class: '',
    feeType: 'Annual Fee',
    amount: '',
    mode: 'Cash',
    status: 'Success',
    date: new Date().toISOString().split('T')[0],
    utrNumber: '',
    chequeNumber: '',
    bankName: '',
    cardReference: '',
  });

  const searchableStudents = useMemo(() => {
    return allStudents
      .filter((s) => matchesTenantAndYearScope(s, schoolId, academicYear))
      .map((student) => {
        const resolvedStudentClass = resolveClassName(student.class);
        const matchingStructures = allStructures.filter(
          (st) =>
            matchesTenantAndYearScope(st, schoolId, academicYear) &&
            matchesClass(st.className || st.classId, resolvedStudentClass)
        );
        const classBase = matchingStructures.reduce(
          (sum, st) => sum + (st.totalAmount || 0),
          0
        );
        const override =
          studentFeeOverrides.find(
            (o) =>
              o.studentId === student.id &&
              matchesTenantAndYearScope(o, schoolId, academicYear)
          ) || null;
        const effective = resolveStudentEffectiveFee(classBase, override);

        let rawFeeItems: { label: string; amount: number }[] = [];
        if (override?.mode === 'CUSTOM' && override.customCategories?.length) {
          rawFeeItems = override.customCategories.map((c) => ({
            label: c.category,
            amount: c.amount,
          }));
        } else {
          const itemMap = new Map<string, number>();
          for (const st of matchingStructures) {
            for (const cat of st.categories || []) {
              const clean = (cat.category || '').trim();
              if (!clean) continue;
              itemMap.set(clean, (itemMap.get(clean) || 0) + (cat.amount || 0));
            }
          }
          rawFeeItems = Array.from(itemMap.entries()).map(([label, amount]) => ({
            label,
            amount,
          }));
        }

        const admLower = (student.admissionNo || '').trim().toLowerCase();
        const nameLower = student.name.trim().toLowerCase();
        const studentSuccessPayments = allPayments.filter(
          (p) =>
            matchesTenantAndYearScope(p, schoolId, academicYear) &&
            p.status === 'Success' &&
            (p.studentId === student.id ||
              (admLower && (p.admissionNumber || '').trim().toLowerCase() === admLower) ||
              (p.student.trim().toLowerCase() === nameLower &&
                (!p.class || matchesClass(p.class, resolvedStudentClass))))
        );
        const paidAmount = studentSuccessPayments.reduce(
          (sum, p) => sum + (p.amount || 0),
          0
        );
        const feeItems = computeFeeItemBalances(
          rawFeeItems,
          studentSuccessPayments,
          effective.totalFee,
          paidAmount
        );
        return {
          studentId: student.id,
          studentName: student.name,
          admissionNumber: student.admissionNo || '',
          className: resolvedStudentClass,
          totalFee: effective.totalFee,
          paidAmount,
          balanceAmount: Math.max(0, effective.totalFee - paidAmount),
          feeItems,
        };
      });
  }, [
    allStudents,
    schoolId,
    academicYear,
    allStructures,
    studentFeeOverrides,
    allPayments,
    matchesClass,
    resolveClassName,
  ]);

  const [filteredStudents, setFilteredStudents] = useState<typeof searchableStudents>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    fetchStudentFees();
  }, [fetchStudentFees, schoolId]);

  useEffect(() => {
    if (!studentIdParam || isSuperAdmin) return;
    const match = searchableStudents.find((s) => s.studentId === studentIdParam);
    if (match) {
      const firstPending = match.feeItems.find((i) => i.remainingAmount > 0);
      setFormData((prev) => ({
        ...prev,
        studentId: match.studentId,
        studentName: match.studentName,
        admissionNumber: match.admissionNumber,
        class: match.className,
        feeType: firstPending?.label || match.feeItems[0]?.label || prev.feeType,
        amount: match.balanceAmount > 0 ? String(match.balanceAmount) : '',
      }));
      setShowCollectDialog(true);
    }
  }, [studentIdParam, searchableStudents, isSuperAdmin]);

  const selectedStudentSummary = useMemo(() => {
    if (formData.studentId) {
      return searchableStudents.find((s) => s.studentId === formData.studentId) || null;
    }
    if (formData.admissionNumber.trim()) {
      const adm = formData.admissionNumber.trim().toLowerCase();
      return (
        searchableStudents.find((s) => s.admissionNumber.toLowerCase() === adm) || null
      );
    }
    return null;
  }, [formData.studentId, formData.admissionNumber, searchableStudents]);

  const handleStudentNameChange = (query: string) => {
    setFormData({ ...formData, studentId: '', studentName: query });
    if (query.trim().length > 0) {
      const q = query.trim().toLowerCase();
      const source =
        searchableStudents.length > 0
          ? searchableStudents
          : studentFees.map((sf) => ({
              studentId: sf.studentId,
              studentName: sf.studentName,
              admissionNumber: sf.admissionNumber,
              className: sf.className,
              totalFee: sf.totalFee,
              paidAmount: sf.paidAmount,
              balanceAmount: sf.balanceAmount,
              feeItems: [],
            }));
      const suggestions = source.filter(
        (s) =>
          s.studentName.toLowerCase().includes(q) ||
          s.admissionNumber.toLowerCase().includes(q)
      );
      setFilteredStudents(suggestions);
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const selectStudent = (student: (typeof searchableStudents)[number]) => {
    const firstPending = student.feeItems.find((i) => i.remainingAmount > 0);
    setFormData({
      ...formData,
      studentId: student.studentId,
      studentName: student.studentName,
      admissionNumber: student.admissionNumber,
      class: student.className,
      feeType: firstPending?.label || student.feeItems[0]?.label || formData.feeType,
      amount: student.balanceAmount > 0 ? String(student.balanceAmount) : formData.amount,
      utrNumber: '',
      chequeNumber: '',
      bankName: '',
      cardReference: '',
    });
    setShowSuggestions(false);
  };

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (!matchesAcademicYearScope(p, academicYear)) return false;
      if (modeFilter !== 'ALL' && p.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        p.student.toLowerCase().includes(q) ||
        p.admissionNumber.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.mode.toLowerCase().includes(q)
      );
    });
  }, [payments, academicYear, searchQuery, modeFilter]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Success':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold';
      case 'Pending':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 font-bold';
      case 'Failed':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 font-bold';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const handleExport = () => {
    if (filteredPayments.length === 0) {
      toast.error('No payment records to export.');
      return;
    }
    const headers = [
      'Receipt ID',
      'Student Name',
      'Admission No',
      'Class',
      'Fee Type',
      'Amount Paid',
      'Balance After',
      'Payment Mode',
      'Reference',
      'Paid By',
      'Date',
      'Status',
    ];
    const lines = filteredPayments.map((p) =>
      [
        `"${p.id}"`,
        `"${p.student.replace(/"/g, '""')}"`,
        `"${p.admissionNumber}"`,
        `"${resolveClassName(p.class)}"`,
        `"${p.type}"`,
        p.amount,
        p.balanceAfterPayment !== undefined ? p.balanceAfterPayment : '',
        `"${p.mode}"`,
        `"${formatPaymentReference(p).replace(/"/g, '""')}"`,
        `"${p.paidByRole === 'PARENT' ? 'Parent Portal' : 'School Admin'}"`,
        `"${p.date}"`,
        `"${p.status}"`,
      ].join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fee-payments-receipts.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Payments report exported successfully');
  };

  const handleRowClick = (payment: PaymentRecord) => {
    setSelectedPayment(payment);
    setShowDetails(true);
  };

  const handlePrintReceipt = (payment: PaymentRecord) => {
    setSelectedPayment(payment);
    setTimeout(() => window.print(), 100);
  };

  const isUpiMode = formData.mode === 'PhonePe' || formData.mode === 'Google Pay';
  const isCardMode = formData.mode === 'Credit Card' || formData.mode === 'Debit Card';

  const handleCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.studentName.trim()) {
      toast.error('Student Name is required');
      return;
    }
    if (!formData.admissionNumber.trim()) {
      toast.error('Admission Number is required');
      return;
    }
    if (!formData.class.trim()) {
      toast.error('Class is required');
      return;
    }

    const parsedAmount = Number.parseFloat(formData.amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error('Please enter a valid payment amount greater than 0');
      return;
    }

    if (
      selectedStudentSummary &&
      selectedStudentSummary.totalFee > 0 &&
      parsedAmount > selectedStudentSummary.balanceAmount
    ) {
      toast.error(
        `Amount cannot exceed the remaining balance (₹${selectedStudentSummary.balanceAmount.toLocaleString()})`
      );
      return;
    }

    if (isUpiMode && !formData.utrNumber.trim()) {
      toast.error(`UTR / Transaction ID is required for ${formData.mode}`);
      return;
    }

    if (
      formData.mode === 'Cheque' &&
      (!formData.chequeNumber.trim() || !formData.bankName.trim())
    ) {
      toast.error('Cheque Number and Bank Name are required for Cheque payments');
      return;
    }

    if (isCardMode && !formData.cardReference.trim()) {
      toast.error(`Card Reference / Transaction ID is required for ${formData.mode}`);
      return;
    }

    const collectorName = user
      ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'School Admin'
      : 'School Admin';

    const balanceAfter =
      selectedStudentSummary && selectedStudentSummary.totalFee > 0
        ? Math.max(0, selectedStudentSummary.balanceAmount - parsedAmount)
        : undefined;

    const created = collectPayment({
      tenantId: schoolId || undefined,
      studentId: selectedStudentSummary?.studentId || formData.studentId || undefined,
      student: formData.studentName.trim(),
      admissionNumber: formData.admissionNumber.trim(),
      class: formData.class.trim(),
      type: formData.feeType,
      amount: parsedAmount,
      date: formData.date,
      mode: formData.mode,
      status: formData.status as PaymentRecord['status'],
      utrNumber: isUpiMode ? formData.utrNumber.trim() : undefined,
      chequeNumber: formData.mode === 'Cheque' ? formData.chequeNumber.trim() : undefined,
      bankName: formData.mode === 'Cheque' ? formData.bankName.trim() : undefined,
      cardReference: isCardMode ? formData.cardReference.trim() : undefined,
      paidByRole: 'SCHOOL_ADMIN',
      collectedBy: collectorName,
      balanceAfterPayment: balanceAfter,
    });

    setShowCollectDialog(false);
    setFormData({
      studentId: '',
      studentName: '',
      admissionNumber: '',
      class: '',
      feeType: 'Annual Fee',
      amount: '',
      mode: 'Cash',
      status: 'Success',
      date: new Date().toISOString().split('T')[0],
      utrNumber: '',
      chequeNumber: '',
      bankName: '',
      cardReference: '',
    });

    toast.success(
      `Collected ₹${parsedAmount.toLocaleString()} via ${formData.mode} (${created.id})`
    );
    setSelectedPayment(created);
    setShowDetails(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fee Payments &amp; Receipts</h1>
          <p className="text-muted-foreground mt-1">
            Collect fees and track payment receipts from School Admin &amp; Parent Portal
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2 border rounded-lg hover:bg-muted transition-colors flex items-center gap-2 font-medium text-sm"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
          {!isSuperAdmin && (
            <button
              type="button"
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2 font-medium shadow-sm text-sm"
              onClick={() => setShowCollectDialog(true)}
            >
              <IndianRupee className="w-4 h-4" />
              <span>Collect Fee</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="p-4 border-b bg-muted/20 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by student, receipt ID, admission no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
          <select
            aria-label="Filter by payment method"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="h-9 px-3 border rounded-lg bg-background text-sm font-medium"
          >
            <option value="ALL">All Payment Methods</option>
            {ADMIN_PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground font-black tracking-widest border-b">
              <tr>
                <th className="px-5 py-4 text-left">Receipt ID</th>
                <th className="px-5 py-4 text-left">Student Info</th>
                <th className="px-5 py-4 text-left">Fee Type</th>
                <th className="px-5 py-4 text-left">Amount Paid</th>
                <th className="px-5 py-4 text-left">Balance After</th>
                <th className="px-5 py-4 text-left">Method</th>
                <th className="px-5 py-4 text-left">Paid By</th>
                <th className="px-5 py-4 text-left">Date</th>
                <th className="px-5 py-4 text-left">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {filteredPayments.map((payment) => (
                <tr
                  key={payment.id}
                  className="hover:bg-primary/5 cursor-pointer transition-colors group"
                  onClick={() => handleRowClick(payment)}
                >
                  <td className="px-5 py-4 font-mono text-[11px] font-bold text-primary whitespace-nowrap">
                    {payment.id}
                  </td>
                  <td className="px-5 py-4">
                    <div>
                      <p className="font-bold">{payment.student}</p>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-black text-muted-foreground">
                          {formatClassWithYear(
                            resolveClassName(payment.class),
                            payment.academicYear || academicYear
                          )}
                        </span>
                        <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                        <span className="text-[10px] font-mono text-primary font-bold">
                          Adm: {payment.admissionNumber}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-muted-foreground">{payment.type}</td>
                  <td className="px-5 py-4 font-mono font-bold text-emerald-600">
                    ₹{payment.amount.toLocaleString()}
                  </td>
                  <td className="px-5 py-4 font-mono font-semibold">
                    {payment.balanceAfterPayment !== undefined
                      ? `₹${payment.balanceAfterPayment.toLocaleString()}`
                      : '—'}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <span className="px-2 py-0.5 border rounded-md text-[10px] uppercase font-black bg-muted/50">
                      {payment.mode}
                    </span>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap text-xs text-muted-foreground">
                    {payment.paidByRole === 'PARENT' ? 'Parent Portal' : 'School Admin'}
                  </td>
                  <td className="px-5 py-4 text-muted-foreground font-medium whitespace-nowrap">
                    {payment.date}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] uppercase font-black ${getStatusColor(payment.status)}`}
                    >
                      {payment.status === 'Success' && <CheckCircle2 className="w-3 h-3" />}
                      {payment.status === 'Pending' && <Clock className="w-3 h-3" />}
                      {payment.status === 'Failed' && <XCircle className="w-3 h-3" />}
                      {payment.status}
                    </span>
                  </td>
                  <td
                    className="px-5 py-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 gap-1.5 text-xs"
                        onClick={() => handleRowClick(payment)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 gap-1.5 text-xs"
                        onClick={() => handlePrintReceipt(payment)}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-muted-foreground">
                    <Search className="w-10 h-10 mx-auto mb-4 opacity-10" />
                    <p className="font-bold text-lg text-foreground">No receipts found</p>
                    <p className="text-sm">
                      Collected fees from School Admin or Parent Portal will appear here.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Receipt Details Dialog */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="max-w-xl p-0 overflow-hidden border-none rounded-2xl shadow-2xl">
          <DialogHeader className="p-8 bg-primary text-primary-foreground relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-2">
                <Badge
                  variant="secondary"
                  className="bg-white/20 text-white border-none text-[10px] uppercase tracking-widest font-black"
                >
                  Official Fee Receipt
                </Badge>
                <span
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] uppercase font-black bg-white/10 ${
                    selectedPayment?.status === 'Success'
                      ? 'text-green-300'
                      : selectedPayment?.status === 'Pending'
                        ? 'text-yellow-300'
                        : 'text-red-300'
                  }`}
                >
                  {selectedPayment?.status === 'Success' && <CheckCircle2 className="w-3 h-3" />}
                  {selectedPayment?.status}
                </span>
              </div>
              <DialogTitle className="text-3xl font-black font-mono">
                ₹{(selectedPayment?.amount || 0).toLocaleString()}
              </DialogTitle>
              <DialogDescription className="text-primary-foreground/80 font-medium mt-1">
                {activeSchool?.name || schoolName || 'School ERP'} • {selectedPayment?.type} •{' '}
                {selectedPayment?.id} •{' '}
                {selectedPayment?.paidByRole === 'PARENT'
                  ? 'Paid via Parent Portal'
                  : `Collected by ${selectedPayment?.collectedBy || 'School Admin'}`}
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="p-8 space-y-6 bg-card max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2 tracking-widest">
                    <User className="w-3 h-3" /> Student Details
                  </p>
                  <p className="text-sm font-bold">{selectedPayment?.student}</p>
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-black uppercase text-primary bg-primary/5 inline-block px-1.5 py-0.5 rounded">
                      {formatClassWithYear(
                        resolveClassName(selectedPayment?.class),
                        selectedPayment?.academicYear || academicYear
                      )}
                    </p>
                    <p className="text-[10px] font-mono font-bold text-muted-foreground">
                      Adm: {selectedPayment?.admissionNumber}
                    </p>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2 tracking-widest">
                    <Calendar className="w-3 h-3" /> Payment Date
                  </p>
                  <p className="text-sm font-bold text-foreground">{selectedPayment?.date}</p>
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2 tracking-widest">
                    <CreditCard className="w-3 h-3" /> Payment Method
                  </p>
                  <p className="text-sm font-bold">{selectedPayment?.mode}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase font-black text-muted-foreground flex items-center gap-2 tracking-widest">
                    <FileText className="w-3 h-3" /> Reference / Details
                  </p>
                  <p className="text-sm font-mono font-bold text-primary">
                    {formatPaymentReference(selectedPayment)}
                  </p>
                </div>
                {selectedPayment?.balanceAfterPayment !== undefined && (
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                      Remaining Balance
                    </p>
                    <p className="text-sm font-mono font-bold text-red-600">
                      ₹{selectedPayment.balanceAfterPayment.toLocaleString()}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowDetails(false)}
              >
                Close
              </Button>
              <Button
                type="button"
                className="flex-1 gap-2"
                onClick={() => window.print()}
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Collect Fee Modal */}
      <Dialog open={showCollectDialog} onOpenChange={setShowCollectDialog}>
        <DialogContent className="max-w-lg p-0 overflow-hidden border-none rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
          <DialogHeader className="p-6 bg-primary text-primary-foreground shrink-0">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <IndianRupee className="h-5 w-5" /> Collect Student Fee
            </DialogTitle>
            <DialogDescription className="text-primary-foreground/80">
              Record payment via Cash, PhonePe, Google Pay, Cheque, Credit Card, or Debit Card.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCollectSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="space-y-1.5 relative">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                  Student Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    className="w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-primary/20 outline-none bg-background"
                    placeholder="Search enrolled student..."
                    value={formData.studentName}
                    onChange={(e) => handleStudentNameChange(e.target.value)}
                    onFocus={() => formData.studentName && setShowSuggestions(true)}
                  />
                  {showSuggestions && filteredStudents.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-background border rounded-xl shadow-2xl max-h-48 overflow-y-auto divide-y">
                      {filteredStudents.map((s) => (
                        <div
                          key={s.studentId}
                          className="p-3 hover:bg-primary/5 cursor-pointer flex justify-between items-center text-xs"
                          onClick={() => selectStudent(s)}
                        >
                          <div>
                            <p className="font-bold">{s.studentName}</p>
                            <p className="text-[10px] font-mono text-muted-foreground">
                              Adm: {s.admissionNumber}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] uppercase font-bold text-primary block">
                              {formatClassLabel(s.className)}
                            </span>
                            {s.totalFee > 0 && (
                              <span className="text-[10px] font-mono text-red-600 font-semibold">
                                Due: ₹{s.balanceAmount.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                    Admission Number *
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-background"
                    placeholder="e.g. 100"
                    value={formData.admissionNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, admissionNumber: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                    Class *
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-background"
                    placeholder="e.g. Class 1"
                    value={formData.class}
                    onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                  />
                </div>
              </div>

              {selectedStudentSummary && selectedStudentSummary.totalFee > 0 && (
                <div className="rounded-xl border bg-muted/40 p-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <p className="text-muted-foreground">Net Fee</p>
                    <p className="font-bold font-mono">
                      ₹{selectedStudentSummary.totalFee.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Paid</p>
                    <p className="font-bold font-mono text-green-600">
                      ₹{selectedStudentSummary.paidAmount.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Balance</p>
                    <p className="font-bold font-mono text-red-600">
                      ₹{selectedStudentSummary.balanceAmount.toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                  Fee Type
                </label>
                <select
                  className="w-full px-3 py-2 text-sm border rounded-lg bg-background"
                  value={formData.feeType}
                  onChange={(e) => setFormData({ ...formData, feeType: e.target.value })}
                >
                  {selectedStudentSummary && selectedStudentSummary.feeItems.length > 0
                    ? selectedStudentSummary.feeItems.map((item) => (
                        <option
                          key={item.label}
                          value={item.label}
                          disabled={
                            item.remainingAmount === 0 &&
                            selectedStudentSummary.balanceAmount > 0
                          }
                        >
                          {item.label}{' '}
                          {item.remainingAmount === 0
                            ? '(Paid)'
                            : `(Remaining: ₹${item.remainingAmount.toLocaleString()})`}
                        </option>
                      ))
                    : FEE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                    Amount to Collect (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-background font-mono"
                    placeholder="0"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-background"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 bg-muted/30 rounded-xl border border-dashed">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-widest block">
                  Payment Method *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ADMIN_PAYMENT_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFormData({ ...formData, mode: m })}
                      className={`py-2 px-3 text-xs font-bold rounded-lg border transition-all ${
                        formData.mode === m
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-background hover:bg-muted text-muted-foreground'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {isUpiMode && (
                  <div className="pt-2 space-y-1">
                    <label className="text-[10px] uppercase font-black text-primary tracking-widest block">
                      {formData.mode} UTR / Transaction ID *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 text-sm border rounded-lg bg-background font-mono"
                      placeholder="Enter UPI Transaction ID / UTR..."
                      value={formData.utrNumber}
                      onChange={(e) =>
                        setFormData({ ...formData, utrNumber: e.target.value })
                      }
                      required
                    />
                  </div>
                )}

                {formData.mode === 'Cheque' && (
                  <div className="pt-2 grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-black text-primary tracking-widest block">
                        Cheque No. *
                      </label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-background font-mono"
                        placeholder="e.g. 458912"
                        value={formData.chequeNumber}
                        onChange={(e) =>
                          setFormData({ ...formData, chequeNumber: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-black text-primary tracking-widest block">
                        Bank Name *
                      </label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 text-sm border rounded-lg bg-background"
                        placeholder="e.g. SBI / HDFC"
                        value={formData.bankName}
                        onChange={(e) =>
                          setFormData({ ...formData, bankName: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                )}

                {isCardMode && (
                  <div className="pt-2 space-y-1">
                    <label className="text-[10px] uppercase font-black text-primary tracking-widest block">
                      {formData.mode} Reference / Last 4 Digits *
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 text-sm border rounded-lg bg-background font-mono"
                      placeholder="Enter Card POS Ref / Auth Code..."
                      value={formData.cardReference}
                      onChange={(e) =>
                        setFormData({ ...formData, cardReference: e.target.value })
                      }
                      required
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t bg-muted/10 flex gap-3 shrink-0">
              <Button
                type="button"
                variant="ghost"
                className="flex-1"
                onClick={() => setShowCollectDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1 gap-2">
                <CheckCircle2 className="h-4 w-4" /> Confirm &amp; Generate Receipt
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt Area (portaled to body for clean single-page printing) */}
      {isMounted &&
        createPortal(
          <div className="hidden print:block bg-white p-8" id="printable-receipt">
            <style
              dangerouslySetInnerHTML={{
                __html: `
                  @media print {
                    body > *:not(#printable-receipt) { display: none !important; }
                    html, body {
                      height: auto !important;
                      margin: 0 !important;
                      padding: 0 !important;
                      background: white !important;
                    }
                    #printable-receipt {
                      display: block !important;
                      position: static !important;
                      width: 100% !important;
                      background: white !important;
                    }
                    @page { size: auto; margin: 10mm; }
                  }
                `,
              }}
            />
            <div className="max-w-[800px] mx-auto border-2 border-black p-8 bg-white text-black">
              <div className="flex justify-between items-start border-b-2 border-black pb-6 mb-6">
                <div className="space-y-1">
                  <h1 className="text-2xl font-black uppercase tracking-tighter">
                    {activeSchool?.name || schoolName || 'SCHOOL ERP'}
                  </h1>
                  {activeSchool?.address && (
                    <p className="text-xs font-bold uppercase">{activeSchool.address}</p>
                  )}
                  {(activeSchool?.phone || activeSchool?.email) && (
                    <p className="text-xs font-bold uppercase">
                      {activeSchool?.phone ? `Phone: ${activeSchool.phone}` : ''}
                      {activeSchool?.phone && activeSchool?.email ? ' | ' : ''}
                      {activeSchool?.email ? `Email: ${activeSchool.email}` : ''}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <h2 className="text-xl font-black bg-black text-white px-4 py-1 inline-block mb-2">
                    FEE RECEIPT
                  </h2>
                  <p className="text-sm font-mono font-bold tracking-widest">
                    {selectedPayment?.id}
                  </p>
                  <p className="text-[10px] font-black uppercase mt-1">
                    Status: {selectedPayment?.status}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-12 mb-8">
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] font-black uppercase text-gray-500">Student Name</p>
                    <p className="text-lg font-black uppercase">{selectedPayment?.student}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase text-gray-500">
                      Admission Number
                    </p>
                    <p className="text-sm font-mono font-bold">
                      {selectedPayment?.admissionNumber}
                    </p>
                  </div>
                </div>
                <div className="space-y-3 text-right">
                  <div>
                    <p className="text-[10px] font-black uppercase text-gray-500">Class</p>
                    <p className="text-sm font-black uppercase">
                      {formatClassWithYear(
                        resolveClassName(selectedPayment?.class),
                        selectedPayment?.academicYear || academicYear
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase text-gray-500">Receipt Date</p>
                    <p className="text-sm font-bold">{selectedPayment?.date}</p>
                  </div>
                </div>
              </div>

              <div className="border-t border-b border-black py-4 mb-8">
                <table className="w-full">
                  <thead>
                    <tr className="text-[10px] font-black uppercase border-b border-black/10">
                      <th className="py-2 text-left">Description</th>
                      <th className="py-2 text-left">Payment Mode</th>
                      <th className="py-2 text-right">Amount Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="text-sm font-bold">
                      <td className="py-4">{selectedPayment?.type}</td>
                      <td className="py-4">{selectedPayment?.mode}</td>
                      <td className="py-4 text-right font-mono text-lg">
                        ₹{(selectedPayment?.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                  {selectedPayment?.balanceAfterPayment !== undefined && (
                    <tfoot>
                      <tr className="border-t border-black">
                        <td colSpan={2} className="py-3 text-right font-bold uppercase text-xs">
                          Remaining Balance
                        </td>
                        <td className="py-3 text-right font-bold font-mono text-base">
                          ₹{selectedPayment.balanceAfterPayment.toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="grid grid-cols-2 gap-8 mb-8">
                <div className="p-4 bg-gray-50 border border-black/10 rounded">
                  <p className="text-[10px] font-black uppercase text-gray-500 mb-1">
                    Transaction Reference
                  </p>
                  <p className="text-xs font-mono font-bold">
                    {formatPaymentReference(selectedPayment)}
                  </p>
                  <p className="text-[10px] text-gray-600 mt-1">
                    {selectedPayment?.paidByRole === 'PARENT'
                      ? 'Paid Online via Parent Portal'
                      : `Collected by ${selectedPayment?.collectedBy || 'School Admin'}`}
                  </p>
                </div>
                <div className="flex flex-col justify-end text-right">
                  <div className="h-12 w-32 border-b border-black ml-auto mb-2 opacity-25" />
                  <p className="text-[10px] font-black uppercase tracking-widest">
                    Authorized Signatory
                  </p>
                </div>
              </div>

              <div className="text-center pt-6 border-t border-black/10 text-[9px] font-bold uppercase tracking-widest text-gray-400">
                System Generated Fee Receipt • {selectedPayment?.id}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
