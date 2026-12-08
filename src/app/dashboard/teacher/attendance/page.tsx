'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { addDays, format, isValid, parseISO, subDays } from 'date-fns';
import {
  Calendar as CalendarIcon,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Save,
  Search,
  Sun,
  Sunset,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';
import {
  AttendanceSession,
  SessionAttendanceStatus,
  useAttendanceStore,
} from '@/stores/attendance.store';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function normalizeClassNumber(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? match[1] : trimmed.toLowerCase();
}

export default function TeacherAttendancePage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName } = useActiveTenant();
  const { students } = useStudentStore();
  const { records, saveSessionAttendance } = useAttendanceStore();

  const assignedClass = user?.assignedClass || '';
  const targetClassKey = useMemo(() => normalizeClassNumber(assignedClass), [assignedClass]);

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    format(new Date(), 'yyyy-MM-dd')
  );
  const [activeSession, setActiveSession] = useState<AttendanceSession>('MORNING');
  const [search, setSearch] = useState('');

  // Strictly isolated draft maps for Morning and Evening
  const [morningDrafts, setMorningDrafts] = useState<
    Record<string, SessionAttendanceStatus | undefined>
  >({});
  const [eveningDrafts, setEveningDrafts] = useState<
    Record<string, SessionAttendanceStatus | undefined>
  >({});
  const [morningDirty, setMorningDirty] = useState(false);
  const [eveningDirty, setEveningDirty] = useState(false);

  const classStudents = useMemo(() => {
    if (!assignedClass) return [];
    return students
      .filter(
        (s) =>
          matchesTenantScope(s, schoolId) &&
          normalizeClassNumber(s.class) === targetClassKey
      )
      .sort((a, b) => {
        const rollA = Number.parseInt(a.rollNo || '', 10);
        const rollB = Number.parseInt(b.rollNo || '', 10);
        if (!Number.isNaN(rollA) && !Number.isNaN(rollB) && rollA !== rollB) {
          return rollA - rollB;
        }
        return a.name.localeCompare(b.name);
      });
  }, [students, schoolId, assignedClass, targetClassKey]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.parentName || s.fatherName || '').toLowerCase().includes(q)
    );
  }, [classStudents, search]);

  // Load Morning and Evening records independently when date/school/students/records change
  useEffect(() => {
    const nextMorning: Record<string, SessionAttendanceStatus | undefined> = {};
    const nextEvening: Record<string, SessionAttendanceStatus | undefined> = {};

    for (const student of classStudents) {
      const morningRecord = records.find(
        (r) =>
          r.studentId === student.id &&
          r.date === selectedDate &&
          r.session === 'MORNING' &&
          (!schoolId || r.tenantId === schoolId)
      );
      const eveningRecord = records.find(
        (r) =>
          r.studentId === student.id &&
          r.date === selectedDate &&
          r.session === 'EVENING' &&
          (!schoolId || r.tenantId === schoolId)
      );

      nextMorning[student.id] = morningRecord?.status;
      nextEvening[student.id] = eveningRecord?.status;
    }

    setMorningDrafts(nextMorning);
    setEveningDrafts(nextEvening);
    setMorningDirty(false);
    setEveningDirty(false);
  }, [classStudents, records, selectedDate, schoolId]);

  const parsedDate = useMemo(() => {
    const d = parseISO(selectedDate);
    return isValid(d) ? d : new Date();
  }, [selectedDate]);

  const formattedDate = format(parsedDate, 'dd MMM yyyy');
  const formattedDay = format(parsedDate, 'EEEE');

  const handleShiftDate = (delta: number) => {
    const base = isValid(parseISO(selectedDate)) ? parseISO(selectedDate) : new Date();
    const next = delta >= 0 ? addDays(base, delta) : subDays(base, Math.abs(delta));
    setSelectedDate(format(next, 'yyyy-MM-dd'));
  };

  const activeDrafts = activeSession === 'MORNING' ? morningDrafts : eveningDrafts;
  const activeDirty = activeSession === 'MORNING' ? morningDirty : eveningDirty;

  const setActiveStudentStatus = (
    studentId: string,
    status: SessionAttendanceStatus
  ) => {
    if (activeSession === 'MORNING') {
      setMorningDrafts((prev) => ({ ...prev, [studentId]: status }));
      setMorningDirty(true);
    } else {
      setEveningDrafts((prev) => ({ ...prev, [studentId]: status }));
      setEveningDirty(true);
    }
  };

  const handleSaveActiveSession = () => {
    if (!schoolId || !assignedClass) {
      toast.error('Teacher school or assigned class is missing.');
      return;
    }
    if (classStudents.length === 0) {
      toast.error(`No students found in ${assignedClass}.`);
      return;
    }

    const sessionLabel = activeSession === 'MORNING' ? 'Morning' : 'Evening';
    const currentMap = activeSession === 'MORNING' ? morningDrafts : eveningDrafts;

    saveSessionAttendance({
      tenantId: schoolId,
      className: assignedClass,
      date: selectedDate,
      session: activeSession,
      updatedBy: user?.id,
      entries: classStudents.map((student) => ({
        studentId: student.id,
        status: currentMap[student.id],
      })),
    });

    if (activeSession === 'MORNING') {
      setMorningDirty(false);
    } else {
      setEveningDirty(false);
    }

    toast.success(`${sessionLabel} attendance saved for ${assignedClass}`, {
      description: `${formattedDate} (${formattedDay})`,
    });
  };

  const summary = useMemo(() => {
    let morningPresent = 0;
    let morningAbsent = 0;
    let eveningPresent = 0;
    let eveningAbsent = 0;

    for (const student of classStudents) {
      if (morningDrafts[student.id] === 'PRESENT') morningPresent++;
      else if (morningDrafts[student.id] === 'ABSENT') morningAbsent++;

      if (eveningDrafts[student.id] === 'PRESENT') eveningPresent++;
      else if (eveningDrafts[student.id] === 'ABSENT') eveningAbsent++;
    }

    return {
      total: classStudents.length,
      morningPresent,
      morningAbsent,
      morningUnmarked: classStudents.length - morningPresent - morningAbsent,
      eveningPresent,
      eveningAbsent,
      eveningUnmarked: classStudents.length - eveningPresent - eveningAbsent,
    };
  }, [classStudents, morningDrafts, eveningDrafts]);

  return (
    <div className="space-y-6">
      {/* Page Header + Calendar Date Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">Students Attendance</h1>
            {assignedClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {assignedClass}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Take separate Morning and Evening attendance (Present / Absent) for{' '}
            {assignedClass || 'your class'}
            {schoolName ? ` in ${schoolName}` : ''}.
          </p>
        </div>

        {/* Calendar Date Controls */}
        <div className="flex flex-wrap items-center gap-2 bg-card border rounded-xl p-2 shadow-sm">
          <button
            type="button"
            onClick={() => handleShiftDate(-1)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 px-2">
            <CalendarIcon className="w-4 h-4 text-primary shrink-0" />
            <input
              type="date"
              aria-label="Attendance calendar date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => handleShiftDate(1)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedDate(format(new Date(), 'yyyy-MM-dd'))}
            className="text-xs h-8"
          >
            Today
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-card p-5 rounded-xl border shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Students</p>
              <h3 className="text-2xl font-bold mt-1">{summary.total}</h3>
              <p className="text-xs text-muted-foreground mt-1">
                {formattedDate} • {formattedDay}
              </p>
            </div>
            <div className="p-3 bg-primary/10 rounded-full">
              <Users className="w-5 h-5 text-primary" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveSession('MORNING')}
          className={cn(
            'text-left bg-card p-5 rounded-xl border shadow-sm transition-all',
            activeSession === 'MORNING'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'hover:border-amber-300'
          )}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-500" />
                Morning Attendance
              </p>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-xl font-bold text-green-600">
                  {summary.morningPresent} Present
                </span>
                <span className="text-sm font-semibold text-red-600">
                  {summary.morningAbsent} Absent
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {summary.morningUnmarked > 0
                  ? `${summary.morningUnmarked} not marked yet`
                  : 'All students marked'}
              </p>
            </div>
            <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-full">
              <Sun className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSession('EVENING')}
          className={cn(
            'text-left bg-card p-5 rounded-xl border shadow-sm transition-all',
            activeSession === 'EVENING'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'hover:border-indigo-300'
          )}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Sunset className="w-4 h-4 text-indigo-500" />
                Evening Attendance
              </p>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-xl font-bold text-green-600">
                  {summary.eveningPresent} Present
                </span>
                <span className="text-sm font-semibold text-red-600">
                  {summary.eveningAbsent} Absent
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {summary.eveningUnmarked > 0
                  ? `${summary.eveningUnmarked} not marked yet`
                  : 'All students marked'}
              </p>
            </div>
            <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-full">
              <Sunset className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
        </button>
      </div>

      {/* Separate Morning / Evening Session Switcher + Table */}
      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        {/* Session Tabs */}
        <div className="px-5 pt-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSession('MORNING')}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-lg border-b-2 transition-colors',
                activeSession === 'MORNING'
                  ? 'border-amber-500 text-amber-700 dark:text-amber-400 bg-card'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Sun className="w-4 h-4 text-amber-500" />
              Morning Attendance
            </button>
            <button
              type="button"
              onClick={() => setActiveSession('EVENING')}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-t-lg border-b-2 transition-colors',
                activeSession === 'EVENING'
                  ? 'border-indigo-500 text-indigo-700 dark:text-indigo-400 bg-card'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Sunset className="w-4 h-4 text-indigo-500" />
              Evening Attendance
            </button>
          </div>

          <p className="text-xs text-muted-foreground pb-2 sm:pb-0">
            Currently editing:{' '}
            <span className="font-semibold text-foreground">
              {activeSession === 'MORNING' ? 'Morning Session' : 'Evening Session'}
            </span>{' '}
            • {formattedDate}
          </p>
        </div>

        {/* Search & Session Actions */}
        <div className="p-5 border-b flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search by student name, roll no., admission no..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="text-xs text-muted-foreground">
              Date: <span className="font-semibold text-foreground">{formattedDate}</span> (
              {formattedDay})
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={handleSaveActiveSession}
              disabled={classStudents.length === 0}
              className="gap-2"
            >
              <Save className="w-4 h-4" />
              {activeSession === 'MORNING'
                ? `Save Morning Attendance${activeDirty ? ' *' : ''}`
                : `Save Evening Attendance${activeDirty ? ' *' : ''}`}
            </Button>
          </div>
        </div>

        {!assignedClass ? (
          <div className="py-12 text-center px-6 space-y-2">
            <p className="font-medium">No Class Assigned</p>
            <p className="text-sm text-muted-foreground">
              Ask your School Admin to assign a class (Class 1–Class 10) to your teacher account.
            </p>
          </div>
        ) : classStudents.length === 0 ? (
          <div className="py-12 text-center px-6 space-y-3">
            <GraduationCap className="w-10 h-10 text-muted-foreground/40 mx-auto" />
            <div>
              <p className="font-medium">No students enrolled in {assignedClass} yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Add students in the Add Student module to take their Morning and Evening attendance.
              </p>
            </div>
            <Link
              href="/dashboard/teacher/students"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Go to Add Student
            </Link>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-12 text-center px-6 space-y-1">
            <p className="font-medium">No matching students found</p>
            <p className="text-sm text-muted-foreground">Try a different search keyword.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
                <tr>
                  <th className="px-6 py-3.5 text-left">Roll / Adm No.</th>
                  <th className="px-6 py-3.5 text-left">Student Name</th>
                  <th className="px-6 py-3.5 text-left">Date</th>
                  <th className="px-6 py-3.5 text-left">
                    {activeSession === 'MORNING'
                      ? 'Morning Attendance'
                      : 'Evening Attendance'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm">
                {filteredStudents.map((student) => {
                  const status = activeDrafts[student.id];
                  const parentName =
                    student.parentName || student.fatherName || student.guardianName || '';

                  return (
                    <tr
                      key={`${activeSession}-${student.id}`}
                      className="hover:bg-muted/40 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="font-semibold">Roll #{student.rollNo || '-'}</p>
                        <p className="text-xs text-muted-foreground">
                          Adm: {student.admissionNo}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold">{student.name}</p>
                            {parentName && (
                              <p className="text-xs text-muted-foreground">
                                Parent: {parentName}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <p className="font-medium">{formattedDate}</p>
                        <p className="text-xs text-muted-foreground">{formattedDay}</p>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveStudentStatus(student.id, 'PRESENT')}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                              status === 'PRESENT'
                                ? 'bg-green-600 text-white border-green-600 shadow-sm'
                                : 'bg-background text-muted-foreground hover:text-green-700 hover:border-green-300'
                            )}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Present
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveStudentStatus(student.id, 'ABSENT')}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                              status === 'ABSENT'
                                ? 'bg-red-600 text-white border-red-600 shadow-sm'
                                : 'bg-background text-muted-foreground hover:text-red-700 hover:border-red-300'
                            )}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
