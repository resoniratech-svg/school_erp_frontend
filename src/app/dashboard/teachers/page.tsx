'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { addDays, format, isValid, parseISO, subDays } from 'date-fns';
import {
  decodeClassYearValue,
  getTeacherClassForYear,
  getTeacherPrimaryClassEntry,
  useTeacherStore,
} from '@/stores/teacher.store';
import {
  formatClassWithYear,
  useAllSchoolClassOptions,
  useSchoolClasses,
} from '@/hooks/useSchoolClasses';
import { DEFAULT_ACADEMIC_YEAR } from '@/stores/school.store';
import {
  TeacherAttendanceStatus,
  useTeacherAttendanceStore,
} from '@/stores/teacher-attendance.store';
import { useLeaveStore } from '@/stores/leave.store';
import { LeaveStatusBadge } from '@/components/leave/LeaveStatusBadge';
import { matchesTenantScope } from '@/stores/school.store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Search,
  Filter,
  Eye,
  EyeOff,
  Copy,
  Check,
  KeyRound,
  Power,
  Trash2,
  RefreshCw,
  Users,
  ClipboardCheck,
  FileText,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Save,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { useAuthStore, useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { cn } from '@/lib/utils';

type TeacherModuleTab = 'all' | 'attendance' | 'leaves';

export default function TeacherListPage() {
  const { user } = useAuthStore();
  const {
    teachers,
    allTeachers,
    isLoading,
    fetchTeachers,
    addTeacher,
    toggleTeacherStatus,
    resetTeacherPassword,
    deleteTeacher,
    filters,
    setSearch,
    setStatusFilter,
  } = useTeacherStore();
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const { resolveClassName } = useSchoolClasses();
  const allSchoolClassOptions = useAllSchoolClassOptions();

  const { records: attendanceRecords, saveTeacherAttendance } =
    useTeacherAttendanceStore();
  const { persistedTeacherLeaves, approveLeave, rejectLeave } = useLeaveStore();

  const [activeTab, setActiveTab] = useState<TeacherModuleTab>('all');

  // Create Teacher Login Dialog
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    assignedClass: '',
    password: '',
    confirmPassword: '',
  });

  // Reset Password Dialog
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Revealed passwords & copied state
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Teacher Attendance state
  const [attendanceDate, setAttendanceDate] = useState<string>(() =>
    format(new Date(), 'yyyy-MM-dd')
  );
  const [attendanceDrafts, setAttendanceDrafts] = useState<
    Record<string, TeacherAttendanceStatus | undefined>
  >({});
  const [attendanceDirty, setAttendanceDirty] = useState(false);

  // Teacher Leave Reject Dialog
  const [rejectLeaveId, setRejectLeaveId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers, schoolId]);

  // Scoped faculty list (unfiltered by All Teachers status dropdown)
  const schoolTeachers = useMemo(() => {
    return allTeachers
      .filter((t) => matchesTenantScope(t, schoolId))
      .sort((a, b) => {
        const clsA = Number.parseInt(
          (getTeacherClassForYear(a, academicYear) || '').replace(/\D+/g, ''),
          10
        );
        const clsB = Number.parseInt(
          (getTeacherClassForYear(b, academicYear) || '').replace(/\D+/g, ''),
          10
        );
        if (!Number.isNaN(clsA) && !Number.isNaN(clsB) && clsA !== clsB) {
          return clsA - clsB;
        }
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      });
  }, [allTeachers, schoolId, academicYear]);

  // Sync teacher attendance drafts on date / school / stored records change
  useEffect(() => {
    const nextDrafts: Record<string, TeacherAttendanceStatus | undefined> = {};
    for (const teacher of schoolTeachers) {
      const existing = attendanceRecords.find(
        (r) =>
          r.teacherId === teacher.id &&
          r.date === attendanceDate &&
          (!schoolId || r.tenantId === schoolId)
      );
      nextDrafts[teacher.id] = existing?.status;
    }
    setAttendanceDrafts(nextDrafts);
    setAttendanceDirty(false);
  }, [schoolTeachers, attendanceRecords, attendanceDate, schoolId]);

  const parsedAttendanceDate = useMemo(() => {
    const d = parseISO(attendanceDate);
    return isValid(d) ? d : new Date();
  }, [attendanceDate]);

  const formattedAttendanceDate = format(parsedAttendanceDate, 'dd MMM yyyy');
  const formattedAttendanceDay = format(parsedAttendanceDate, 'EEEE');

  const handleShiftAttendanceDate = (delta: number) => {
    const base = isValid(parseISO(attendanceDate))
      ? parseISO(attendanceDate)
      : new Date();
    const next = delta >= 0 ? addDays(base, delta) : subDays(base, Math.abs(delta));
    setAttendanceDate(format(next, 'yyyy-MM-dd'));
  };

  const setTeacherAttendanceStatus = (
    teacherId: string,
    status: TeacherAttendanceStatus
  ) => {
    setAttendanceDrafts((prev) => ({ ...prev, [teacherId]: status }));
    setAttendanceDirty(true);
  };

  const handleSaveTeacherAttendance = () => {
    if (!schoolId) {
      toast.error('Please select a school first.');
      return;
    }
    if (schoolTeachers.length === 0) {
      toast.error('No teachers found in this school.');
      return;
    }
    saveTeacherAttendance({
      tenantId: schoolId,
      date: attendanceDate,
      updatedBy: user?.id,
      entries: schoolTeachers.map((teacher) => ({
        teacherId: teacher.id,
        status: attendanceDrafts[teacher.id],
      })),
    });
    setAttendanceDirty(false);
    toast.success(`Teacher attendance saved for ${formattedAttendanceDate}`);
  };

  const attendanceSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const teacher of schoolTeachers) {
      const status = attendanceDrafts[teacher.id];
      if (status === 'PRESENT') present++;
      else if (status === 'ABSENT') absent++;
      else if (status === 'LATE') late++;
    }
    return {
      total: schoolTeachers.length,
      present,
      absent,
      late,
      unmarked: schoolTeachers.length - present - absent - late,
    };
  }, [schoolTeachers, attendanceDrafts]);

  // Scoped Teacher Leaves
  const schoolTeacherLeaves = useMemo(() => {
    const teacherIds = new Set(schoolTeachers.map((t) => t.id));
    return persistedTeacherLeaves.filter((leave) => {
      if (schoolId && leave.tenantId) {
        return leave.tenantId === schoolId;
      }
      if (leave.userId && teacherIds.has(leave.userId)) return true;
      return !schoolId;
    });
  }, [persistedTeacherLeaves, schoolTeachers, schoolId]);

  const pendingTeacherLeavesCount = useMemo(
    () => schoolTeacherLeaves.filter((l) => l.status === 'PENDING').length,
    [schoolTeacherLeaves]
  );

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 8; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
  };

  const openCreateModal = () => {
    setFormData({
      name: '',
      email: '',
      assignedClass: '',
      password: '',
      confirmPassword: '',
    });
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowCreateDialog(true);
  };

  const handleCreateTeacherLogin = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      toast.error('Please enter teacher name');
      return;
    }
    if (!formData.assignedClass) {
      toast.error('Please select a class');
      return;
    }
    if (formData.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error('Password and Confirm Password do not match');
      return;
    }

    const { className: chosenClass, academicYear: chosenYear } =
      decodeClassYearValue(formData.assignedClass, academicYear);

    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');

    try {
      addTeacher({
        firstName,
        lastName,
        email: formData.email,
        password: formData.password,
        assignedClass: chosenYear === DEFAULT_ACADEMIC_YEAR ? chosenClass : undefined,
        assignedClassByYear: { [chosenYear]: chosenClass },
        phone: '',
        specialization: chosenClass,
        joinDate: new Date().toISOString().split('T')[0],
        status: 'ACTIVE',
        qualifications: [],
      });

      toast.success(
        `Teacher login created for ${trimmedName} (${formatClassWithYear(chosenClass, chosenYear)})!`
      );
      setShowCreateDialog(false);
      setActiveTab('all');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create teacher login');
    }
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetId || newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    resetTeacherPassword(resetTargetId, newPassword);
    toast.success('Teacher password updated');
    setResetTargetId(null);
    setNewPassword('');
  };

  const handleCopyCredentials = (id: string, email: string, password?: string) => {
    navigator.clipboard.writeText(
      `Email: ${email}\nPassword: ${password || '(not set)'}`
    );
    setCopiedId(id);
    toast.success('Teacher credentials copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleConfirmRejectLeave = async () => {
    if (!rejectLeaveId || !rejectionReason.trim()) {
      toast.error('Please provide a rejection reason.');
      return;
    }
    await rejectLeave(rejectLeaveId, rejectionReason.trim());
    setRejectLeaveId(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Teachers</h1>
          <p className="text-muted-foreground">
            Manage class teachers (Class 1–Class 10), daily teacher attendance, and staff leaves
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
        {!isSuperAdmin && (
          <Button className="gap-2" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Create Teacher Login
          </Button>
        )}
      </div>

      {/* Module Tabs: All Teachers | Attendance | Leave Management */}
      <div className="flex flex-wrap items-center gap-2 border-b">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
            activeTab === 'all'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <Users className="w-4 h-4" />
          All Teachers
          <Badge variant="secondary" className="text-xs px-1.5 py-0">
            {schoolTeachers.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
            activeTab === 'attendance'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <ClipboardCheck className="w-4 h-4" />
          Attendance
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('leaves')}
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
            activeTab === 'leaves'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <FileText className="w-4 h-4" />
          Leaves
          {pendingTeacherLeavesCount > 0 ? (
            <Badge className="text-xs px-1.5 py-0 bg-amber-500 hover:bg-amber-500 text-white">
              {pendingTeacherLeavesCount}
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-xs px-1.5 py-0">
              {schoolTeacherLeaves.length}
            </Badge>
          )}
        </button>
      </div>

      {/* TAB 1: ALL TEACHERS */}
      {activeTab === 'all' && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row gap-4 justify-between">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, email, or class..."
                  className="pl-9"
                  value={filters.search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-2">
                      <Filter className="h-4 w-4" />
                      Status: {filters.status === 'ALL' ? 'All' : filters.status}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setStatusFilter('ALL')}>All</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setStatusFilter('ACTIVE')}>
                      Active
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setStatusFilter('INACTIVE')}>
                      Inactive
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setStatusFilter('ON_LEAVE')}>
                      On Leave
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="h-12 px-4 font-medium align-middle">Teacher</th>
                    <th className="h-12 px-4 font-medium align-middle">Login Credentials</th>
                    <th className="h-12 px-4 font-medium align-middle">Assigned Class</th>
                    <th className="h-12 px-4 font-medium align-middle">Status</th>
                    <th className="h-12 px-4 font-medium align-middle text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="h-24 text-center">
                        Loading...
                      </td>
                    </tr>
                  ) : teachers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="h-24 text-center text-muted-foreground">
                        {isSuperAdmin
                          ? 'No teachers created in this school yet.'
                          : 'No teachers found. Click "Create Teacher Login" to add a class teacher.'}
                      </td>
                    </tr>
                  ) : (
                    teachers.map((teacher) => {
                      const isRevealed = !!revealedIds[teacher.id];
                      const initials = `${teacher.firstName?.[0] || ''}${teacher.lastName?.[0] || ''}`.toUpperCase();

                      return (
                        <tr
                          key={teacher.id}
                          className="border-t hover:bg-muted/50 transition-colors"
                        >
                          <td className="p-4 align-middle">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                                {initials || 'T'}
                              </div>
                              <div>
                                <div className="font-semibold">
                                  {teacher.firstName} {teacher.lastName}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  ID: {teacher.id}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 align-middle">
                            <div className="font-mono text-xs">{teacher.email}</div>
                            {!isSuperAdmin && teacher.password && (
                              <div className="flex items-center gap-2 mt-1">
                                <span className="font-mono text-xs text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                                  {isRevealed ? teacher.password : '••••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedIds((prev) => ({
                                      ...prev,
                                      [teacher.id]: !prev[teacher.id],
                                    }))
                                  }
                                  className="text-muted-foreground hover:text-foreground"
                                  title={isRevealed ? 'Hide password' : 'Show password'}
                                >
                                  {isRevealed ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyCredentials(
                                      teacher.id,
                                      teacher.email,
                                      teacher.password
                                    )
                                  }
                                  className="text-muted-foreground hover:text-foreground"
                                  title="Copy login credentials"
                                >
                                  {copiedId === teacher.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="p-4 align-middle">
                            <Badge variant="outline" className="font-medium">
                              {(() => {
                                const entry = getTeacherPrimaryClassEntry(
                                  teacher,
                                  academicYear
                                );
                                return entry
                                  ? formatClassWithYear(
                                      resolveClassName(entry.className),
                                      entry.academicYear
                                    )
                                  : 'Unassigned';
                              })()}
                            </Badge>
                          </td>
                          <td className="p-4 align-middle">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${
                                teacher.status === 'ACTIVE'
                                  ? 'bg-green-50 text-green-700 ring-green-600/20'
                                  : teacher.status === 'ON_LEAVE'
                                    ? 'bg-yellow-50 text-yellow-800 ring-yellow-600/20'
                                    : 'bg-gray-50 text-gray-600 ring-gray-500/10'
                              }`}
                            >
                              {teacher.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="p-4 align-middle text-right space-x-1">
                            <Link href={`/dashboard/teachers/${teacher.id}`}>
                              <Button variant="ghost" size="sm">
                                View
                              </Button>
                            </Link>
                            {!isSuperAdmin && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Reset Password"
                                  onClick={() => {
                                    setResetTargetId(teacher.id);
                                    setNewPassword(generatePassword());
                                  }}
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title={
                                    teacher.status === 'ACTIVE'
                                      ? 'Deactivate'
                                      : 'Activate'
                                  }
                                  onClick={() => {
                                    toggleTeacherStatus(teacher.id);
                                    toast.success(
                                      `${teacher.firstName} ${
                                        teacher.status === 'ACTIVE'
                                          ? 'deactivated'
                                          : 'activated'
                                      }`
                                    );
                                  }}
                                >
                                  <Power className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  title="Delete Teacher"
                                  onClick={() => {
                                    deleteTeacher(teacher.id);
                                    toast.success(`Removed teacher ${teacher.firstName}`);
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: TEACHER ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total Faculty</p>
                  <p className="text-2xl font-bold mt-1">{attendanceSummary.total}</p>
                </div>
                <Users className="w-5 h-5 text-primary" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Present</p>
                  <p className="text-2xl font-bold mt-1 text-green-600">
                    {attendanceSummary.present}
                  </p>
                </div>
                <Check className="w-5 h-5 text-green-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Absent</p>
                  <p className="text-2xl font-bold mt-1 text-red-600">
                    {attendanceSummary.absent}
                  </p>
                </div>
                <X className="w-5 h-5 text-red-600" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Late / Unmarked</p>
                  <p className="text-2xl font-bold mt-1 text-amber-600">
                    {attendanceSummary.late}{' '}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({attendanceSummary.unmarked} unmarked)
                    </span>
                  </p>
                </div>
                <Clock className="w-5 h-5 text-amber-600" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4">
              <div>
                <CardTitle>Teacher Daily Attendance</CardTitle>
                <CardDescription>
                  {formattedAttendanceDate} ({formattedAttendanceDay})
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-background border rounded-lg px-2 py-1">
                  <button
                    type="button"
                    onClick={() => handleShiftAttendanceDate(-1)}
                    className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Previous day"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <CalendarIcon className="w-4 h-4 text-primary ml-1" />
                  <input
                    type="date"
                    aria-label="Teacher attendance date"
                    value={attendanceDate}
                    onChange={(e) => {
                      if (e.target.value) setAttendanceDate(e.target.value);
                    }}
                    className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer px-1"
                  />
                  <button
                    type="button"
                    onClick={() => handleShiftAttendanceDate(1)}
                    className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Next day"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAttendanceDate(format(new Date(), 'yyyy-MM-dd'))}
                >
                  Today
                </Button>

                {!isSuperAdmin && (
                  <Button
                    type="button"
                    onClick={handleSaveTeacherAttendance}
                    disabled={schoolTeachers.length === 0}
                    className="gap-2"
                  >
                    <Save className="w-4 h-4" />
                    {attendanceDirty ? 'Save Attendance *' : 'Save Attendance'}
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="h-11 px-4 font-medium">Teacher</th>
                      <th className="h-11 px-4 font-medium">Assigned Class</th>
                      <th className="h-11 px-4 font-medium">Date</th>
                      <th className="h-11 px-4 font-medium text-right">
                        {isSuperAdmin ? 'Status' : 'Mark Attendance'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {schoolTeachers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="h-28 text-center text-muted-foreground">
                          No teachers created in this school yet.
                        </td>
                      </tr>
                    ) : (
                      schoolTeachers.map((teacher) => {
                        const status = attendanceDrafts[teacher.id];
                        const fullName = `${teacher.firstName} ${teacher.lastName}`.trim();

                        return (
                          <tr
                            key={teacher.id}
                            className="hover:bg-muted/40 transition-colors"
                          >
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0">
                                  {teacher.firstName?.charAt(0).toUpperCase() || 'T'}
                                </div>
                                <div>
                                  <p className="font-semibold">{fullName}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {teacher.email}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <Badge variant="outline">
                                {(() => {
                                  const entry = getTeacherPrimaryClassEntry(
                                    teacher,
                                    academicYear
                                  );
                                  return entry
                                    ? formatClassWithYear(
                                        resolveClassName(entry.className),
                                        entry.academicYear
                                      )
                                    : 'Unassigned';
                                })()}
                              </Badge>
                            </td>
                            <td className="p-4 whitespace-nowrap text-muted-foreground">
                              {formattedAttendanceDate}
                            </td>
                            <td className="p-4 text-right whitespace-nowrap">
                              {isSuperAdmin ? (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    status === 'PRESENT'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : status === 'ABSENT'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : status === 'LATE'
                                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                                          : 'bg-muted text-muted-foreground'
                                  )}
                                >
                                  {status || 'Not Marked'}
                                </Badge>
                              ) : (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeacherAttendanceStatus(teacher.id, 'PRESENT')
                                    }
                                    className={cn(
                                      'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                                      status === 'PRESENT'
                                        ? 'bg-green-600 text-white border-green-600'
                                        : 'bg-background text-muted-foreground hover:text-green-700 hover:border-green-300'
                                    )}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Present
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeacherAttendanceStatus(teacher.id, 'ABSENT')
                                    }
                                    className={cn(
                                      'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                                      status === 'ABSENT'
                                        ? 'bg-red-600 text-white border-red-600'
                                        : 'bg-background text-muted-foreground hover:text-red-700 hover:border-red-300'
                                    )}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    Absent
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeacherAttendanceStatus(teacher.id, 'LATE')
                                    }
                                    className={cn(
                                      'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                                      status === 'LATE'
                                        ? 'bg-amber-500 text-white border-amber-500'
                                        : 'bg-background text-muted-foreground hover:text-amber-700 hover:border-amber-300'
                                    )}
                                  >
                                    <Clock className="w-3.5 h-3.5" />
                                    Late
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: TEACHER LEAVES */}
      {activeTab === 'leaves' && (
        <Card>
          <CardHeader>
            <CardTitle>Teacher Leave Applications</CardTitle>
            <CardDescription>
              Leave requests submitted by teachers from their Teacher Portal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="h-11 px-4 font-medium">Teacher</th>
                    <th className="h-11 px-4 font-medium">Class</th>
                    <th className="h-11 px-4 font-medium">Dates</th>
                    <th className="h-11 px-4 font-medium">Reason</th>
                    <th className="h-11 px-4 font-medium">Status</th>
                    {!isSuperAdmin && (
                      <th className="h-11 px-4 font-medium text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {schoolTeacherLeaves.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isSuperAdmin ? 5 : 6}
                        className="h-28 text-center text-muted-foreground"
                      >
                        No teacher leave applications submitted yet.
                      </td>
                    </tr>
                  ) : (
                    schoolTeacherLeaves.map((leave) => (
                      <tr
                        key={leave.id}
                        className="hover:bg-muted/40 transition-colors"
                      >
                        <td className="p-4 font-semibold whitespace-nowrap">
                          {leave.userName}
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          {leave.className ? (
                            <Badge variant="outline">{leave.className}</Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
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
                        {!isSuperAdmin && (
                          <td className="p-4 text-right whitespace-nowrap">
                            {leave.status === 'PENDING' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  className="bg-green-600 hover:bg-green-700 h-8 w-8 p-0"
                                  onClick={() => approveLeave(leave.id)}
                                  title="Approve Leave"
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  className="h-8 w-8 p-0"
                                  onClick={() => {
                                    setRejectLeaveId(leave.id);
                                    setRejectionReason('');
                                  }}
                                  title="Reject Leave"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* REJECT TEACHER LEAVE DIALOG */}
      <Dialog
        open={Boolean(rejectLeaveId)}
        onOpenChange={(open) => !open && setRejectLeaveId(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Teacher Leave</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this teacher&apos;s leave application.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="teacherLeaveRejectReason">Rejection Reason</Label>
            <Input
              id="teacherLeaveRejectReason"
              placeholder="e.g. Exam duty scheduled on these dates"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectLeaveId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmRejectLeave}
              disabled={!rejectionReason.trim()}
            >
              Reject Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CREATE TEACHER LOGIN DIALOG */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Teacher Login</DialogTitle>
            <DialogDescription>
              Enter the teacher&apos;s name, email, select a class with its academic year, and set a password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTeacherLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="teacherName">Name of Teacher</Label>
              <Input
                id="teacherName"
                required
                placeholder="e.g. Priya Sharma"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacherEmail">Email</Label>
              <Input
                id="teacherEmail"
                type="email"
                required
                placeholder="priya.sharma@school.edu"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacherClass">Class</Label>
              <select
                id="teacherClass"
                required
                value={formData.assignedClass}
                onChange={(e) => setFormData({ ...formData, assignedClass: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Select class...</option>
                {allSchoolClassOptions.map((cls) => (
                  <option key={cls.value} value={cls.value}>
                    {cls.label}
                  </option>
                ))}
              </select>
              {allSchoolClassOptions.length === 0 && (
                <p className="text-xs text-amber-600">
                  No classes created yet. Please create a class in Academics → Classes first.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacherPassword">Password</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="teacherPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const pwd = generatePassword();
                    setFormData({ ...formData, password: pwd, confirmPassword: pwd });
                    setShowPassword(true);
                    setShowConfirmPassword(true);
                  }}
                  title="Generate password"
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacherConfirmPassword">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="teacherConfirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Re-enter password"
                  value={formData.confirmPassword}
                  onChange={(e) =>
                    setFormData({ ...formData, confirmPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5">
                <Check className="w-4 h-4" />
                Confirm
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* RESET PASSWORD DIALOG */}
      <Dialog
        open={!!resetTargetId}
        onOpenChange={(open) => !open && setResetTargetId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Teacher Password</DialogTitle>
            <DialogDescription>Set a new login password for this teacher.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="resetTeacherPwd">New Password</Label>
              <div className="flex gap-2">
                <Input
                  id="resetTeacherPwd"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNewPassword(generatePassword())}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetTargetId(null)}>
                Cancel
              </Button>
              <Button type="submit">Update Password</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
