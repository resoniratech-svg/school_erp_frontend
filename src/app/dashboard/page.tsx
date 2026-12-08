'use client';

import { useState, useEffect } from 'react';
import { useAuthStore, useIsSuperAdmin, useIsAdmin } from '@/stores/auth.store';
import { cn, formatNumber, formatCurrency } from '@/lib/utils';
import { useSchoolStore, matchesTenantScope, ALL_SCHOOL_MODULES } from '@/stores/school.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useStudentStore } from '@/stores/student.store';
import { useTeacherStore } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import { useFeeStore } from '@/stores/fee.store';
import { useParentStudentData } from '@/hooks/useParentStudentData';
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
  const { schoolId, schoolName, isPlatformOverview, isModuleEnabled } = useActiveTenant();
  const { students } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const { allClasses } = useClassStore();
  const { allSummaries, allPayments } = useFeeStore();
  const parentData = useParentStudentData();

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

  const scopedStudents = students.filter((s) => matchesTenantScope(s, schoolId));
  const scopedTeachers = allTeachers.filter((t) => matchesTenantScope(t, schoolId));
  const scopedClasses = allClasses.filter((c) => matchesTenantScope(c, schoolId));
  const scopedSummaries = allSummaries.filter((s) => matchesTenantScope(s, schoolId));
  const scopedPayments = allPayments.filter(
    (p) => matchesTenantScope(p, schoolId) && p.status === 'Success'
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
    totalClasses: tenantStats?.totalClasses ?? scopedClasses.length,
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
              Class: {parentData.studentClass || 'N/A'} | Roll No: {parentData.rollNo || 'N/A'}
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
                ? `Configured for ${parentData.studentClass}`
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
                  : `No timetable published for ${parentData.studentClass || 'this class'} yet.`}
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
                            : [cell.teacherName, cell.room].filter(Boolean).join(' • ') ||
                              parentData.studentClass}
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
                No homework posted for {parentData.studentClass || 'your class'} yet.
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
    const teacherClass = user.assignedClass || 'Not Assigned';
    const classNum = teacherClass.replace(/^Class\s+/i, '');
    const classStudentsCount = scopedStudents.filter(
      (s) =>
        s.class === teacherClass ||
        s.class.startsWith(`${classNum}-`) ||
        s.class === classNum
    ).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Teacher Dashboard</h1>
            <p className="text-muted-foreground">
              Welcome back, {user.firstName}! Here&apos;s your daily overview for {schoolName || user.tenant?.name || 'your school'}.
            </p>
          </div>
          {user.assignedClass && (
            <div className="bg-primary/10 px-4 py-2 rounded-lg border border-primary/20">
              <p className="text-sm font-semibold text-primary">
                Assigned Class: {user.assignedClass}
              </p>
            </div>
          )}
        </div>

        {/* Teacher Stats */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Assigned Class</p>
                <h3 className="text-2xl font-bold mt-2">{teacherClass}</h3>
              </div>
              <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {classStudentsCount} student{classStudentsCount === 1 ? '' : 's'} enrolled
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">My Attendance</p>
                <h3 className="text-2xl font-bold mt-2">95%</h3>
              </div>
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Present 22/23 days</p>
          </div>

          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Leave Balance</p>
                <h3 className="text-2xl font-bold mt-2">8</h3>
              </div>
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Available leaves this year</p>
          </div>

          <div className="bg-card p-6 rounded-xl border shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Requests</p>
                <h3 className="text-2xl font-bold mt-2">1</h3>
              </div>
              <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Awaiting approval</p>
          </div>
        </div>

        {/* Recent Activity / Schedule */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="bg-card rounded-xl border shadow-sm p-6">
            <h3 className="font-semibold mb-4">Today's Schedule</h3>
            <div className="space-y-4">
              {[
                { time: '09:00 AM', class: 'Class 10-A', subject: 'Mathematics', status: 'Completed' },
                { time: '10:00 AM', class: 'Class 9-B', subject: 'Algebra', status: 'Completed' },
                { time: '11:30 AM', class: 'Class 8-A', subject: 'Geometry', status: 'In Progress' },
                { time: '02:00 PM', class: 'Class 10-B', subject: 'Mathematics', status: 'Upcoming' },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-full text-xs font-bold text-primary">
                      {item.time}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{item.subject}</p>
                      <p className="text-xs text-muted-foreground">{item.class}</p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-background border">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card rounded-xl border shadow-sm p-6">
            <h3 className="font-semibold mb-4">Recent Notices</h3>
            <div className="space-y-4">
              <div className="p-4 border rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium text-sm">Staff Meeting</h4>
                  <span className="text-xs text-muted-foreground">Today</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Monthly staff meeting at 3:30 PM in the Conference Hall.
                </p>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium text-sm">Exam Schedule</h4>
                  <span className="text-xs text-muted-foreground">Yesterday</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Mid-term examination schedule has been finalized. Please check your email.
                </p>
              </div>
            </div>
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
