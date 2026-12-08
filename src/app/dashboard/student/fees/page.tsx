'use client';

import {
  CheckCircle2,
  Clock,
  IndianRupee,
  Receipt,
  CreditCard,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function StudentFeesPage() {
  const {
    schoolName,
    studentName,
    studentClass,
    rollNo,
    admissionNo,
    parentName,
    feeData,
  } = useParentStudentData();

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
                {studentName} • {studentClass}
                {rollNo ? ` • Roll #${rollNo}` : ''}
                {admissionNo ? ` • Adm: ${admissionNo}` : ''}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Live fee summary and payment history for {studentName} (Parent: {parentName})
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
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
              Fee Structure ({studentClass || 'Class'})
            </CardTitle>
            <CardDescription>
              Configured fee items for {studentClass || 'your class'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {feeData.structures.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center border border-dashed rounded-lg">
                No fee structure configured for {studentClass || 'this class'} yet.
              </p>
            ) : (
              <div className="space-y-3">
                {feeData.structures.map((structure) => (
                  <div
                    key={structure.id}
                    className="p-3 rounded-lg border space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-sm">
                          {structure.className || studentClass || 'Class Fee'}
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
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment History */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Payment History
            </CardTitle>
            <CardDescription>
              Recorded payments for {studentName}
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
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div>
                      <p className="font-semibold text-sm">{payment.type}</p>
                      <p className="text-xs text-muted-foreground">
                        {payment.date} • {payment.mode}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm">
                        {formatCurrency(payment.amount)}
                      </p>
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
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
