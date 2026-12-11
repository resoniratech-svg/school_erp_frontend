'use client';

import { useState, useEffect } from 'react';
import { useAuthStore, useIsSuperAdmin, useIsAdmin } from '@/stores/auth.store';
import { cn, formatNumber, formatCurrency } from '@/lib/utils';
import {
  useSchoolStore,
  matchesAcademicYearScope,
  matchesTenantAndYearScope,
  matchesTenantScope,
  ALL_SCHOOL_MODULES,
  DEFAULT_ACADEMIC_YEAR,
} from '@/stores/school.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useStudentStore } from '@/stores/student.store';
import { useTeacherStore } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { useFeeStore } from '@/stores/fee.store';
import { useLeaveStore } from '@/stores/leave.store';
import { useTimetableStore } from '@/stores/timetable.store';
import { useAnnouncementStore } from '@/stores/announcement.store';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { useResolvedTeacherClass } from '@/hooks/useSchoolClasses';
import {
  Users,
  GraduationCap,
  BookOpen,
  IndianRupee,
  TrendingUp,
  Calendar,
  Bell,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  CheckCircle,
  Clock,
  FileText,
  Award,
  ShieldCheck,
  Plus,
  Sliders,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';



export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const isSuperAdmin = useIsSuperAdmin();
  const isAdmin = useIsAdmin();
  const token = Cookies.get('accessToken');
  const { schools, schoolAdmins, selectSchool } = useSchoolStore();
  const { schoolId, schoolName, academicYear, isPlatformOverview, isModuleEnabled } =
    useActiveTenant();
  const { students } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const { allClasses } = useClassStore();
  const { allSummaries, allPayments } = useFeeStore();
  const { persistedStudentLeaves } = useLeaveStore();
  const { timetables } = useTimetableStore();
  const { announcements } = useAnnouncementStore();
  const parentData = useParentStudentData();
  const {
    assignedClass: resolvedTeacherClass,
    assignedClassWithYear: resolvedTeacherClassWithYear,
    classNames: activeYearClassNames,
    matchesClass,
  } = useResolvedTeacherClass();

  // Fetch tenant statistics (optional live backend)
  const { data: tenantStats, isLoading: loadingTenantStats } = useQuery({
    queryKey: ['tenant-statistics', user?.tenantId],
    queryFn: async () => {
      if (!user?.tenantId) return null;
      const response = await axios.get(
        `${API_BASE}/tenants/${user.tenantId}/statistics`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data.data.statistics;
    },
    enabled: !!user?.tenantId && !!token && isAdmin,
  });

  // Fetch student statistics (optional live backend)
  const { data: studentStats, isLoading: loadingStudentStats } = useQuery({
    queryKey: ['student-statistics'],
    queryFn: async () => {
      const response = await axios.get(
        `${API_BASE}/students/statistics`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data.data.statistics;
    },
    enabled: !!token && !isSuperAdmin,
  });

  // Fetch all tenants for super admin (optional live backend)
  const { data: tenantsData, isLoading: loadingTenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: async () => {
      const response = await axios.get(
        `${API_BASE}/tenants?limit=100`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data.data;
    },
    enabled: !!token && isSuperAdmin,
  });

  const isLoading = loadingTenantStats || loadingStudentStats || loadingTenants;

  const scopedStudents = students.filter((s) =>
    matchesTenantAndYearScope(s, schoolId, academicYear)
  );
  const scopedTeachers = allTeachers.filter((t) => matchesTenantScope(t, schoolId));
  const scopedClasses = allClasses.filter((c) =>
    matchesTenantAndYearScope(c, schoolId, academicYear)
  );
  const scopedSummaries = allSummaries.filter((s) => matchesTenantScope(s, schoolId));
  const scopedPayments = allPayments.filter(
    (p) => matchesTenantAndYearScope(p, schoolId, academicYear) && p.status === 'Success'
  );

  const computedRevenue =
    scopedSummaries.length > 0
      ? scopedSummaries.reduce((sum, s) => sum + s.collectedAmount, 0)
      : scopedPayments.reduce((sum, p) => sum + p.amount, 0);
  const computedPendingFees = scopedSummaries.reduce((sum, s) => sum + s.pendingAmount, 0);

  // Combine live local store stats with API stats when available
  const stats = {
    totalStudents: studentStats?.totalStudents ?? tenantStats?.totalStudents ?? scopedStudents.length,
    totalTeachers: tenantStats?.totalTeachers ?? scopedTeachers.length,
    totalClasses:
      tenantStats?.totalClasses ??
      (activeYearClassNames.length > 0 ? activeYearClassNames.length : scopedClasses.length),
    totalRevenue: tenantStats?.totalRevenue ?? computedRevenue,
    attendance: studentStats?.attendanceRate ?? (scopedStudents.length > 0 ? 92 : 0),
    pendingFees: tenantStats?.pendingFees ?? computedPendingFees,
    totalTenants: tenantsData?.meta?.total ?? schools.length,
    activeSchools: tenantsData?.tenants?.filter((t: any) => t.isActive).length ?? schools.filter((s) => s.isActive).length,
  };

  const currentSchool = schoolId ? schools.find((s) => s.id === schoolId) || null : null;

  // Student/Parent Dashboard View
  if (user?.role === 'STUDENT' || user?.role === 'PARENT') {
    const pendingLeaves = parentData.childLeaves.filter(
      (l) => l.status === 'PENDING'
    ).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {user.role === 'PARENT' ? 'Parent Dashboard' : 'Student Dashboard'}
            </h1>
            <p className="text-muted-foreground mt-1">
              {user.role === 'PARENT'
                ? `Welcome back, ${parentData.parentName}! Viewing live details for ${parentData.studentName}${schoolName ? ` (${schoolName})` : ''}.`
                : `Welcome back, ${parentData.studentName}! Here's your live academic overview.`}
            </p>
          </div>
          <div className="bg-primary/10 px-4 py-2 rounded-lg border border-primary/20">
            <p className="text-sm font-semibold text-primary">
              Class: {parentData.studentClassWithYear || 'N/A'} | Roll No: {parentData.rollNo || 'N/A'}
              {parentData.admissionNo ? ` | Adm: ${parentData.admissionNo}` : ''}
            </p>
          </div>
        </div>

        {/* Real Quick Stats */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Attendance</p>
                <h3 className="text-2xl font-bold mt-2">
                  {parentData.attendanceStats.totalMarkedSessions > 0
                    ? `${parentData.attendanceStats.percentage}%`
                    : '—'}
                </h3>
              </div>
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <div className="mt-4 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 rounded-full"
                style={{ width: `${parentData.attendanceStats.percentage}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {parentData.attendanceStats.totalMarkedSessions > 0
                ? `${parentData.attendanceStats.presentSessions}/${parentData.attendanceStats.totalMarkedSessions} sessions present`
                : 'No attendance marked yet'}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Subjects</p>
                <h3 className="text-2xl font-bold mt-2">{parentData.classSubjects.length}</h3>
              </div>
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {parentData.studentClass
                ? `Configured for ${parentData.studentClassWithYear}`
                : 'Assigned class curriculum'}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Fee Due</p>
                <h3 className="text-2xl font-bold mt-2">
                  {formatCurrency(parentData.feeData.dueAmount)}
                </h3>
              </div>
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <IndianRupee className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Paid: {formatCurrency(parentData.feeData.paidAmount)}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Leave Requests</p>
                <h3 className="text-2xl font-bold mt-2">{parentData.childLeaves.length}</h3>
              </div>
              <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                <FileText className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {pendingLeaves} pending approval
            </p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Today's Live Timetable */}
          <div className="bg-card rounded-xl border shadow-sm p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" />
                Today&apos;s Timetable ({parentData.todayName})
              </h3>
              <button
                type="button"
                onClick={() => router.push('/dashboard/student/timetable')}
                className="text-xs font-medium text-primary hover:underline"
              >
                Full Timetable →
              </button>
            </div>
            {parentData.todayTimetableSlots.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-xl">
                {parentData.liveTimetable
                  ? `No scheduled classes for ${parentData.todayName}.`
                  : `No timetable published for ${parentData.studentClassWithYear || 'this class'} yet.`}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {parentData.todayTimetableSlots.map(({ timeSlot, cell }) => (
                  <div
                    key={timeSlot}
                    className="flex items-center gap-4 p-4 bg-muted/30 rounded-xl border border-border/50"
                  >
                    <div className="text-center min-w-[100px] border-r border-border/50 pr-4">
                      <p className="text-xs font-bold text-primary">{timeSlot}</p>
                    </div>
                    <div>
                      <p className="font-bold text-sm">{cell.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        {cell.type === 'BREAK'
                          ? 'Interval'
                          : cell.type === 'FREE'
                            ? 'Free Period'
                            : parentData.studentClassWithYear || 'Scheduled Class'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Parent & Child Details */}
          <div className="bg-card rounded-xl border shadow-sm p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Student &amp; Parent Info
            </h3>
            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-lg bg-muted/40">
                <p className="text-xs text-muted-foreground">Student Name</p>
                <p className="font-semibold">{parentData.studentName}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/40">
                <p className="text-xs text-muted-foreground">Parent Name</p>
                <p className="font-semibold">{parentData.parentName}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/40">
                <p className="text-xs text-muted-foreground">Parent Email</p>
                <p className="font-medium break-all">{parentData.parentEmail || '—'}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/40">
                <p className="text-xs text-muted-foreground">Address</p>
                <p className="font-medium">{parentData.address || '—'}</p>
              </div>
              <button
                type="button"
                onClick={() => router.push('/dashboard/student/profile')}
                className="w-full mt-1 py-2 text-xs font-medium text-primary hover:bg-primary/5 rounded-lg border border-dashed border-primary/30 transition-colors"
              >
                View Full Profile
              </button>
            </div>
          </div>
        </div>

        {/* Recent Attendance & Class Homework */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="bg-card rounded-xl border shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Recent Attendance
              </h3>
              <button
                type="button"
                onClick={() => router.push('/dashboard/student/attendance')}
                className="text-xs font-medium text-primary hover:underline"
              >
                View All →
              </button>
            </div>
            {parentData.dailyAttendanceRows.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center border border-dashed rounded-xl">
                No attendance marked for {parentData.studentName} yet.
              </p>
            ) : (
              <div className="space-y-3">
                {parentData.dailyAttendanceRows.slice(0, 5).map((row) => (
                  <div
                    key={row.date}
                    className="flex items-center justify-between p-3 border rounded-xl"
                  >
                    <div>
                      <p className="text-sm font-semibold">{row.formattedDate}</p>
                      <p className="text-xs text-muted-foreground">{row.dayName}</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full',
                          row.morning === 'PRESENT'
                            ? 'bg-green-100 text-green-700'
                            : row.morning === 'ABSENT'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-muted text-muted-foreground'
                        )}
                      >
                        AM: {row.morning || '—'}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full',
                          row.evening === 'PRESENT'
                            ? 'bg-green-100 text-green-700'
                            : row.evening === 'ABSENT'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-muted text-muted-foreground'
                        )}
                      >
                        PM: {row.evening || '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card rounded-xl border shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-purple-500" />
                Homework / Class Diary
              </h3>
              <button
                type="button"
                onClick={() => router.push('/dashboard/student/diary')}
                className="text-xs font-medium text-primary hover:underline"
              >
                Open Diary →
              </button>
            </div>
            {parentData.classHomework.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center border border-dashed rounded-xl">
                No homework posted for {parentData.studentClassWithYear || 'your class'} yet.
              </p>
            ) : (
              <div className="space-y-3">
                {parentData.classHomework.slice(0, 5).map((hw) => (
                  <div
                    key={hw.id}
                    className="flex items-center gap-3 p-3 border rounded-xl hover:bg-muted/30 transition-all"
                  >
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{hw.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {hw.subject} • {hw.date}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Teacher Dashboard View
  if (user?.role === 'TEACHER') {
    const teacherClass = resolvedTeacherClass;

    const classStudentsCount = teacherClass
      ? scopedStudents.filter((s) => matchesClass(s.class, teacherClass)).length
      : 0;

    // Real Pending Student Leave Requests for Teacher's Class
    const pendingStudentLeavesCount = persistedStudentLeaves.filter((l) => {
      if (schoolId && l.tenantId && l.tenantId !== schoolId) return false;
      if (!matchesAcademicYearScope(l, academicYear)) return false;
      if (l.status !== 'PENDING') return false;
      if (!teacherClass) return false;
      return matchesClass(l.className, teacherClass);
    }).length;

    // Real Today's Timetable Schedule for Teacher's Class
    const nowDate = new Date();
    const todayName = nowDate.toLocaleDateString('en-US', { weekday: 'long' });
    const classTimetable = teacherClass
      ? timetables.find(
          (t) =>
            matchesTenantAndYearScope(t, schoolId, academicYear) &&
            matchesClass(t.className, teacherClass)
        ) ||
        (academicYear === DEFAULT_ACADEMIC_YEAR
          ? timetables.find(
              (t) =>
                matchesTenantScope(t, schoolId) &&
                !t.academicYear &&
                matchesClass(t.className, teacherClass)
            )
          : undefined)
      : undefined;

    const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
    const parseSlotMinutes = (timePart: string, prevHours?: number): number | null => {
      const m = timePart.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
      if (!m) return null;
      let hours = Number.parseInt(m[1], 10);
      const mins = Number.parseInt(m[2], 10);
      const meridiem = m[3]?.toUpperCase();
      if (meridiem === 'PM' && hours < 12) hours += 12;
      else if (meridiem === 'AM' && hours === 12) hours = 0;
      else if (!meridiem && prevHours !== undefined && hours < prevHours && hours <= 7) {
        hours += 12;
      } else if (!meridiem && hours >= 1 && hours <= 6) {
        hours += 12;
      }
      return hours * 60 + mins;
    };

    const todayScheduleSlots = (classTimetable?.timeSlots || [])
      .map((slot) => {
        const cell = classTimetable?.grid?.[todayName]?.[slot];
        if (!cell) return null;
        const [rawStart = '', rawEnd = ''] = slot.split('-');
        const startMins = parseSlotMinutes(rawStart);
        const endMins = parseSlotMinutes(
          rawEnd,
          startMins !== null ? Math.floor(startMins / 60) : undefined
        );
        let status: 'Completed' | 'In Progress' | 'Upcoming' = 'Upcoming';
        if (endMins !== null && nowMinutes >= endMins) {
          status = 'Completed';
        } else if (
          startMins !== null &&
          endMins !== null &&
          nowMinutes >= startMins &&
          nowMinutes < endMins
        ) {
          status = 'In Progress';
        }
        return { timeSlot: slot, cell, status };
      })
      .filter(
        (
          item
        ): item is {
          timeSlot: string;
          cell: NonNullable<typeof classTimetable>['grid'][string][string];
          status: 'Completed' | 'In Progress' | 'Upcoming';
        } => Boolean(item)
      );

    // Real Recent Announcements / Notices visible to Teacher
    const recentNotices = announcements
      .filter((a) => {
        if (!matchesTenantAndYearScope(a, schoolId, academicYear)) return false;
        if (a.authorId && a.authorId === user.id) return true;
        if (a.authorRole === 'TEACHER') {
          return (
            Boolean(teacherClass) &&
            matchesClass(a.targetClass, teacherClass)
          );
        }
        if (!a.targetClass || a.targetClass === 'ALL') return true;
        return (
          Boolean(teacherClass) &&
          matchesClass(a.targetClass, teacherClass)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    const displayName =
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      'Teacher';

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Teacher Dashboard</h1>
            <p className="text-muted-foreground">
              Welcome back, {displayName}! Here&apos;s your daily overview for{' '}
              {schoolName || user.tenant?.name || 'your school'}.
            </p>
          </div>
          {teacherClass && (
            <div className="bg-primary/10 px-4 py-2 rounded-lg border border-primary/20">
              <p className="text-sm font-semibold text-primary">
                Assigned Class: {resolvedTeacherClassWithYear || teacherClass}
              </p>
            </div>
          )}
        </div>

        {/* Real Teacher Stats */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Assigned Class</p>
                <h3 className="text-2xl font-bold mt-2">
                  {resolvedTeacherClassWithYear || teacherClass || 'Not Assigned'}
                </h3>
              </div>
              <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {classStudentsCount} student{classStudentsCount === 1 ? '' : 's'} enrolled
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push('/dashboard/teacher/student-leaves')}
            className="bg-card p-6 rounded-xl border shadow-sm text-left hover:border-primary/40 transition-colors"
          >
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Requests</p>
                <h3 className="text-2xl font-bold mt-2">{pendingStudentLeavesCount}</h3>
              </div>
              <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {pendingStudentLeavesCount === 1
                ? 'Student leave awaiting approval'
                : 'Student leaves awaiting approval'}
            </p>
          </button>
        </div>

        {/* Real Today's Schedule & Recent Notices */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="bg-card rounded-xl border shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Today&apos;s Schedule ({todayName})</h3>
              <button
                type="button"
                onClick={() => router.push('/dashboard/teacher/timetable')}
                className="text-xs font-medium text-primary hover:underline"
              >
                Timetable →
              </button>
            </div>
            {todayScheduleSlots.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-xl">
                {classTimetable
                  ? `No scheduled classes for ${todayName}.`
                  : `No timetable published for ${resolvedTeacherClassWithYear || teacherClass || 'your class'} yet.`}
              </div>
            ) : (
              <div className="space-y-3">
                {todayScheduleSlots.map(({ timeSlot, cell, status }) => (
                  <div
                    key={timeSlot}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="px-2.5 py-1.5 bg-primary/10 rounded-lg text-xs font-bold text-primary shrink-0">
                        {timeSlot}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{cell.subject}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {cell.type === 'BREAK'
                            ? 'Break Interval'
                            : cell.type === 'FREE'
                              ? 'Free Period'
                              : resolvedTeacherClassWithYear || teacherClass}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full bg-background border shrink-0">
                      {status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card rounded-xl border shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Recent Notices</h3>
              <button
                type="button"
                onClick={() => router.push('/dashboard/teacher/announcements')}
                className="text-xs font-medium text-primary hover:underline"
              >
                Announcements →
              </button>
            </div>
            {recentNotices.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground border border-dashed rounded-xl">
                No announcements published for {resolvedTeacherClassWithYear || teacherClass || 'your class'} yet.
              </div>
            ) : (
              <div className="space-y-3">
                {recentNotices.map((notice) => (
                  <div key={notice.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start gap-2 mb-1.5">
                      <h4 className="font-medium text-sm">{notice.title}</h4>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {notice.date}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {notice.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }





  const statCards = isPlatformOverview
    ? [
      {
        label: 'Total Schools',
        value: formatNumber(schools.length),
        change: `${stats.activeSchools} active`,
        trend: 'up',
        icon: Building2,
        color: 'bg-blue-500',
      },
      {
        label: 'Active Schools',
        value: formatNumber(stats.activeSchools),
        change: `${schools.length} total`,
        trend: 'up',
        icon: CheckCircle,
        color: 'bg-indigo-500',
      },
      {
        label: 'School Admins',
        value: formatNumber(schoolAdmins.length),
        change: `${schoolAdmins.filter((a) => a.isActive).length} active`,
        trend: 'up',
        icon: ShieldCheck,
        color: 'bg-purple-500',
      },
      {
        label: 'Total Students',
        value: formatNumber(stats.totalStudents),
        change: 'All schools',
        trend: 'up',
        icon: GraduationCap,
        color: 'bg-cyan-500',
      },
      {
        label: 'Total Teachers',
        value: formatNumber(stats.totalTeachers),
        change: 'All schools',
        trend: 'up',
        icon: Users,
        color: 'bg-orange-500',
      },
      {
        label: 'Total Revenue',
        value: formatCurrency(stats.totalRevenue),
        change: 'Collected',
        trend: 'up',
        icon: IndianRupee,
        color: 'bg-emerald-500',
      },
    ]
    : [
      ...(isModuleEnabled('students')
        ? [
          {
            label: 'Total Students',
            value: formatNumber(stats.totalStudents),
            change: '+12',
            trend: 'up',
            icon: GraduationCap,
            color: 'bg-blue-500',
          },
        ]
        : []),
      ...(isModuleEnabled('teachers')
        ? [
          {
            label: 'Total Teachers',
            value: formatNumber(stats.totalTeachers),
            change: '+3',
            trend: 'up',
            icon: Users,
            color: 'bg-orange-500',
          },
        ]
        : []),
      ...(isModuleEnabled('academics')
        ? [
          {
            label: 'Total Classes',
            value: formatNumber(stats.totalClasses),
            change: '0',
            trend: 'neutral',
            icon: BookOpen,
            color: 'bg-purple-500',
          },
        ]
        : []),
      ...(isModuleEnabled('attendance')
        ? [
          {
            label: 'Attendance Today',
            value: `${stats.attendance}%`,
            change: '+2.3%',
            trend: 'up',
            icon: Calendar,
            color: 'bg-green-500',
          },
        ]
        : []),
      ...((isAdmin || (isSuperAdmin && schoolId)) && isModuleEnabled('fees')
        ? [
          {
            label: 'Total Revenue',
            value: formatCurrency(stats.totalRevenue),
            change: '+15%',
            trend: 'up',
            icon: IndianRupee,
            color: 'bg-emerald-500',
          },
          {
            label: 'Pending Fees',
            value: formatCurrency(stats.pendingFees),
            change: '-8%',
            trend: 'down',
            icon: IndianRupee,
            color: 'bg-red-500',
          },
        ]
        : []),
    ];

  const recentActivities = [
    { type: 'enrollment', message: 'New student enrolled in Class 10-A', time: '2 mins ago' },
    { type: 'fee', message: 'Fee payment received from Priya Sharma', time: '15 mins ago' },
    { type: 'attendance', message: 'Attendance marked for Class 8-B', time: '30 mins ago' },
    { type: 'exam', message: 'Mid-term exam results published', time: '1 hour ago' },
    { type: 'announcement', message: 'Holiday announcement for Republic Day', time: '2 hours ago' },
  ];

  const upcomingEvents = [
    { title: 'Parent-Teacher Meeting', date: 'Jan 15, 2024', type: 'meeting' },
    { title: 'Annual Sports Day', date: 'Jan 20, 2024', type: 'event' },
    { title: 'Mid-Term Exams', date: 'Feb 1, 2024', type: 'exam' },
    { title: 'Science Exhibition', date: 'Feb 10, 2024', type: 'event' },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          {isSuperAdmin && schoolId && (
            <button
              onClick={() => selectSchool(null)}
              className="mb-2 text-xs font-medium text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
            >
              ← Back to All Schools
            </button>
          )}
          <h1 className="text-3xl font-bold text-foreground">
            {isPlatformOverview
              ? `Super Admin Platform Overview`
              : isSuperAdmin && schoolName
                ? schoolName
                : `Welcome back, ${user?.firstName}! 👋`}
          </h1>
          <p className="text-muted-foreground mt-1">
            {isPlatformOverview
              ? 'Create schools, issue School Admin credentials, configure allowed modules, or select a school to view its data.'
              : isSuperAdmin && currentSchool
                ? `Viewing data for ${currentSchool.name} (${currentSchool.address}) • ${currentSchool.enabledModules.length}/${ALL_SCHOOL_MODULES.length} modules enabled`
                : `Here's what's happening at ${schoolName || user?.tenant?.name || 'your school'} today.`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isSuperAdmin ? (
            <button
              onClick={() => router.push('/dashboard/schools')}
              className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Manage Schools &amp; Admins</span>
            </button>
          ) : (
            <button className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2">
              <Bell className="w-4 h-4" />
              <span>3 New Alerts</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {statCards.map((stat, index) => (
          <div
            key={index}
            className="stat-card group"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold mt-1">{stat.value}</p>
              </div>
              <div className={cn('p-3 rounded-xl text-white', stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-4">
              {stat.trend === 'up' ? (
                <ArrowUpRight className="w-4 h-4 text-green-500" />
              ) : stat.trend === 'down' ? (
                <ArrowDownRight className="w-4 h-4 text-red-500" />
              ) : null}
              <span className="text-sm text-muted-foreground">
                {stat.change}
              </span>
              {!isPlatformOverview && (
                <span className="text-sm text-muted-foreground">from last month</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Super Admin Schools Directory (when in Platform Overview) */}
      {isPlatformOverview && (
        <div className="card">
          <div className="card-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="card-title text-lg">Schools Directory</h3>
              <p className="card-description">
                Select any school to inspect its live student, teacher, class, and fee data.
              </p>
            </div>
            <button
              onClick={() => router.push('/dashboard/schools')}
              className="px-3 py-1.5 text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 rounded-lg transition-colors"
            >
              + Create School
            </button>
          </div>
          <div className="card-content">
            {schools.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <Building2 className="w-10 h-10 text-muted-foreground/50 mx-auto" />
                <div>
                  <p className="font-medium">No schools created yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Create your first school and School Admin credentials to get started.
                  </p>
                </div>
                <button
                  onClick={() => router.push('/dashboard/schools')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Create First School
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {schools.map((school) => {
                const schoolStudents = students.filter((s) => s.tenantId === school.id).length;
                const schoolTeachers = allTeachers.filter((t) => t.tenantId === school.id).length;
                const schoolAdminsCount = schoolAdmins.filter((a) => a.schoolId === school.id).length;
                const enabledCount = (school.enabledModules || []).length;

                return (
                  <div
                    key={school.id}
                    className="rounded-xl border p-4 hover:border-primary/50 hover:shadow-sm transition-all flex flex-col justify-between gap-4 bg-background"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-base">{school.name}</h4>
                          <p className="text-xs text-muted-foreground mt-0.5">{school.address}</p>
                        </div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted">
                          {school.code}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                        <div className="rounded-lg bg-muted/50 py-1.5 px-2">
                          <p className="text-[11px] text-muted-foreground">Students</p>
                          <p className="text-sm font-bold">{schoolStudents}</p>
                        </div>
                        <div className="rounded-lg bg-muted/50 py-1.5 px-2">
                          <p className="text-[11px] text-muted-foreground">Teachers</p>
                          <p className="text-sm font-bold">{schoolTeachers}</p>
                        </div>
                        <div className="rounded-lg bg-muted/50 py-1.5 px-2">
                          <p className="text-[11px] text-muted-foreground">Admins</p>
                          <p className="text-sm font-bold">{schoolAdminsCount}</p>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-muted-foreground flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-primary" />
                        {enabledCount} / {ALL_SCHOOL_MODULES.length} modules allowed
                      </p>
                    </div>

                    <button
                      onClick={() => selectSchool(school.id)}
                      className="w-full py-2 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                    >
                      View School Data →
                    </button>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </div>
      )}

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activities */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title text-lg">Recent Activities</h3>
            <p className="card-description">Latest updates from your school</p>
          </div>
          <div className="card-content">
            <div className="space-y-4">
              {recentActivities.map((activity, index) => (
                <div
                  key={index}
                  className="flex items-start gap-4 p-3 rounded-lg hover:bg-muted transition-colors"
                >
                  <div
                    className={cn(
                      'w-2 h-2 rounded-full mt-2',
                      activity.type === 'enrollment' && 'bg-blue-500',
                      activity.type === 'fee' && 'bg-green-500',
                      activity.type === 'attendance' && 'bg-orange-500',
                      activity.type === 'exam' && 'bg-purple-500',
                      activity.type === 'announcement' && 'bg-red-500'
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground">{activity.message}</p>
                    <p className="text-xs text-muted-foreground mt-1">{activity.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title text-lg">Upcoming Events</h3>
            <p className="card-description">Important dates and events</p>
          </div>
          <div className="card-content">
            <div className="space-y-4">
              {upcomingEvents.map((event, index) => (
                <div
                  key={index}
                  className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted transition-colors"
                >
                  <div
                    className={cn(
                      'w-12 h-12 rounded-xl flex items-center justify-center text-white',
                      event.type === 'meeting' && 'bg-blue-500',
                      event.type === 'event' && 'bg-purple-500',
                      event.type === 'exam' && 'bg-orange-500'
                    )}
                  >
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{event.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{event.date}</p>
                  </div>
                  <span
                    className={cn(
                      'badge',
                      event.type === 'meeting' && 'badge-primary',
                      event.type === 'event' && 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
                      event.type === 'exam' && 'badge-warning'
                    )}
                  >
                    {event.type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      {isAdmin && !isSuperAdmin && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title text-lg">Quick Actions</h3>
            <p className="card-description">Frequently used actions</p>
          </div>
          <div className="card-content">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Add Student', icon: GraduationCap, href: '/dashboard/students', moduleKey: 'students' as const },
                { label: 'Add Teacher', icon: Users, href: '/dashboard/teachers', moduleKey: 'teachers' as const },
                { label: 'Mark Attendance', icon: Calendar, href: '/dashboard/attendance', moduleKey: 'attendance' as const },
                { label: 'Create Announcement', icon: Bell, href: '/dashboard/announcements', moduleKey: 'announcements' as const },
              ]
                .filter((action) => isModuleEnabled(action.moduleKey))
                .map((action, index) => (
                <button
                  key={index}
                  onClick={() => router.push(action.href)}
                  className="flex flex-col items-center gap-3 p-4 rounded-xl border border-dashed border-muted-foreground/30 hover:border-primary hover:bg-primary/5 transition-all cursor-pointer"
                >
                  <action.icon className="w-6 h-6 text-primary" />
                  <span className="text-sm font-medium text-foreground">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
