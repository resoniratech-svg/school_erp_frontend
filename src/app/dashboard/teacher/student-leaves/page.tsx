'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Check,
  CheckCircle,
  Clock,
  FileText,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useResolvedTeacherClass } from '@/hooks/useSchoolClasses';
import {
  matchesAcademicYearScope,
  matchesTenantAndYearScope,
} from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';
import { useLeaveStore } from '@/stores/leave.store';
import { LeaveStatus } from '@/types/leave';
import { LeaveStatusBadge } from '@/components/leave/LeaveStatusBadge';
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

export default function TeacherStudentLeavesPage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const { assignedClass, assignedClassWithYear, matchesClass } = useResolvedTeacherClass();
  const { students } = useStudentStore();
  const { persistedStudentLeaves, approveLeave, rejectLeave } = useLeaveStore();

  const [statusFilter, setStatusFilter] = useState<'ALL' | LeaveStatus>('ALL');
  const [search, setSearch] = useState('');
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const classStudentIds = useMemo(() => {
    if (!assignedClass) return new Set<string>();
    return new Set(
      students
        .filter(
          (s) =>
            matchesTenantAndYearScope(s, schoolId, academicYear) &&
            matchesClass(s.class, assignedClass)
        )
        .map((s) => s.id)
    );
  }, [students, schoolId, academicYear, assignedClass, matchesClass]);

  const classLeaves = useMemo(() => {
    if (!assignedClass) return [];
    return persistedStudentLeaves.filter((leave) => {
      if (schoolId && leave.tenantId && leave.tenantId !== schoolId) return false;
      if (!matchesAcademicYearScope(leave, academicYear)) return false;
      return (
        (leave.className &&
          matchesClass(leave.className, assignedClass)) ||
        (leave.studentId ? classStudentIds.has(leave.studentId) : false)
      );
    });
  }, [persistedStudentLeaves, assignedClass, schoolId, academicYear, matchesClass, classStudentIds]);

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classLeaves.filter((leave) => {
      if (statusFilter !== 'ALL' && leave.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (leave.studentName || leave.userName || '').toLowerCase().includes(q) ||
        (leave.parentName || '').toLowerCase().includes(q) ||
        (leave.rollNo || '').toLowerCase().includes(q) ||
        (leave.reason || '').toLowerCase().includes(q)
      );
    });
  }, [classLeaves, statusFilter, search]);

  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const leave of classLeaves) {
      if (leave.status === 'PENDING') pending++;
      else if (leave.status === 'APPROVED') approved++;
      else if (leave.status === 'REJECTED') rejected++;
    }
    return {
      total: classLeaves.length,
      pending,
      approved,
      rejected,
    };
  }, [classLeaves]);

  const handleConfirmReject = async () => {
    if (!rejectTargetId || !rejectionReason.trim()) {
      toast.error('Please enter a reason for rejecting this leave.');
      return;
    }
    await rejectLeave(rejectTargetId, rejectionReason.trim());
    setRejectTargetId(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Student Leaves
          </h1>
          {assignedClass && (
            <Badge variant="secondary" className="text-xs font-semibold">
              {assignedClassWithYear || assignedClass}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Review, approve, or reject leave applications submitted from the Parent Portal for{' '}
          {assignedClassWithYear || assignedClass || 'your assigned class'}
          {schoolName ? ` in ${schoolName}` : ''}.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Total Applications</p>
              <p className="text-2xl font-bold mt-1">{stats.total}</p>
            </div>
            <FileText className="w-5 h-5 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Pending Approval</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">{stats.pending}</p>
            </div>
            <Clock className="w-5 h-5 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Approved</p>
              <p className="text-2xl font-bold mt-1 text-green-600">{stats.approved}</p>
            </div>
            <CheckCircle className="w-5 h-5 text-green-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Rejected</p>
              <p className="text-2xl font-bold mt-1 text-red-600">{stats.rejected}</p>
            </div>
            <XCircle className="w-5 h-5 text-red-600" />
          </CardContent>
        </Card>
      </div>

      {/* Leave Applications Table */}
      <Card>
        <CardHeader className="pb-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle>
                Leave Requests ({assignedClassWithYear || assignedClass || 'Class'})
              </CardTitle>
              <CardDescription>
                Approve or reject student leave applications from parents.
              </CardDescription>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search student, parent, reason..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                  statusFilter === status
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground hover:bg-muted'
                )}
              >
                {status === 'ALL'
                  ? `All (${stats.total})`
                  : status === 'PENDING'
                    ? `Pending (${stats.pending})`
                    : status === 'APPROVED'
                      ? `Approved (${stats.approved})`
                      : `Rejected (${stats.rejected})`}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {!assignedClass ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-medium">No Class Assigned</p>
              <p className="text-sm text-muted-foreground">
                Ask your School Admin to assign a class to your teacher account.
              </p>
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 text-muted-foreground text-xs uppercase">
                  <tr>
                    <th className="h-11 px-4 font-medium">Student</th>
                    <th className="h-11 px-4 font-medium">Parent</th>
                    <th className="h-11 px-4 font-medium">Dates</th>
                    <th className="h-11 px-4 font-medium">Reason</th>
                    <th className="h-11 px-4 font-medium">Status</th>
                    <th className="h-11 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground">
                        No student leave requests found for {assignedClass}.
                      </td>
                    </tr>
                  ) : (
                    filteredLeaves.map((leave) => (
                      <tr key={leave.id} className="hover:bg-muted/40 transition-colors">
                        <td className="p-4 whitespace-nowrap">
                          <p className="font-semibold">
                            {leave.studentName || leave.userName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {leave.rollNo ? `Roll #${leave.rollNo}` : assignedClass}
                          </p>
                        </td>
                        <td className="p-4 text-muted-foreground whitespace-nowrap">
                          {leave.parentName || '—'}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <div className="text-xs text-muted-foreground space-y-0.5">
                            <p>From: {format(new Date(leave.fromDate), 'dd MMM yyyy')}</p>
                            <p>To: {format(new Date(leave.toDate), 'dd MMM yyyy')}</p>
                          </div>
                        </td>
                        <td className="p-4 max-w-xs">
                          <p>{leave.reason}</p>
                          {leave.rejectionReason && (
                            <p className="text-xs text-red-600 mt-0.5">
                              Remark: {leave.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="p-4">
                          <LeaveStatusBadge status={leave.status} />
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          {leave.status === 'PENDING' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                className="bg-green-600 hover:bg-green-700 h-8 px-2.5 gap-1 text-xs"
                                onClick={() => approveLeave(leave.id)}
                                title="Approve Leave"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                className="h-8 px-2.5 gap-1 text-xs"
                                onClick={() => {
                                  setRejectTargetId(leave.id);
                                  setRejectionReason('');
                                }}
                                title="Reject Leave"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reject Reason Modal */}
      <Dialog
        open={Boolean(rejectTargetId)}
        onOpenChange={(open) => !open && setRejectTargetId(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Student Leave</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this leave application (visible in the Parent Portal).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="teacherRejectReason">Rejection Reason</Label>
            <Input
              id="teacherRejectReason"
              placeholder="e.g. Exam scheduled on these dates"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTargetId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={!rejectionReason.trim()}
            >
              Reject Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
