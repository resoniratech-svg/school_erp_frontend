import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Exam, ExamScheduleItem, ClassResult, StudentScore, ExamType } from '@/types/exam.types';
import { examService } from '@/services/exam.service';
import { getActiveTenantScope } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';

export interface WeeklyTestScheduleItem {
  id: string;
  date: string;
  subject: string;
  time: string;
  duration: string;
  maxMarks: number;
  class: string;
  syllabus: string;
}

export interface WeeklyTestRecord {
  id: string;
  tenantId?: string;
  academicYear?: string;
  week: string;
  subject: string;
  class: string;
  date: string;
  maxMarks: number;
  avgScore?: number;
  highestScore?: number;
  lowestScore?: number;
  status: 'Scheduled' | 'Upcoming' | 'Completed' | 'Grading';
  totalStudents?: number;
  schedule?: WeeklyTestScheduleItem[];
  createdById?: string;
  createdByRole?: 'SCHOOL_ADMIN' | 'TEACHER' | string;
  createdByName?: string;
}

export function normalizeExamClassKey(value?: string | null): string {
  const trimmed = (value || '').trim().toLowerCase();
  if (!trimmed) return '';
  const match = trimmed.match(/^(?:class\s*|cls-?)?(\d+[a-z0-9-]*)$/i);
  if (match) return `class-${match[1].replace(/\s+/g, '')}`;
  return trimmed.replace(/\s+/g, '-');
}

export function formatTime12Hour(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24;
  const [hStr, mStr] = time24.split(':');
  const h = Number.parseInt(hStr, 10);
  const m = Number.parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatTimeSlot(startTime: string, endTime: string): string {
  if (startTime && endTime) {
    return `${formatTime12Hour(startTime)} - ${formatTime12Hour(endTime)}`;
  }
  if (startTime) return formatTime12Hour(startTime);
  return '-';
}

export function computeDurationLabel(startTime: string, endTime: string): string {
  if (!startTime || !endTime || !startTime.includes(':') || !endTime.includes(':')) {
    return '-';
  }
  const [sh, sm] = startTime.split(':').map((n) => Number.parseInt(n, 10));
  const [eh, em] = endTime.split(':').map((n) => Number.parseInt(n, 10));
  if ([sh, sm, eh, em].some(Number.isNaN)) return '-';
  const diffMins = eh * 60 + em - (sh * 60 + sm);
  if (diffMins <= 0) return '-';
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hrs > 0 && mins > 0) return `${hrs} hr${hrs > 1 ? 's' : ''} ${mins} min`;
  if (hrs > 0) return `${hrs} hour${hrs > 1 ? 's' : ''}`;
  return `${mins} min`;
}

export function getDayNameFromDate(dateStr: string): string {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', { weekday: 'long' });
}

function parseLocalExamDateTime(
  dateStr?: string,
  timeStr?: string,
  fallbackTime = '23:59'
): Date | null {
  if (!dateStr) return null;
  const dateParts = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  if (dateParts.length !== 3 || dateParts.some(Number.isNaN)) return null;
  const [year, month, day] = dateParts;

  const cleanTime = (timeStr || fallbackTime).trim();
  const timeParts = cleanTime.split(':').map((n) => Number.parseInt(n, 10));
  const [fbHours, fbMinutes] = fallbackTime
    .split(':')
    .map((n) => Number.parseInt(n, 10));
  const hours = Number.isNaN(timeParts[0]) ? fbHours : timeParts[0];
  const minutes = Number.isNaN(timeParts[1]) ? fbMinutes : timeParts[1];

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/**
 * Computes live exam status ('Upcoming' | 'Scheduled' | 'Completed') using the exact
 * scheduled dates and start/end times of its subjects against `now`.
 */
export function getExamLiveStatus(
  exam: Pick<Exam, 'status' | 'startDate' | 'endDate' | 'schedule'>,
  now: Date = new Date()
): Exam['status'] {
  const nowMs = now.getTime();
  const schedule = exam.schedule || [];

  if (schedule.length > 0) {
    const startTimes = schedule
      .map((item) => parseLocalExamDateTime(item.date, item.startTime, '00:00'))
      .filter((d): d is Date => d !== null)
      .map((d) => d.getTime());
    const endTimes = schedule
      .map((item) => parseLocalExamDateTime(item.date, item.endTime, '23:59'))
      .filter((d): d is Date => d !== null)
      .map((d) => d.getTime());

    if (endTimes.length > 0) {
      const latestEnd = Math.max(...endTimes);
      if (nowMs >= latestEnd) return 'Completed';
      if (startTimes.length > 0) {
        const earliestStart = Math.min(...startTimes);
        if (nowMs >= earliestStart) return 'Scheduled';
      }
      return 'Upcoming';
    }
  }

  const fallbackStart = parseLocalExamDateTime(exam.startDate, '00:00', '00:00');
  const fallbackEnd = parseLocalExamDateTime(exam.endDate, '23:59', '23:59');
  if (fallbackEnd && nowMs >= fallbackEnd.getTime()) return 'Completed';
  if (fallbackStart && nowMs >= fallbackStart.getTime()) return 'Scheduled';
  return 'Upcoming';
}

export function isExamCompleted(
  exam: Pick<Exam, 'status' | 'startDate' | 'endDate' | 'schedule'>,
  now: Date = new Date()
): boolean {
  return getExamLiveStatus(exam, now) === 'Completed';
}

export interface StudentSubjectMarkEntry {
  subject: string;
  marksObtained: number;
  maxMarks: number;
}

export interface StudentExamMarksRecord {
  id: string; // `${examId}__${studentId}`
  tenantId?: string;
  academicYear?: string;
  examId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  className: string;
  subjectMarks: StudentSubjectMarkEntry[];
  totalObtained: number;
  totalMaxMarks: number;
  percentage: number;
  status: 'Passed' | 'Failed';
  updatedAt: string;
  enteredByName?: string;
}

interface ExamState {
  allExams: Exam[];
  exams: Exam[];
  allWeeklyTests: WeeklyTestRecord[];
  weeklyTests: WeeklyTestRecord[];
  studentExamMarks: StudentExamMarksRecord[];
  isLoading: boolean;
  error: string | null;
  currentScores: StudentScore[];
  results: ClassResult[];
  weeklyResults: ClassResult[];

  // Actions
  fetchExams: () => Promise<void>;
  fetchWeeklyTests: () => Promise<void>;
  addExam: (
    exam: Omit<Exam, 'id' | 'resultsPublished' | 'averagePercentage'> & {
      schedule?: ExamScheduleItem[];
    }
  ) => Promise<Exam>;
  updateExam: (id: string, updates: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  addWeeklyTest: (test: Omit<WeeklyTestRecord, 'id'>) => Promise<WeeklyTestRecord>;
  deleteWeeklyTest: (id: string) => void;
  saveStudentExamMarks: (
    input: Omit<
      StudentExamMarksRecord,
      'id' | 'totalObtained' | 'totalMaxMarks' | 'percentage' | 'status' | 'updatedAt'
    >
  ) => StudentExamMarksRecord;
  fetchScores: (
    examId: string,
    classId: string,
    subjectId: string,
    isWeekly?: boolean
  ) => Promise<void>;
  saveScores: (
    examId: string,
    classId: string,
    subjectId: string,
    scores: StudentScore[],
    isWeekly?: boolean
  ) => Promise<void>;
  fetchResults: (filters: { classId?: string; examType?: ExamType }) => Promise<void>;
  fetchWeeklyResults: (filters: { classId?: string; weekName?: string }) => Promise<void>;
}

export const useExamStore = create<ExamState>()(
  persist(
    (set, get) => ({
      allExams: [],
      exams: [],
      allWeeklyTests: [],
      weeklyTests: [],
      studentExamMarks: [],
      isLoading: false,
      error: null,
      currentScores: [],
      results: [],
      weeklyResults: [],

      fetchExams: async () => {
        const { schoolId } = getActiveTenantScope();
        const scoped = get().allExams.filter((e) => matchesTenantScope(e, schoolId));
        set({ exams: scoped, isLoading: false });
      },

      fetchWeeklyTests: async () => {
        const { schoolId } = getActiveTenantScope();
        const scoped = get().allWeeklyTests.filter((t) => matchesTenantScope(t, schoolId));
        set({ weeklyTests: scoped, isLoading: false });
      },

      addExam: async (examData) => {
        const { schoolId, academicYear } = getActiveTenantScope();
        const newExam: Exam = {
          ...examData,
          academicYear: examData.academicYear || academicYear,
          id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          tenantId: examData.tenantId || schoolId || undefined,
          resultsPublished: false,
          averagePercentage: 0,
          schedule: examData.schedule || [],
        };
        const updatedAll = [newExam, ...get().allExams];
        const scoped = updatedAll.filter((e) => matchesTenantScope(e, schoolId));
        set({ allExams: updatedAll, exams: scoped, isLoading: false });
        return newExam;
      },

      updateExam: (id, updates) => {
        const { schoolId } = getActiveTenantScope();
        const updatedAll = get().allExams.map((exam) =>
          exam.id === id ? { ...exam, ...updates } : exam
        );
        const scoped = updatedAll.filter((e) => matchesTenantScope(e, schoolId));
        set({ allExams: updatedAll, exams: scoped });
      },

      deleteExam: (id) => {
        const { schoolId } = getActiveTenantScope();
        const updatedAll = get().allExams.filter((exam) => exam.id !== id);
        const updatedMarks = get().studentExamMarks.filter((m) => m.examId !== id);
        const scoped = updatedAll.filter((e) => matchesTenantScope(e, schoolId));
        set({ allExams: updatedAll, exams: scoped, studentExamMarks: updatedMarks });
      },

      addWeeklyTest: async (testData) => {
        const { schoolId, academicYear } = getActiveTenantScope();
        const newTest: WeeklyTestRecord = {
          ...testData,
          academicYear: testData.academicYear || academicYear,
          id: `weekly-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          tenantId: testData.tenantId || schoolId || undefined,
        };
        const updatedAll = [newTest, ...get().allWeeklyTests];
        const scoped = updatedAll.filter((t) => matchesTenantScope(t, schoolId));
        set({ allWeeklyTests: updatedAll, weeklyTests: scoped, isLoading: false });
        return newTest;
      },

      deleteWeeklyTest: (id) => {
        const { schoolId } = getActiveTenantScope();
        const updatedAll = get().allWeeklyTests.filter((t) => t.id !== id);
        const scoped = updatedAll.filter((t) => matchesTenantScope(t, schoolId));
        set({ allWeeklyTests: updatedAll, weeklyTests: scoped });
      },

      saveStudentExamMarks: (input) => {
        const { schoolId, academicYear } = getActiveTenantScope();
        const resolvedTenant = input.tenantId || schoolId || undefined;
        const totalObtained = input.subjectMarks.reduce(
          (sum, s) => sum + (Number(s.marksObtained) || 0),
          0
        );
        const totalMaxMarks = input.subjectMarks.reduce(
          (sum, s) => sum + (Number(s.maxMarks) || 0),
          0
        );
        const percentage =
          totalMaxMarks > 0
            ? Math.round((totalObtained / totalMaxMarks) * 1000) / 10
            : 0;
        const allSubjectsPassed = input.subjectMarks.every((s) =>
          s.maxMarks > 0 ? (s.marksObtained / s.maxMarks) * 100 >= 35 : true
        );
        const record: StudentExamMarksRecord = {
          ...input,
          academicYear: input.academicYear || academicYear,
          id: `${input.examId}__${input.studentId}`,
          tenantId: resolvedTenant,
          totalObtained,
          totalMaxMarks,
          percentage,
          status: allSubjectsPassed && percentage >= 35 ? 'Passed' : 'Failed',
          updatedAt: new Date().toISOString(),
        };

        const existing = get().studentExamMarks;
        const nextMarks = existing.some((m) => m.id === record.id)
          ? existing.map((m) => (m.id === record.id ? record : m))
          : [record, ...existing];

        // Update exam average percentage and resultsPublished flag
        const examMarksList = nextMarks.filter((m) => m.examId === input.examId);
        const examAvg =
          examMarksList.length > 0
            ? Math.round(
                (examMarksList.reduce((sum, m) => sum + m.percentage, 0) /
                  examMarksList.length) *
                  10
              ) / 10
            : 0;

        const updatedExams = get().allExams.map((e) =>
          e.id === input.examId
            ? { ...e, resultsPublished: true, averagePercentage: examAvg }
            : e
        );
        const scopedExams = updatedExams.filter((e) => matchesTenantScope(e, schoolId));

        set({
          studentExamMarks: nextMarks,
          allExams: updatedExams,
          exams: scopedExams,
        });
        return record;
      },

      fetchScores: async (examId, classId, subjectId, isWeekly) => {
        set({ isLoading: true, currentScores: [] });
        try {
          const data = await examService.getStudentsForMarksEntry(
            examId,
            classId,
            subjectId,
            isWeekly
          );
          set({ currentScores: data, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      saveScores: async (examId, classId, subjectId, scores, isWeekly) => {
        set({ isLoading: true });
        try {
          await examService.saveMarks(examId, classId, subjectId, scores, isWeekly);
          set({ isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      fetchResults: async (filters) => {
        set({ isLoading: true });
        try {
          const data = await examService.getResults(filters);
          set({ results: data, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      fetchWeeklyResults: async (filters) => {
        set({ isLoading: true });
        try {
          const data = await examService.getWeeklyResults(filters);
          set({ weeklyResults: data, isLoading: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },
    }),
    {
      name: 'school-erp-exams',
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (version < 2) {
          return {
            allExams: [],
            allWeeklyTests: [],
            studentExamMarks: [],
          };
        }
        return persistedState;
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        allExams: state.allExams,
        allWeeklyTests: state.allWeeklyTests,
        studentExamMarks: state.studentExamMarks,
      }),
    }
  )
);
