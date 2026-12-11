export type ExamType =
  | 'FA1'
  | 'FA2'
  | 'FA3'
  | 'FA4'
  | 'SA1'
  | 'SA2'
  | 'Unit Test'
  | 'Mid-Term'
  | 'Final Exam'
  | string;

export interface ExamScheduleItem {
  id: string;
  date: string;
  day: string;
  subject: string;
  startTime: string;
  endTime: string;
  time: string;
  duration: string;
  maxMarks: number;
  class: string;
}

export interface StudentScore {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  marks: number;
  maxMarks: number;
  percentage: number;
  status: 'Passed' | 'Failed';
}

export interface Exam {
  id: string;
  tenantId?: string;
  academicYear?: string;
  name: string;
  type: ExamType;
  startDate: string;
  endDate: string;
  status: 'Scheduled' | 'Upcoming' | 'Completed';
  classes: string[];
  totalSubjects: number;
  totalStudents?: number;
  resultsPublished: boolean;
  averagePercentage?: number;
  schedule?: ExamScheduleItem[];
  createdById?: string;
  createdByRole?: 'SCHOOL_ADMIN' | 'TEACHER' | string;
  createdByName?: string;
}

export interface SubjectResult {
  subjectId: string;
  subjectName: string;
  highestMarks: number;
  highestScorer: string;
  lowestMarks: number;
  lowestScorer: string;
  averageMarks: number;
  passPercentage: number;
}

export interface ClassResult {
  classId: string;
  className: string;
  examId: string;
  totalStudents: number;
  passed: number;
  failed: number;
  averageMarks: number;
  passPercentage: number;
  subjects: SubjectResult[];
}
