'use client';

import { useMemo, useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import {
  Calendar as CalendarIcon,
  CheckCircle,
  Sun,
  Sunset,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { SessionAttendanceStatus } from '@/stores/attendance.store';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type AttendanceViewMode = 'month' | 'date' | 'all';

function SessionBadge({ status }: { status?: SessionAttendanceStatus }) {
  if (status === 'PRESENT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
        <CheckCircle className="w-3.5 h-3.5" />
        PRESENT
      </span>
    );
  }
  if (status === 'ABSENT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
        <XCircle className="w-3.5 h-3.5" />
        ABSENT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground">
      Not Marked
    </span>
  );
}

export default function StudentAttendancePage() {
  const {
    schoolName,
    studentName,
    studentClass,
    rollNo,
    admissionNo,
    dailyAttendanceRows,
  } = useParentStudentData();

  const [viewMode, setViewMode] = useState<AttendanceViewMode>('month');
  const [displayMonth, setDisplayMonth] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);

  const selectedMonthKey = format(displayMonth, 'yyyy-MM');
  const selectedDateKey = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : '';

  // Calendar day status highlights from real saved attendance
  const calendarHighlights = useMemo(() => {
    const presentDays: Date[] = [];
    const absentDays: Date[] = [];
    const mixedDays: Date[] = [];

    for (const row of dailyAttendanceRows) {
      const parsed = parseISO(row.date);
      if (!isValid(parsed)) continue;

      const hasPresent =
        row.morning === 'PRESENT' || row.evening === 'PRESENT';
      const hasAbsent = row.morning === 'ABSENT' || row.evening === 'ABSENT';

      if (hasPresent && hasAbsent) {
        mixedDays.push(parsed);
      } else if (hasPresent) {
        presentDays.push(parsed);
      } else if (hasAbsent) {
        absentDays.push(parsed);
      }
    }

    return { presentDays, absentDays, mixedDays };
  }, [dailyAttendanceRows]);

  const visibleRows = useMemo(() => {
    if (viewMode === 'date' && selectedDate && selectedDateKey) {
      const existing = dailyAttendanceRows.find((r) => r.date === selectedDateKey);
      if (existing) return [existing];
      return [
        {
          date: selectedDateKey,
          formattedDate: format(selectedDate, 'dd MMM yyyy'),
          dayName: format(selectedDate, 'EEEE'),
          morning: undefined,
          evening: undefined,
        },
      ];
    }

    if (viewMode === 'month') {
      return dailyAttendanceRows.filter((row) =>
        row.date.startsWith(selectedMonthKey)
      );
    }

    return dailyAttendanceRows;
  }, [
    viewMode,
    selectedDate,
    selectedDateKey,
    selectedMonthKey,
    dailyAttendanceRows,
  ]);

  const stats = useMemo(() => {
    let morningPresent = 0;
    let morningAbsent = 0;
    let eveningPresent = 0;
    let eveningAbsent = 0;

    for (const row of visibleRows) {
      if (row.morning === 'PRESENT') morningPresent++;
      else if (row.morning === 'ABSENT') morningAbsent++;

      if (row.evening === 'PRESENT') eveningPresent++;
      else if (row.evening === 'ABSENT') eveningAbsent++;
    }

    const presentSessions = morningPresent + eveningPresent;
    const totalMarked =
      morningPresent + morningAbsent + eveningPresent + eveningAbsent;
    const percentage =
      totalMarked > 0 ? Math.round((presentSessions / totalMarked) * 1000) / 10 : 0;

    return {
      morningPresent,
      morningAbsent,
      eveningPresent,
      eveningAbsent,
      presentSessions,
      totalMarked,
      percentage,
    };
  }, [visibleRows]);

  const handleSelectCalendarDate = (day: Date | undefined) => {
    if (!day) {
      setSelectedDate(undefined);
      setViewMode('month');
      return;
    }
    setSelectedDate(day);
    setDisplayMonth(day);
    setViewMode('date');
  };

  const handleMonthInputChange = (monthStr: string) => {
    if (!monthStr) return;
    const parsed = parseISO(`${monthStr}-01`);
    if (!isValid(parsed)) return;
    setDisplayMonth(parsed);
    setSelectedDate(undefined);
    setViewMode('month');
  };

  return (
    <div className="space-y-6">
      {/* Header & Month / Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Attendance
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
            Select a calendar date or month to check Morning &amp; Evening attendance for{' '}
            {studentName}
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-card border rounded-xl p-2 shadow-sm">
          <CalendarIcon className="w-4 h-4 text-primary ml-1" />
          <input
            type="month"
            aria-label="Filter attendance by month"
            value={selectedMonthKey}
            onChange={(e) => handleMonthInputChange(e.target.value)}
            className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer"
          />
          <Button
            type="button"
            size="sm"
            variant={viewMode === 'month' ? 'default' : 'outline'}
            onClick={() => {
              setSelectedDate(undefined);
              setViewMode('month');
            }}
            className="text-xs h-8"
          >
            Full Month
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === 'all' ? 'default' : 'outline'}
            onClick={() => {
              setSelectedDate(undefined);
              setViewMode('all');
            }}
            className="text-xs h-8"
          >
            All Dates
          </Button>
        </div>
      </div>

      {/* Live Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-card p-5 rounded-xl border shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                Morning Attendance
              </p>
              <div className="flex items-baseline gap-3 mt-1.5">
                <span className="text-xl font-bold text-green-600">
                  {stats.morningPresent} Present
                </span>
                <span className="text-sm font-semibold text-red-600">
                  {stats.morningAbsent} Absent
                </span>
              </div>
            </div>
            <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-full">
              <Sun className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
        </div>

        <div className="bg-card p-5 rounded-xl border shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                <Sunset className="w-3.5 h-3.5 text-indigo-500" />
                Evening Attendance
              </p>
              <div className="flex items-baseline gap-3 mt-1.5">
                <span className="text-xl font-bold text-green-600">
                  {stats.eveningPresent} Present
                </span>
                <span className="text-sm font-semibold text-red-600">
                  {stats.eveningAbsent} Absent
                </span>
              </div>
            </div>
            <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-full">
              <Sunset className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
        </div>

        <div className="bg-card p-5 rounded-xl border shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Attendance Percentage
              </p>
              <h3 className="text-2xl font-bold mt-1">
                {stats.totalMarked > 0 ? `${stats.percentage}%` : '—'}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {stats.totalMarked > 0
                  ? `${stats.presentSessions} of ${stats.totalMarked} sessions present`
                  : 'No sessions marked yet'}
              </p>
            </div>
            <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
              <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Calendar Picker + Attendance Table */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Interactive Calendar */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Select Date or Month</CardTitle>
            <CardDescription>
              Click any date for daily status or switch months using the arrows.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleSelectCalendarDate}
              month={displayMonth}
              onMonthChange={(nextMonth) => {
                setDisplayMonth(nextMonth);
                if (viewMode === 'all') {
                  setViewMode('month');
                }
              }}
              modifiers={{
                presentDay: calendarHighlights.presentDays,
                absentDay: calendarHighlights.absentDays,
                mixedDay: calendarHighlights.mixedDays,
              }}
              modifiersClassNames={{
                presentDay:
                  'bg-emerald-100 text-emerald-800 font-semibold dark:bg-emerald-900/40 dark:text-emerald-300',
                absentDay:
                  'bg-red-100 text-red-800 font-semibold dark:bg-red-900/40 dark:text-red-300',
                mixedDay:
                  'bg-amber-100 text-amber-800 font-semibold dark:bg-amber-900/40 dark:text-amber-300',
              }}
              className="rounded-md border"
            />

            <div className="w-full flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Present
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                Absent
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                AM/PM Split
              </span>
            </div>

            {selectedDate && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => {
                  setSelectedDate(undefined);
                  setViewMode('month');
                }}
              >
                Show Full Month ({format(displayMonth, 'MMMM yyyy')})
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Attendance Records Table */}
        <div className="lg:col-span-8 bg-card rounded-xl border shadow-sm overflow-hidden">
          <div className="p-5 border-b flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold">
                {viewMode === 'date' && selectedDate
                  ? `Attendance for ${format(selectedDate, 'dd MMM yyyy (EEEE)')}`
                  : viewMode === 'month'
                    ? `Attendance Records (${format(displayMonth, 'MMMM yyyy')})`
                    : 'All Marked Attendance Dates'}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Synced live with the class teacher&apos;s Morning &amp; Evening attendance entries.
              </p>
            </div>
            <Badge variant="outline">
              {visibleRows.length} day{visibleRows.length === 1 ? '' : 's'}
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
                <tr>
                  <th className="px-6 py-4 text-left">Date</th>
                  <th className="px-6 py-4 text-left">Day</th>
                  <th className="px-6 py-4 text-left">Morning Attendance</th>
                  <th className="px-6 py-4 text-left">Evening Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-muted-foreground">
                      No attendance records found for {studentName}
                      {viewMode === 'month'
                        ? ` in ${format(displayMonth, 'MMMM yyyy')}.`
                        : '.'}
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row) => (
                    <tr key={row.date} className="hover:bg-muted/50 transition-colors">
                      <td className="px-6 py-4 font-medium whitespace-nowrap">
                        {row.formattedDate}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                        {row.dayName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <SessionBadge status={row.morning} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <SessionBadge status={row.evening} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
