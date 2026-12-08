'use client';

import { useMemo, useState } from 'react';
import {
  endOfMonth,
  format,
  isValid,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { DateRange } from 'react-day-picker';
import {
  BarChart3,
  Calendar as CalendarIcon,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Download,
  Search,
  Sun,
  Sunset,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { StudentRecord, useStudentStore } from '@/stores/student.store';
import { TEACHER_CLASS_OPTIONS, useTeacherStore } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import {
  SessionAttendanceStatus,
  useAttendanceStore,
} from '@/stores/attendance.store';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

type DailyOverallStatus = 'PRESENT' | 'ABSENT' | 'UNMARKED';

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

/**
 * Daily Present / Absent rule:
 * - If Morning is PRESENT (even if Evening is ABSENT or unmarked) or Evening is PRESENT -> PRESENT
 * - Otherwise if Morning or Evening is ABSENT (neither session PRESENT) -> ABSENT
 * - If neither session is marked -> UNMARKED
 */
function evaluateDailyStudentStatus(
  morning?: SessionAttendanceStatus,
  evening?: SessionAttendanceStatus
): DailyOverallStatus {
  if (morning === 'PRESENT' || evening === 'PRESENT') {
    return 'PRESENT';
  }
  if (morning === 'ABSENT' || evening === 'ABSENT') {
    return 'ABSENT';
  }
  return 'UNMARKED';
}

interface StudentDayEntry {
  date: string;
  morning?: SessionAttendanceStatus;
  evening?: SessionAttendanceStatus;
  overall: DailyOverallStatus;
}

interface StudentAttendanceSummary {
  student: StudentRecord;
  presentDays: number;
  absentDays: number;
  markedDays: number;
  percentage: number;
  dayEntries: StudentDayEntry[];
}

export default function OverallAttendancePage() {
  const { schoolId, schoolName } = useActiveTenant();
  const { students } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const { allClasses } = useClassStore();
  const { records } = useAttendanceStore();

  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    format(new Date(), 'yyyy-MM')
  );
  const [fromDate, setFromDate] = useState<string>(() =>
    format(startOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [toDate, setToDate] = useState<string>(() =>
    format(endOfMonth(new Date()), 'yyyy-MM-dd')
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedClassKey, setExpandedClassKey] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Sync month picker -> sets full month range
  const handleMonthChange = (monthStr: string) => {
    if (!monthStr) return;
    const parsed = parseISO(`${monthStr}-01`);
    if (!isValid(parsed)) return;
    setSelectedMonth(monthStr);
    setFromDate(format(startOfMonth(parsed), 'yyyy-MM-dd'));
    setToDate(format(endOfMonth(parsed), 'yyyy-MM-dd'));
  };

  const handleTodayClick = () => {
    const now = new Date();
    const todayStr = format(now, 'yyyy-MM-dd');
    setSelectedMonth(format(now, 'yyyy-MM'));
    setFromDate(todayStr);
    setToDate(todayStr);
  };

  const handleFullMonthClick = () => {
    handleMonthChange(selectedMonth);
  };

  const dateRangeValue: DateRange | undefined = useMemo(() => {
    const from = parseISO(fromDate);
    const to = parseISO(toDate);
    if (!isValid(from)) return undefined;
    return {
      from,
      to: isValid(to) ? to : from,
    };
  }, [fromDate, toDate]);

  const handleCalendarRangeSelect = (range: DateRange | undefined) => {
    if (!range?.from) return;
    const nextFrom = format(range.from, 'yyyy-MM-dd');
    const nextTo = range.to ? format(range.to, 'yyyy-MM-dd') : nextFrom;
    setFromDate(nextFrom);
    setToDate(nextTo);
    setSelectedMonth(format(range.from, 'yyyy-MM'));
  };

  const effectiveRange = useMemo(() => {
    if (fromDate && toDate && fromDate > toDate) {
      return { from: toDate, to: fromDate };
    }
    return { from: fromDate, to: toDate || fromDate };
  }, [fromDate, toDate]);

  const schoolStudents = useMemo(
    () => students.filter((s) => matchesTenantScope(s, schoolId)),
    [students, schoolId]
  );

  const schoolTeachers = useMemo(
    () => allTeachers.filter((t) => matchesTenantScope(t, schoolId)),
    [allTeachers, schoolId]
  );

  const schoolRecordsInRange = useMemo(() => {
    return records.filter((r) => {
      if (!matchesTenantScope(r, schoolId)) return false;
      if (effectiveRange.from && r.date < effectiveRange.from) return false;
      if (effectiveRange.to && r.date > effectiveRange.to) return false;
      return true;
    });
  }, [records, schoolId, effectiveRange]);

  // All available classes (Class 1..10 + any custom classes)
  const classList = useMemo(() => {
    const list: string[] = [...TEACHER_CLASS_OPTIONS];
    const seen = new Set(list.map((c) => normalizeClassKey(c)));
    const custom = allClasses.filter((c) => matchesTenantScope(c, schoolId));
    for (const c of custom) {
      const key = normalizeClassKey(c.name);
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c.name);
      }
    }
    return list;
  }, [allClasses, schoolId]);

  const classReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return classList
      .map((className) => {
        const key = normalizeClassKey(className);
        const classStudents = schoolStudents
          .filter((s) => normalizeClassKey(s.class) === key)
          .sort((a, b) => {
            const rollA = Number.parseInt(a.rollNo || '', 10);
            const rollB = Number.parseInt(b.rollNo || '', 10);
            if (!Number.isNaN(rollA) && !Number.isNaN(rollB) && rollA !== rollB) {
              return rollA - rollB;
            }
            return a.name.localeCompare(b.name);
          });

        const teacher = schoolTeachers.find(
          (t) => normalizeClassKey(t.assignedClass) === key
        );
        const teacherName = teacher
          ? `${teacher.firstName} ${teacher.lastName}`.trim()
          : 'Unassigned';

        const studentSummaries: StudentAttendanceSummary[] = classStudents.map(
          (student) => {
            const byDate = new Map<
              string,
              { morning?: SessionAttendanceStatus; evening?: SessionAttendanceStatus }
            >();

            for (const rec of schoolRecordsInRange) {
              if (rec.studentId !== student.id) continue;
              const existing = byDate.get(rec.date) || {};
              if (rec.session === 'MORNING') existing.morning = rec.status;
              if (rec.session === 'EVENING') existing.evening = rec.status;
              byDate.set(rec.date, existing);
            }

            const dayEntries: StudentDayEntry[] = Array.from(byDate.entries())
              .sort(([dA], [dB]) => dB.localeCompare(dA))
              .map(([date, sessions]) => ({
                date,
                morning: sessions.morning,
                evening: sessions.evening,
                overall: evaluateDailyStudentStatus(
                  sessions.morning,
                  sessions.evening
                ),
              }));

            const presentDays = dayEntries.filter(
              (d) => d.overall === 'PRESENT'
            ).length;
            const absentDays = dayEntries.filter(
              (d) => d.overall === 'ABSENT'
            ).length;
            const markedDays = presentDays + absentDays;
            const percentage =
              markedDays > 0
                ? Math.round((presentDays / markedDays) * 1000) / 10
                : 0;

            return {
              student,
              presentDays,
              absentDays,
              markedDays,
              percentage,
              dayEntries,
            };
          }
        );

        const totalPresent = studentSummaries.reduce(
          (sum, s) => sum + s.presentDays,
          0
        );
        const totalAbsent = studentSummaries.reduce(
          (sum, s) => sum + s.absentDays,
          0
        );
        const totalMarked = totalPresent + totalAbsent;
        const percentage =
          totalMarked > 0
            ? Math.round((totalPresent / totalMarked) * 1000) / 10
            : 0;

        return {
          key,
          className,
          teacherName,
          totalStudents: classStudents.length,
          presentCount: totalPresent,
          absentCount: totalAbsent,
          markedCount: totalMarked,
          percentage,
          studentSummaries,
        };
      })
      .filter((cls) => {
        if (cls.totalStudents === 0 && cls.markedCount === 0) return false;
        if (!q) return true;
        return (
          cls.className.toLowerCase().includes(q) ||
          cls.teacherName.toLowerCase().includes(q) ||
          cls.studentSummaries.some(
            (s) =>
              s.student.name.toLowerCase().includes(q) ||
              s.student.admissionNo.toLowerCase().includes(q) ||
              (s.student.rollNo || '').toLowerCase().includes(q)
          )
        );
      });
  }, [classList, schoolStudents, schoolTeachers, schoolRecordsInRange, searchQuery]);

  const overallStats = useMemo(() => {
    const present = classReports.reduce((sum, c) => sum + c.presentCount, 0);
    const absent = classReports.reduce((sum, c) => sum + c.absentCount, 0);
    const marked = present + absent;
    const percentage =
      marked > 0 ? Math.round((present / marked) * 1000) / 10 : 0;

    return {
      totalStudents: schoolStudents.length,
      present,
      absent,
      marked,
      percentage,
    };
  }, [classReports, schoolStudents.length]);

  const handleExportCSV = () => {
    if (classReports.length === 0) {
      toast.info('No attendance data available to export for the selected range.');
      return;
    }

    const rows: string[] = [
      'Class,Roll No,Admission No,Student Name,Present Days,Absent Days,Marked Days,Attendance %',
    ];
    for (const cls of classReports) {
      for (const s of cls.studentSummaries) {
        rows.push(
          [
            `"${cls.className}"`,
            `"${s.student.rollNo || '-'}"`,
            `"${s.student.admissionNo}"`,
            `"${s.student.name}"`,
            s.presentDays,
            s.absentDays,
            s.markedDays,
            `${s.percentage}%`,
          ].join(',')
        );
      }
    }

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `overall-attendance-${effectiveRange.from}-to-${effectiveRange.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Attendance report exported');
  };

  const formattedRangeLabel = useMemo(() => {
    const f = parseISO(effectiveRange.from);
    const t = parseISO(effectiveRange.to);
    if (!isValid(f)) return 'Select dates';
    if (!isValid(t) || effectiveRange.from === effectiveRange.to) {
      return format(f, 'dd MMM yyyy');
    }
    return `${format(f, 'dd MMM yyyy')} – ${format(t, 'dd MMM yyyy')}`;
  }, [effectiveRange]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Overall Attendance</h1>
          <p className="text-muted-foreground mt-1">
            View student Present &amp; Absent attendance reports by month or date range
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>

        <Button onClick={handleExportCSV} className="gap-2">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Calendar Month + From / To Date Range Controls */}
      <div className="bg-card rounded-xl border p-4 shadow-sm space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Month Selector */}
            <div className="flex items-center gap-2 bg-background border rounded-lg px-3 py-1.5">
              <span className="text-xs font-medium text-muted-foreground">Month:</span>
              <input
                type="month"
                aria-label="Select attendance month"
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
              />
            </div>

            {/* From Date */}
            <div className="flex items-center gap-2 bg-background border rounded-lg px-3 py-1.5">
              <span className="text-xs font-medium text-muted-foreground">From:</span>
              <input
                type="date"
                aria-label="Attendance from date"
                value={fromDate}
                onChange={(e) => {
                  if (e.target.value) setFromDate(e.target.value);
                }}
                className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
              />
            </div>

            {/* To Date */}
            <div className="flex items-center gap-2 bg-background border rounded-lg px-3 py-1.5">
              <span className="text-xs font-medium text-muted-foreground">To:</span>
              <input
                type="date"
                aria-label="Attendance to date"
                value={toDate}
                min={fromDate}
                onChange={(e) => {
                  if (e.target.value) setToDate(e.target.value);
                }}
                className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
              />
            </div>

            {/* Popover Range Calendar */}
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 h-9">
                  <CalendarIcon className="w-4 h-4 text-primary" />
                  <span>{formattedRangeLabel}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  selected={dateRangeValue}
                  onSelect={handleCalendarRangeSelect}
                  numberOfMonths={1}
                />
              </PopoverContent>
            </Popover>

            <Button type="button" variant="outline" size="sm" onClick={handleTodayClick}>
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleFullMonthClick}
            >
              Full Month
            </Button>
          </div>

          {/* Search */}
          <div className="relative w-full xl:w-72">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search class, teacher, or student..."
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Rule: A student marked <strong>Present</strong> in either Morning or Evening is
          counted as <strong>Present</strong> for that date; marked{' '}
          <strong>Absent</strong> in both (with neither Present) is counted as{' '}
          <strong>Absent</strong>.
        </p>
      </div>

      {/* Summary Cards (Total Students, Present, Absent, Attendance %) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card p-5 rounded-xl border shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Total Students</p>
            <h3 className="text-2xl font-bold mt-1">{overallStats.totalStudents}</h3>
          </div>
          <div className="p-3 bg-primary/10 rounded-full">
            <Users className="w-5 h-5 text-primary" />
          </div>
        </div>

        <div className="bg-card p-5 rounded-xl border shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Present</p>
            <h3 className="text-2xl font-bold mt-1 text-green-600">
              {overallStats.present}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Present student-days
            </p>
          </div>
          <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-full">
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
        </div>

        <div className="bg-card p-5 rounded-xl border shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Absent</p>
            <h3 className="text-2xl font-bold mt-1 text-red-600">
              {overallStats.absent}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Absent student-days
            </p>
          </div>
          <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-full">
            <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          </div>
        </div>

        <div className="bg-card p-5 rounded-xl border shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Attendance %</p>
            <h3 className="text-2xl font-bold mt-1">
              {overallStats.marked > 0 ? `${overallStats.percentage}%` : '—'}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {overallStats.marked > 0
                ? `${overallStats.marked} marked student-days`
                : 'No attendance marked in range'}
            </p>
          </div>
          <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
            <BarChart3 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
        </div>
      </div>

      {/* Class-wise Attendance Report */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Class-wise Attendance Report</h2>
          <span className="text-xs text-muted-foreground">
            Range: {formattedRangeLabel}
          </span>
        </div>

        {classReports.length === 0 ? (
          <div className="bg-card rounded-xl border p-12 text-center space-y-2">
            <Users className="w-10 h-10 text-muted-foreground/40 mx-auto" />
            <p className="font-medium">No attendance data found</p>
            <p className="text-sm text-muted-foreground">
              {schoolStudents.length === 0
                ? 'Enroll students in a class first, then teachers can mark Morning & Evening attendance.'
                : 'No classes or students match your search or selected date range.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {classReports.map((cls) => {
              const isExpanded = expandedClassKey === cls.key;

              return (
                <div
                  key={cls.key}
                  className="bg-card rounded-xl border shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedClassKey(isExpanded ? null : cls.key)
                    }
                    className="w-full p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/30 transition-colors text-left"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary text-primary-foreground font-bold flex items-center justify-center shrink-0">
                        {cls.className.replace(/^Class\s+/i, 'C')}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-base">{cls.className}</p>
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {cls.totalStudents} student
                          {cls.totalStudents === 1 ? '' : 's'} • Teacher:{' '}
                          {cls.teacherName}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-6">
                      <div className="text-center">
                        <p className="text-lg font-bold text-green-600">
                          {cls.presentCount}
                        </p>
                        <p className="text-xs text-muted-foreground">Present</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-red-600">
                          {cls.absentCount}
                        </p>
                        <p className="text-xs text-muted-foreground">Absent</p>
                      </div>
                      <div className="text-center min-w-[70px]">
                        <p className="text-lg font-bold text-primary">
                          {cls.markedCount > 0 ? `${cls.percentage}%` : '—'}
                        </p>
                        <p className="text-xs text-muted-foreground">Attendance</p>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t bg-muted/10 overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                          <tr>
                            <th className="px-5 py-3">Roll / Adm No.</th>
                            <th className="px-5 py-3">Student Name</th>
                            <th className="px-5 py-3">Present Days</th>
                            <th className="px-5 py-3">Absent Days</th>
                            <th className="px-5 py-3">Attendance %</th>
                            <th className="px-5 py-3">Session Details (In Range)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {cls.studentSummaries.map((item) => (
                            <tr
                              key={item.student.id}
                              className="hover:bg-muted/30 transition-colors"
                            >
                              <td className="px-5 py-3.5 whitespace-nowrap">
                                <p className="font-semibold">
                                  Roll #{item.student.rollNo || '-'}
                                </p>
                                <p className="text-xs text-muted-foreground font-mono">
                                  Adm: {item.student.admissionNo}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 font-medium">
                                {item.student.name}
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-green-600">
                                {item.presentDays}
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-red-600">
                                {item.absentDays}
                              </td>
                              <td className="px-5 py-3.5 font-semibold">
                                {item.markedDays > 0 ? `${item.percentage}%` : '—'}
                              </td>
                              <td className="px-5 py-3.5">
                                {item.dayEntries.length === 0 ? (
                                  <span className="text-xs text-muted-foreground">
                                    No attendance marked in selected range
                                  </span>
                                ) : (
                                  <div className="flex flex-wrap gap-2">
                                    {item.dayEntries.map((entry) => (
                                      <div
                                        key={entry.date}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-background text-xs"
                                      >
                                        <span className="font-medium">
                                          {format(parseISO(entry.date), 'dd MMM')}:
                                        </span>
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            'text-[10px] px-1.5 py-0',
                                            entry.overall === 'PRESENT'
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                              : 'bg-red-50 text-red-700 border-red-200'
                                          )}
                                        >
                                          {entry.overall}
                                        </Badge>
                                        <span
                                          className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground"
                                          title="Morning"
                                        >
                                          <Sun className="w-3 h-3 text-amber-500" />
                                          {entry.morning === 'PRESENT'
                                            ? 'P'
                                            : entry.morning === 'ABSENT'
                                              ? 'A'
                                              : '-'}
                                        </span>
                                        <span
                                          className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground"
                                          title="Evening"
                                        >
                                          <Sunset className="w-3 h-3 text-indigo-500" />
                                          {entry.evening === 'PRESENT'
                                            ? 'P'
                                            : entry.evening === 'ABSENT'
                                              ? 'A'
                                              : '-'}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
