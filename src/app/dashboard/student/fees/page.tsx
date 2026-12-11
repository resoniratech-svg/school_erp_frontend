'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  Receipt,
  CreditCard,
  Smartphone,
  Printer,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { formatClassWithYear } from '@/hooks/useSchoolClasses';
import {
  computeFeeItemBalances,
  PaymentRecord,
  useFeeStore,
} from '@/stores/fee.store';
import { useSchoolStore } from '@/stores/school.store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const PARENT_PAYMENT_MODES = ['PhonePe', 'Google Pay'] as const;

function formatReceiptRef(payment: PaymentRecord | null): string {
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

export default function StudentFeesPage() {
  const {
    schoolId,
    schoolName,
    studentId,
    studentName,
    studentClass,
    studentClassWithYear,
    studentAcademicYear,
    rollNo,
    admissionNo,
    parentName,
    feeData,
  } = useParentStudentData();

  const { schools } = useSchoolStore();
  const { collectPayment } = useFeeStore();

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) || null,
    [schools, schoolId]
  );

  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'PhonePe' | 'Google Pay'>('PhonePe');
  const [payFeeType, setPayFeeType] = useState('');
  const [utrNumber, setUtrNumber] = useState('');

  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);

  const availableFeeTypes = useMemo(() => {
    let rawItems: { label: string; amount: number }[] = [];
    if (
      feeData.override?.mode === 'CUSTOM' &&
      feeData.override.customCategories &&
      feeData.override.customCategories.length > 0
    ) {
      rawItems = feeData.override.customCategories.map((c) => ({
        label: c.category,
        amount: c.amount,
      }));
    } else {
      const byName = new Map<string, number>();
      for (const structure of feeData.structures) {
        for (const cat of structure.categories || []) {
          const clean = (cat.category || '').trim();
          if (!clean) continue;
          byName.set(clean, (byName.get(clean) || 0) + (cat.amount || 0));
        }
      }
      rawItems = Array.from(byName.entries()).map(([label, amount]) => ({
        label,
        amount,
      }));
    }

    return computeFeeItemBalances(
      rawItems,
      feeData.payments,
      feeData.totalAmount,
      feeData.paidAmount
    );
  }, [
    feeData.override,
    feeData.structures,
    feeData.payments,
    feeData.totalAmount,
    feeData.paidAmount,
  ]);

  const openPayDialog = () => {
    const firstPendingItem = availableFeeTypes.find((i) => i.remainingAmount > 0);
    setPayAmount(feeData.dueAmount > 0 ? String(feeData.dueAmount) : '');
    setPayMode('PhonePe');
    setPayFeeType(
      firstPendingItem?.label || availableFeeTypes[0]?.label || 'Fee Payment'
    );
    setUtrNumber('');
    setShowPayModal(true);
  };

  const parsedPayAmount = Number.parseFloat(payAmount);
  const balanceAfterPay =
    !Number.isNaN(parsedPayAmount) && parsedPayAmount > 0
      ? Math.max(0, feeData.dueAmount - parsedPayAmount)
      : feeData.dueAmount;

  const handleParentPaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !studentName) {
      toast.error('Student or school profile is missing.');
      return;
    }
    if (Number.isNaN(parsedPayAmount) || parsedPayAmount <= 0) {
      toast.error('Please enter a valid payment amount greater than 0.');
      return;
    }
    if (parsedPayAmount > feeData.dueAmount) {
      toast.error(
        `Amount cannot exceed pending balance (${formatCurrency(feeData.dueAmount)}).`
      );
      return;
    }
    if (!utrNumber.trim()) {
      toast.error(`Please enter your ${payMode} UPI Transaction / UTR ID.`);
      return;
    }

    const receipt = collectPayment({
      tenantId: schoolId,
      studentId: studentId || undefined,
      student: studentName,
      admissionNumber: admissionNo || '-',
      class: studentClass || '-',
      type: payFeeType,
      amount: parsedPayAmount,
      date: new Date().toISOString().split('T')[0],
      mode: payMode,
      status: 'Success',
      utrNumber: utrNumber.trim(),
      paidByRole: 'PARENT',
      collectedBy: parentName,
      balanceAfterPayment: balanceAfterPay,
    });

    setShowPayModal(false);
    toast.success(
      `Paid ${formatCurrency(parsedPayAmount)} via ${payMode} (Receipt: ${receipt.id})`
    );
    setSelectedReceipt(receipt);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Fee Details
            </h1>
            {studentClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {studentName} • {studentClassWithYear}
                {rollNo ? ` • Roll #${rollNo}` : ''}
                {admissionNo ? ` • Adm: ${admissionNo}` : ''}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Live fee summary, online payment, and payment receipts for {studentName} (Parent:{' '}
            {parentName}){schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>

        {feeData.dueAmount > 0 && (
          <Button onClick={openPayDialog} className="gap-2 self-start sm:self-auto">
            <Smartphone className="w-4 h-4" />
            Pay Fee ({formatCurrency(feeData.dueAmount)})
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Fee</p>
              <p className="text-2xl font-bold mt-1">
                {formatCurrency(feeData.totalAmount)}
              </p>
              {feeData.discountAmount > 0 && (
                <p className="text-xs text-emerald-600 font-medium mt-1">
                  Class Fee {formatCurrency(feeData.baseAmount)} • Discount -
                  {formatCurrency(feeData.discountAmount)}
                  {feeData.discountReason ? ` (${feeData.discountReason})` : ''}
                </p>
              )}
            </div>
            <div className="p-3 rounded-full bg-primary/10 text-primary">
              <IndianRupee className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Paid Amount</p>
              <p className="text-2xl font-bold mt-1 text-green-600">
                {formatCurrency(feeData.paidAmount)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-green-100 text-green-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Pending Due</p>
              <p className="text-2xl font-bold mt-1 text-red-600">
                {formatCurrency(feeData.dueAmount)}
              </p>
            </div>
            <div className="p-3 rounded-full bg-red-100 text-red-600">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Fee Structure for Student's Class */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              Fee Structure ({studentClassWithYear || 'Class'})
            </CardTitle>
            <CardDescription>
              Configured fee items for {studentClassWithYear || 'your class'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {feeData.override?.mode === 'CUSTOM' && feeData.override.customCategories ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-lg border border-primary/30 bg-primary/5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">
                        Individual Fee Structure ({studentName})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {feeData.discountReason || 'Customized for student'}
                      </p>
                    </div>
                    <p className="font-bold text-sm">
                      {formatCurrency(feeData.totalAmount)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t text-xs text-muted-foreground">
                    {feeData.override.customCategories.map((cat) => (
                      <span key={cat.category}>
                        {cat.category}: {formatCurrency(cat.amount)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : feeData.structures.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center border border-dashed rounded-lg">
                No fee structure configured for {studentClassWithYear || 'this class'} yet.
              </p>
            ) : (
              <div className="space-y-3">
                {feeData.structures.map((structure) => (
                  <div key={structure.id} className="p-3 rounded-lg border space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-sm">
                          {formatClassWithYear(
                            structure.className || studentClass || 'Class Fee',
                            structure.academicYear || studentAcademicYear
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Academic Year: {structure.academicYear}
                        </p>
                      </div>
                      <p className="font-bold text-sm">
                        {formatCurrency(structure.totalAmount)}
                      </p>
                    </div>
                    {structure.categories?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1 border-t text-xs text-muted-foreground">
                        {structure.categories.map((cat) => (
                          <span key={cat.category}>
                            {cat.category}: {formatCurrency(cat.amount)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {feeData.discountAmount > 0 && (
                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Student Discount / Concession Applied
                      </p>
                      {feeData.discountReason && (
                        <p className="text-emerald-600/80 mt-0.5">{feeData.discountReason}</p>
                      )}
                    </div>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      - {formatCurrency(feeData.discountAmount)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment History & Receipts */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Payment History &amp; Receipts
            </CardTitle>
            <CardDescription>
              Recorded payments and receipts for {studentName}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {feeData.payments.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center border border-dashed rounded-lg">
                No fee payments recorded for {studentName} yet.
              </p>
            ) : (
              <div className="space-y-3">
                {feeData.payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border hover:bg-muted/20 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm">{payment.type}</p>
                        <Badge variant="outline" className="text-[10px]">
                          {payment.mode}
                        </Badge>
                        <span className="text-[11px] font-mono text-primary font-semibold">
                          {payment.id}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {payment.date} • {formatReceiptRef(payment)} •{' '}
                        {payment.paidByRole === 'PARENT' ? 'Parent Portal' : 'School Admin'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <div className="text-left sm:text-right">
                        <p className="font-bold text-sm text-emerald-600">
                          {formatCurrency(payment.amount)}
                        </p>
                        {payment.balanceAfterPayment !== undefined && (
                          <p className="text-[11px] text-muted-foreground">
                            Bal: {formatCurrency(payment.balanceAfterPayment)}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1.5 text-xs"
                        onClick={() => setSelectedReceipt(payment)}
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        Receipt
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Parent Pay Fee Modal (PhonePe / Google Pay) */}
      <Dialog open={showPayModal} onOpenChange={setShowPayModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-primary" />
              Pay Fee Online — {studentName}
            </DialogTitle>
            <DialogDescription>
              Pay full or partial fee balance via PhonePe or Google Pay.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleParentPaySubmit} className="space-y-4">
            <div className="rounded-xl border bg-muted/40 p-3.5 grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <p className="text-muted-foreground">Net Fee</p>
                <p className="font-bold font-mono">{formatCurrency(feeData.totalAmount)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Paid</p>
                <p className="font-bold font-mono text-green-600">
                  {formatCurrency(feeData.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Due Balance</p>
                <p className="font-bold font-mono text-red-600">
                  {formatCurrency(feeData.dueAmount)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="parentPayAmount">Amount to Pay (₹) *</Label>
                <Input
                  id="parentPayAmount"
                  type="number"
                  min={1}
                  max={feeData.dueAmount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="parentPayType">Fee Type</Label>
                <select
                  id="parentPayType"
                  value={payFeeType}
                  onChange={(e) => setPayFeeType(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  required
                >
                  {availableFeeTypes.length === 0 ? (
                    <option value="Fee Payment">Fee Payment</option>
                  ) : (
                    availableFeeTypes.map((item) => (
                      <option
                        key={item.label}
                        value={item.label}
                        disabled={item.remainingAmount === 0 && feeData.dueAmount > 0}
                      >
                        {item.label}{' '}
                        {item.remainingAmount === 0
                          ? '(Paid)'
                          : `(Remaining: ${formatCurrency(item.remainingAmount)})`}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Select UPI App *</Label>
              <div className="grid grid-cols-2 gap-3">
                {PARENT_PAYMENT_MODES.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPayMode(method)}
                    className={`py-2.5 px-4 rounded-xl border text-sm font-semibold transition-all ${
                      payMode === method
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background hover:bg-muted text-foreground'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="parentPayUtr">{payMode} UPI Transaction / UTR ID *</Label>
              <Input
                id="parentPayUtr"
                placeholder="Enter 12-digit UPI Ref / UTR ID..."
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                required
              />
            </div>

            <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Remaining Balance After Payment</span>
              <span className="font-mono font-bold text-foreground">
                {formatCurrency(balanceAfterPay)}
              </span>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowPayModal(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Pay &amp; Generate Receipt
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Parent Receipt Dialog */}
      <Dialog
        open={Boolean(selectedReceipt)}
        onOpenChange={(open) => !open && setSelectedReceipt(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between pr-6">
              <span>Fee Payment Receipt</span>
              <Badge variant="secondary" className="font-mono">
                {selectedReceipt?.id}
              </Badge>
            </DialogTitle>
            <DialogDescription>
              {activeSchool?.name || schoolName || 'School ERP'} • Official Payment Receipt
            </DialogDescription>
          </DialogHeader>

          {selectedReceipt && (
            <div className="space-y-4 text-sm">
              <div className="rounded-xl border bg-muted/30 p-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Student Name</p>
                  <p className="font-semibold">{selectedReceipt.student}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Parent / Guardian</p>
                  <p className="font-semibold">{parentName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Class &amp; Admission No.</p>
                  <p className="font-semibold">
                    {selectedReceipt.class} • Adm: {selectedReceipt.admissionNumber}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment Date</p>
                  <p className="font-semibold">{selectedReceipt.date}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment Method</p>
                  <p className="font-semibold">{selectedReceipt.mode}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Transaction Reference</p>
                  <p className="font-mono font-semibold break-all">
                    {formatReceiptRef(selectedReceipt)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Fee Category</span>
                  <span className="font-medium">{selectedReceipt.type}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-emerald-600">
                  <span>Amount Paid</span>
                  <span className="font-mono">{formatCurrency(selectedReceipt.amount)}</span>
                </div>
                {selectedReceipt.balanceAfterPayment !== undefined && (
                  <div className="flex justify-between pt-2 border-t text-xs">
                    <span className="text-muted-foreground">Remaining Balance After Payment</span>
                    <span className="font-mono font-semibold text-red-600">
                      {formatCurrency(selectedReceipt.balanceAfterPayment)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedReceipt(null)}
            >
              Close
            </Button>
            <Button type="button" className="gap-2" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              Print Receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Parent Receipt */}
      <div
        className="hidden print:block fixed inset-0 bg-white z-[9999] p-8"
        id="parent-printable-receipt"
      >
        <style
          dangerouslySetInnerHTML={{
            __html: `
              @media print {
                body * { visibility: hidden; }
                #parent-printable-receipt, #parent-printable-receipt * { visibility: visible; }
                #parent-printable-receipt {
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
        {selectedReceipt && (
          <div className="max-w-[750px] mx-auto border-2 border-black p-8 text-black bg-white space-y-6">
            <div className="flex justify-between items-start border-b-2 border-black pb-4">
              <div>
                <h1 className="text-2xl font-black uppercase">
                  {activeSchool?.name || schoolName || 'SCHOOL ERP'}
                </h1>
                {activeSchool?.address && <p className="text-xs">{activeSchool.address}</p>}
              </div>
              <div className="text-right">
                <p className="font-black bg-black text-white px-3 py-1 text-sm inline-block">
                  FEE RECEIPT
                </p>
                <p className="font-mono font-bold text-sm mt-1">{selectedReceipt.id}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold">Student</p>
                <p className="font-bold">
                  {selectedReceipt.student} (
                  {formatClassWithYear(
                    selectedReceipt.class,
                    selectedReceipt.academicYear || studentAcademicYear
                  )}
                  )
                </p>
                <p className="text-xs">Adm: {selectedReceipt.admissionNumber}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 uppercase font-bold">Parent</p>
                <p className="font-bold">{parentName}</p>
                <p className="text-xs">Date: {selectedReceipt.date}</p>
              </div>
            </div>
            <div className="border-t border-b border-black py-4 space-y-2 text-sm">
              <div className="flex justify-between font-bold">
                <span>
                  {selectedReceipt.type} ({selectedReceipt.mode})
                </span>
                <span className="font-mono">{formatCurrency(selectedReceipt.amount)}</span>
              </div>
              <p className="text-xs font-mono">{formatReceiptRef(selectedReceipt)}</p>
              {selectedReceipt.balanceAfterPayment !== undefined && (
                <div className="flex justify-between text-xs pt-2 border-t border-black/20">
                  <span>Remaining Balance</span>
                  <span className="font-mono font-bold">
                    {formatCurrency(selectedReceipt.balanceAfterPayment)}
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
