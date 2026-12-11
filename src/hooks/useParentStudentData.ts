import { useMemo } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { formatClassWithYear, useSchoolClasses } from '@/hooks/useSchoolClasses';
import {
  DEFAULT_ACADEMIC_YEAR,
  matchesAcademicYearScope,
  matchesTenantAndYearScope,
  matchesTenantScope,
  normalizeAcademicYear,
} from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';
import { getTeacherClassForYear, useTeacherStore } from '@/stores/teacher.store';
import {
  SessionAttendanceStatus,
  useAttendanceStore,
} from '@/stores/attendance.store';
import {
  normalizeTimetableClassKey,
  TIMETABLE_DAYS,
  useTimetableStore,
} from '@/stores/timetable.store';
import { useLeaveStore } from '@/stores/leave.store';
import { resolveStudentEffectiveFee, useFeeStore } from '@/stores/fee.store';
import { useSubjectStore } from '@/stores/subject.store';
import { useHomeworkStore } from '@/stores/homework.store';

export interface ChildDailyAttendanceRow {
  date: string;
  formattedDate: string;
  dayName: string;
  morning?: SessionAttendanceStatus;
  evening?: SessionAttendanceStatus;
}

export function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export function useParentStudentData() {
  const { user } = useAuthStore();
  const { schoolId, schoolName } = useActiveTenant();
  const { students } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const { records: attendanceRecords } = useAttendanceStore();
  const { timetables } = useTimetableStore();
  const { persistedStudentLeaves } = useLeaveStore();
  const { allStructures, allStudentFees, allPayments, studentFeeOverrides } =
    useFeeStore();
  const { subjects } = useSubjectStore();
  const { homeworks } = useHomeworkStore();

  const linkedStudent = useMemo(() => {
    if (user?.studentId) {
      const byId = students.find((s) => s.id === user.studentId);
      if (byId) return byId;
    }
    if (user?.email) {
      const normalized = user.email.trim().toLowerCase();
      return (
        students.find(
          (s) =>
            (!schoolId || s.tenantId === schoolId) &&
            (s.parentEmail || s.email || '').trim().toLowerCase() === normalized
        ) || null
      );
    }
    return null;
  }, [students, user?.studentId, user?.email, schoolId]);

  const studentAcademicYear =
    normalizeAcademicYear(linkedStudent?.academicYear) || DEFAULT_ACADEMIC_YEAR;
  const { matchesClass, resolveClassName } = useSchoolClasses(studentAcademicYear);

  const studentId = linkedStudent?.id || user?.studentId || '';
  const studentName =
    linkedStudent?.name || user?.studentName || user?.firstName || 'Student';
  const rawStudentClass = linkedStudent?.class || user?.assignedClass || '';
  const studentClass = useMemo(
    () => resolveClassName(rawStudentClass),
    [resolveClassName, rawStudentClass]
  );
  const studentClassWithYear = useMemo(
    () => formatClassWithYear(studentClass, studentAcademicYear),
    [studentClass, studentAcademicYear]
  );
  const rollNo = linkedStudent?.rollNo || user?.rollNo || '';
  const admissionNo = linkedStudent?.admissionNo || '';
  const address = linkedStudent?.address || '';
  const phone = linkedStudent?.phone || user?.phone || '';
  const alternatePhone = linkedStudent?.alternatePhone || '';
  const dob = linkedStudent?.dob || '';
  const status = linkedStudent?.status || 'Active';

  const parentName =
    linkedStudent?.parentName ||
    linkedStudent?.fatherName ||
    linkedStudent?.guardianName ||
    `${user?.firstName || ''} ${user?.lastName || ''}`.trim() ||
    'Parent';
  const parentEmail =
    linkedStudent?.parentEmail || linkedStudent?.email || user?.email || '';

  const classKey = useMemo(() => normalizeClassKey(studentClass), [studentClass]);

  const classTeacher = useMemo(() => {
    if (!studentClass) return null;
    return (
      allTeachers.find((t) => {
        if (!matchesTenantScope(t, schoolId)) return false;
        const tClass = getTeacherClassForYear(t, studentAcademicYear);
        return Boolean(tClass) && matchesClass(tClass, studentClass);
      }) || null
    );
  }, [allTeachers, schoolId, studentAcademicYear, studentClass, matchesClass]);

  // Real Morning + Evening attendance rows grouped by date for this child
  const dailyAttendanceRows = useMemo<ChildDailyAttendanceRow[]>(() => {
    if (!studentId) return [];
    const byDate = new Map<
      string,
      { morning?: SessionAttendanceStatus; evening?: SessionAttendanceStatus }
    >();

    for (const rec of attendanceRecords) {
      if (rec.studentId !== studentId) continue;
      if (schoolId && rec.tenantId && rec.tenantId !== schoolId) continue;
      const existing = byDate.get(rec.date) || {};
      if (rec.session === 'MORNING') existing.morning = rec.status;
      if (rec.session === 'EVENING') existing.evening = rec.status;
      byDate.set(rec.date, existing);
    }

    return Array.from(byDate.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, sessions]) => {
        const parsed = parseISO(date);
        return {
          date,
          formattedDate: isValid(parsed) ? format(parsed, 'dd MMM yyyy') : date,
          dayName: isValid(parsed) ? format(parsed, 'EEEE') : '',
          morning: sessions.morning,
          evening: sessions.evening,
        };
      });
  }, [attendanceRecords, studentId, schoolId]);

  const attendanceStats = useMemo(() => {
    let morningPresent = 0;
    let morningAbsent = 0;
    let eveningPresent = 0;
    let eveningAbsent = 0;
    let presentDays = 0;
    let absentDays = 0;

    for (const row of dailyAttendanceRows) {
      if (row.morning === 'PRESENT') morningPresent++;
      else if (row.morning === 'ABSENT') morningAbsent++;

      if (row.evening === 'PRESENT') eveningPresent++;
      else if (row.evening === 'ABSENT') eveningAbsent++;

      if (row.morning === 'PRESENT' || row.evening === 'PRESENT') {
        presentDays++;
      } else if (row.morning === 'ABSENT' || row.evening === 'ABSENT') {
        absentDays++;
      }
    }

    const totalDays = presentDays + absentDays;
    const dailyPercentage =
      totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : 0;

    const presentSessions = morningPresent + eveningPresent;
    const absentSessions = morningAbsent + eveningAbsent;
    const totalMarkedSessions = presentSessions + absentSessions;
    const percentage =
      totalMarkedSessions > 0
        ? Math.round((presentSessions / totalMarkedSessions) * 1000) / 10
        : 0;

    return {
      morningPresent,
      morningAbsent,
      eveningPresent,
      eveningAbsent,
      presentSessions,
      absentSessions,
      totalMarkedSessions,
      percentage,
      presentDays,
      absentDays,
      totalDays,
      dailyPercentage,
    };
  }, [dailyAttendanceRows]);

  // Real Timetable for this child's class
  const liveTimetable = useMemo(() => {
    if (!schoolId || !studentClass) return null;
    const normCls = normalizeTimetableClassKey(studentClass);
    const yearId = `${schoolId}::${studentAcademicYear}::${normCls}`;
    const legacyId = `${schoolId}::${normCls}`;
    return (
      timetables.find((t) => t.id === yearId) ||
      (studentAcademicYear === DEFAULT_ACADEMIC_YEAR
        ? timetables.find((t) => t.id === legacyId)
        : undefined) ||
      timetables.find(
        (t) =>
          matchesTenantAndYearScope(t, schoolId, studentAcademicYear) &&
          matchesClass(t.className, studentClass)
      ) ||
      null
    );
  }, [timetables, schoolId, studentAcademicYear, studentClass, matchesClass]);

  const todayName = useMemo(() => format(new Date(), 'EEEE'), []);
  const todayTimetableSlots = useMemo(() => {
    if (!liveTimetable) return [];
    const dayKey = TIMETABLE_DAYS.find((d) => d === todayName);
    if (!dayKey) return [];
    return liveTimetable.timeSlots.map((timeSlot) => ({
      timeSlot,
      cell: liveTimetable.grid[dayKey]?.[timeSlot] || {
        type: 'FREE' as const,
        subject: 'Free Period',
      },
    }));
  }, [liveTimetable, todayName]);

  // Real Student Leaves for this child
  const childLeaves = useMemo(() => {
    return persistedStudentLeaves.filter((leave) => {
      if (schoolId && leave.tenantId && leave.tenantId !== schoolId) return false;
      if (studentId) return leave.studentId === studentId;
      return leave.userId === user?.id;
    });
  }, [persistedStudentLeaves, schoolId, studentId, user?.id]);

  // Real Subjects for this child's class
  const classSubjects = useMemo(() => {
    return subjects.filter(
      (s) =>
        matchesTenantAndYearScope(s, schoolId, studentAcademicYear) &&
        (!studentClass ||
          s.classes.includes('ALL') ||
          s.classes.some((c) => matchesClass(c, studentClass)))
    );
  }, [subjects, schoolId, studentAcademicYear, studentClass, matchesClass]);

  // Real Homework for this child's class
  const classHomework = useMemo(() => {
    if (!studentClass) return [];
    return homeworks.filter(
      (hw) =>
        matchesAcademicYearScope(hw, studentAcademicYear) &&
        matchesClass(hw.class, studentClass)
    );
  }, [homeworks, studentAcademicYear, studentClass, matchesClass]);

  // Real Fee data for this child & class
  const feeData = useMemo(() => {
    const schoolStructures = allStructures.filter(
      (s) =>
        matchesTenantAndYearScope(s, schoolId, studentAcademicYear) &&
        (!s.className ||
          !studentClass ||
          matchesClass(s.className, studentClass) ||
          matchesClass(s.classId, studentClass))
    );
    const structureTotal = schoolStructures.reduce(
      (sum, s) => sum + (s.totalAmount || 0),
      0
    );

    const matchedStudentFee = allStudentFees.find(
      (f) =>
        matchesTenantScope(f, schoolId) &&
        ((admissionNo &&
          f.admissionNumber?.toLowerCase() === admissionNo.toLowerCase()) ||
          f.studentId === studentId ||
          f.studentName.toLowerCase() === studentName.toLowerCase())
    );

    const studentPayments = allPayments.filter(
      (p) =>
        matchesTenantAndYearScope(p, schoolId, studentAcademicYear) &&
        (p.studentId === studentId ||
          (admissionNo &&
            p.admissionNumber?.toLowerCase() === admissionNo.toLowerCase()) ||
          (p.student.toLowerCase() === studentName.toLowerCase() &&
            (!p.class || matchesClass(p.class, studentClass))))
    );

    const matchedOverride =
      studentFeeOverrides.find(
        (o) =>
          o.studentId === studentId &&
          matchesTenantAndYearScope(o, schoolId, studentAcademicYear)
      ) || null;

    const totalPaymentsMade = studentPayments
      .filter((p) => p.status === 'Success')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    const fallbackBase = matchedStudentFee?.totalFee ?? structureTotal;
    const effective = resolveStudentEffectiveFee(fallbackBase, matchedOverride);
    const paidAmount = Math.max(matchedStudentFee?.paidAmount ?? 0, totalPaymentsMade);
    const dueAmount = Math.max(0, effective.totalFee - paidAmount);

    return {
      structures: schoolStructures,
      studentFee: matchedStudentFee || null,
      override: matchedOverride,
      payments: studentPayments,
      baseAmount: effective.baseFee,
      discountAmount: effective.discountAmount,
      discountReason: matchedOverride?.discountReason || '',
      totalAmount: effective.totalFee,
      paidAmount,
      dueAmount,
    };
  }, [
    allStructures,
    allStudentFees,
    allPayments,
    studentFeeOverrides,
    schoolId,
    studentClass,
    classKey,
    admissionNo,
    studentId,
    studentAcademicYear,
    studentName,
  ]);

  return {
    user,
    schoolId,
    schoolName,
    linkedStudent,
    studentId,
    studentAcademicYear,
    studentName,
    studentClass,
    studentClassWithYear,
    rollNo,
    admissionNo,
    address,
    phone,
    alternatePhone,
    dob,
    status,
    parentName,
    parentEmail,
    dailyAttendanceRows,
    attendanceStats,
    liveTimetable,
    todayName,
    todayTimetableSlots,
    childLeaves,
    classSubjects,
    classTeacher,
    classHomework,
    feeData,
  };
}
