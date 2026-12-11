'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Save,
  Search,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useResolvedTeacherClass } from '@/hooks/useSchoolClasses';
import { useLiveClock } from '@/hooks/useLiveClock';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';
import { useSubjectStore } from '@/stores/subject.store';
import {
  isExamCompleted,
  useExamStore,
} from '@/stores/exam.store';

interface DraftMarkRow {
  subject: string;
  date?: string;
  time?: string;
  maxMarks: number;
  marksObtained: string;
}

export default function TeacherEnterMarksPage() {
  const { user } = useAuthStore();
  const { schoolId, academicYear } = useActiveTenant();
  const { assignedClass, assignedClassWithYear, matchesClass } = useResolvedTeacherClass();
  const assignedClassLabel = assignedClassWithYear || assignedClass;
  const now = useLiveClock();
  const { students: allStudents } = useStudentStore();
  const { subjects: allSubjects, ensureDefaultsForTenant } = useSubjectStore();
  const {
    allExams,
    studentExamMarks,
    fetchExams,
    saveStudentExamMarks,
  } = useExamStore();

  useEffect(() => {
    fetchExams();
    if (schoolId) {
      ensureDefaultsForTenant(schoolId, academicYear);
    }
  }, [fetchExams, ensureDefaultsForTenant, schoolId, academicYear]);

  const teacherName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Teacher'
    : 'Teacher';

  const completedExams = useMemo(() => {
    if (!assignedClass) return [];
    return allExams.filter((exam) => {
      if (!matchesTenantAndYearScope(exam, schoolId, academicYear)) return false;
      const isForClass = exam.classes.some(
        (c) =>
          matchesClass(c, assignedClass) ||
          c.trim().toUpperCase() === 'ALL'
      );
      if (!isForClass) return false;
      return isExamCompleted(exam, now);
    });
  }, [allExams, schoolId, academicYear, assignedClass, matchesClass, now]);

  const classStudents = useMemo(() => {
    if (!assignedClass) return [];
    return allStudents
      .filter(
        (s) =>
          matchesTenantAndYearScope(s, schoolId, academicYear) &&
          matchesClass(s.class, assignedClass)
      )
      .sort((a, b) =>
        (a.rollNo || '').localeCompare(b.rollNo || '', undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );
  }, [allStudents, schoolId, academicYear, assignedClass, matchesClass]);

  const fallbackClassSubjects = useMemo(() => {
    const tenantSubs = allSubjects.filter((s) =>
      matchesTenantAndYearScope(s, schoolId, academicYear)
    );
    const matching = tenantSubs.filter((sub) => {
      if (!sub.classes || sub.classes.length === 0) return true;
      if (sub.classes.some((c) => c.toUpperCase() === 'ALL')) return true;
      return assignedClass
        ? sub.classes.some((c) => matchesClass(c, assignedClass))
        : true;
    });
    return (matching.length > 0 ? matching : tenantSubs).map((s) => s.name);
  }, [allSubjects, schoolId, assignedClass, matchesClass]);

  const [selectedExamType, setSelectedExamType] = useState<string>('');
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState('');
  const [draftMarks, setDraftMarks] = useState<DraftMarkRow[]>([]);

  const availableExamTypes = useMemo(
    () => Array.from(new Set(completedExams.map((e) => e.type))),
    [completedExams]
  );

  // Default / keep valid Exam Type
  useEffect(() => {
    if (availableExamTypes.length === 0) {
      setSelectedExamType('');
      return;
    }
    if (!availableExamTypes.includes(selectedExamType)) {
      setSelectedExamType(availableExamTypes[0]);
    }
  }, [availableExamTypes, selectedExamType]);

  const examsForSelectedType = useMemo(
    () =>
      selectedExamType
        ? completedExams.filter((e) => e.type === selectedExamType)
        : completedExams,
    [completedExams, selectedExamType]
  );

  // Default to first completed exam matching selected exam type
  useEffect(() => {
    if (examsForSelectedType.length === 0) {
      setSelectedExamId('');
      return;
    }
    if (!examsForSelectedType.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(examsForSelectedType[0].id);
    }
  }, [examsForSelectedType, selectedExamId]);

  const selectedExam = useMemo(
    () => examsForSelectedType.find((e) => e.id === selectedExamId) || null,
    [examsForSelectedType, selectedExamId]
  );

  // Default to first enrolled student
  useEffect(() => {
    if (classStudents.length === 0) {
      setSelectedStudentId('');
      return;
    }
    if (!classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0].id);
    }
  }, [classStudents, selectedStudentId]);

  const selectedStudent = useMemo(
    () => classStudents.find((s) => s.id === selectedStudentId) || null,
    [classStudents, selectedStudentId]
  );

  // Load saved or blank individual subject marks whenever exam or student changes
  useEffect(() => {
    if (!selectedExam || !selectedStudent) {
      setDraftMarks([]);
      return;
    }

    const existingRecord = studentExamMarks.find(
      (m) => m.examId === selectedExam.id && m.studentId === selectedStudent.id
    );

    const subjectDefs: {
      subject: string;
      date?: string;
      time?: string;
      maxMarks: number;
    }[] =
      selectedExam.schedule && selectedExam.schedule.length > 0
        ? selectedExam.schedule.map((item) => ({
            subject: item.subject,
            date: item.date,
            time: item.time,
            maxMarks: item.maxMarks || 100,
          }))
        : fallbackClassSubjects.slice(0, selectedExam.totalSubjects || 5).map((sub) => ({
            subject: sub,
            maxMarks: 100,
          }));

    setDraftMarks(
      subjectDefs.map((def) => {
        const savedSub = existingRecord?.subjectMarks.find(
          (sm) => sm.subject.trim().toLowerCase() === def.subject.trim().toLowerCase()
        );
        return {
          subject: def.subject,
          date: def.date,
          time: def.time,
          maxMarks: def.maxMarks,
          marksObtained: savedSub !== undefined ? String(savedSub.marksObtained) : '',
        };
      })
    );
  }, [selectedExam, selectedStudent, studentExamMarks, fallbackClassSubjects]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.admissionNo || '').toLowerCase().includes(q)
    );
  }, [classStudents, studentSearch]);

  const handleSubjectMarkChange = (subject: string, rawVal: string) => {
    setDraftMarks((prev) =>
      prev.map((row) => {
        if (row.subject !== subject) return row;
        if (rawVal === '') return { ...row, marksObtained: '' };
        const parsed = Number.parseFloat(rawVal);
        if (Number.isNaN(parsed) || parsed < 0 || parsed > row.maxMarks) {
          return row;
        }
        return { ...row, marksObtained: rawVal };
      })
    );
  };

  const liveSummary = useMemo(() => {
    const totalMax = draftMarks.reduce((sum, r) => sum + (r.maxMarks || 0), 0);
    const totalObtained = draftMarks.reduce(
      (sum, r) => sum + (Number.parseFloat(r.marksObtained) || 0),
      0
    );
    const percentage =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const allFilled =
      draftMarks.length > 0 && draftMarks.every((r) => r.marksObtained.trim() !== '');
    const allSubjectsPassed = draftMarks.every((r) => {
      const val = Number.parseFloat(r.marksObtained) || 0;
      return r.maxMarks > 0 ? (val / r.maxMarks) * 100 >= 35 : true;
    });
    return {
      totalMax,
      totalObtained,
      percentage,
      allFilled,
      passed: allSubjectsPassed && percentage >= 35,
    };
  }, [draftMarks]);

  const saveCurrentStudentMarks = (): boolean => {
    if (!selectedExam || !selectedStudent) {
      toast.error('Please select a completed exam and a student');
      return false;
    }

    for (const row of draftMarks) {
      if (row.marksObtained.trim() === '') {
        toast.error(`Please enter obtained marks for ${row.subject}`);
        return false;
      }
      const num = Number.parseFloat(row.marksObtained);
      if (Number.isNaN(num) || num < 0 || num > row.maxMarks) {
        toast.error(
          `Marks for ${row.subject} must be between 0 and ${row.maxMarks}`
        );
        return false;
      }
    }

    const saved = saveStudentExamMarks({
      tenantId: schoolId || undefined,
      examId: selectedExam.id,
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      rollNo: selectedStudent.rollNo || '-',
      className: selectedStudent.class || assignedClass,
      subjectMarks: draftMarks.map((r) => ({
        subject: r.subject,
        marksObtained: Number.parseFloat(r.marksObtained),
        maxMarks: r.maxMarks,
      })),
      enteredByName: teacherName,
    });

    toast.success(
      `Saved marks for ${selectedStudent.name} (${saved.totalObtained}/${saved.totalMaxMarks} • ${saved.percentage}%)`
    );
    return true;
  };

  const handleSaveMarks = (e: React.FormEvent) => {
    e.preventDefault();
    saveCurrentStudentMarks();
  };

  const currentStudentIndex = classStudents.findIndex(
    (s) => s.id === selectedStudentId
  );

  const handleSaveAndNextStudent = () => {
    if (!saveCurrentStudentMarks()) return;
    if (classStudents.length <= 1) return;
    const nextIndex = (currentStudentIndex + 1) % classStudents.length;
    setSelectedStudentId(classStudents[nextIndex].id);
  };

  const getStudentMarkRecord = (studentId: string) => {
    if (!selectedExam) return null;
    return (
      studentExamMarks.find(
        (m) => m.examId === selectedExam.id && m.studentId === studentId
      ) || null
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Award className="w-6 h-6 text-primary" />
            Enter Marks
          </h1>
          <p className="text-muted-foreground mt-1">
            {assignedClass
              ? `Select a completed examination and student in ${assignedClassLabel} to enter marks individually per subject`
              : 'Enter marks for completed examinations in your assigned class'}
          </p>
        </div>
        <Link href="/dashboard/teacher/examinations">
          <Button variant="outline" size="sm" className="gap-2">
            <ClipboardList className="w-4 h-4" />
            Schedule Examination
          </Button>
        </Link>
      </div>

      {!assignedClass && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4 text-sm text-amber-800 dark:text-amber-300">
          No class is assigned to your teacher profile. Ask School Admin to assign a class first.
        </div>
      )}

      {assignedClass && completedExams.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-3">
            <Calendar className="w-12 h-12 mx-auto text-muted-foreground opacity-30" />
            <h2 className="text-lg font-semibold">No Completed Examinations Yet</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Examinations automatically appear here once their scheduled final exam date and end
              time are reached.
            </p>
            <div className="pt-2">
              <Link href="/dashboard/teacher/examinations">
                <Button size="sm">Go to Schedule Examination</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        assignedClass && (
          <>
            {/* Step 1: Select Exam Type & Completed Examination */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  1. Select Exam Type &amp; Completed Examination ({assignedClassLabel})
                </CardTitle>
                <CardDescription>
                  Choose the exam type and completed examination to enter subject-wise marks.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="marks-exam-type">Select Exam Type *</Label>
                    <select
                      id="marks-exam-type"
                      value={selectedExamType}
                      onChange={(e) => setSelectedExamType(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-medium"
                    >
                      {availableExamTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="marks-completed-exam">Completed Examination *</Label>
                    <select
                      id="marks-completed-exam"
                      value={selectedExamId}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-medium"
                    >
                      {examsForSelectedType.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.name} ({exam.schedule?.length || exam.totalSubjects} subjects)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedExam && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground pt-1">
                    <Badge variant="secondary" className="bg-green-100 text-green-700">
                      Completed
                    </Badge>
                    <span>
                      Dates: {selectedExam.startDate}
                      {selectedExam.endDate !== selectedExam.startDate
                        ? ` to ${selectedExam.endDate}`
                        : ''}
                    </span>
                    <span>•</span>
                    <span>
                      Entered:{' '}
                      <strong className="text-foreground">
                        {
                          classStudents.filter((s) => Boolean(getStudentMarkRecord(s.id)))
                            .length
                        }
                        /{classStudents.length}
                      </strong>{' '}
                      students
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Step 2 & 3: Student Picker + Individual Subject Marks */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Student List */}
              <Card className="lg:col-span-4">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    2. Select Student ({classStudents.length})
                  </CardTitle>
                  <div className="relative mt-2">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      placeholder="Search name or roll no..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="pl-9 h-9 text-sm"
                    />
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {filteredStudents.length === 0 ? (
                    <p className="p-6 text-sm text-center text-muted-foreground">
                      No students found in {assignedClassLabel}.
                    </p>
                  ) : (
                    <div className="divide-y max-h-[460px] overflow-y-auto">
                      {filteredStudents.map((student) => {
                        const savedRecord = getStudentMarkRecord(student.id);
                        const isSelected = student.id === selectedStudentId;
                        return (
                          <button
                            key={student.id}
                            type="button"
                            onClick={() => setSelectedStudentId(student.id)}
                            className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'bg-primary/10 border-l-4 border-primary'
                                : 'hover:bg-muted/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-sm truncate">{student.name}</p>
                              <p className="text-xs text-muted-foreground font-mono">
                                Roll #{student.rollNo || '-'}
                                {student.admissionNo ? ` • Adm: ${student.admissionNo}` : ''}
                              </p>
                            </div>
                            {savedRecord ? (
                              <Badge
                                variant="outline"
                                className="bg-green-50 text-green-700 border-green-200 text-[10px] shrink-0 gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                {savedRecord.percentage}%
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="text-[10px] text-muted-foreground shrink-0"
                              >
                                Pending
                              </Badge>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Individual Subject Marks Entry */}
              <Card className="lg:col-span-8">
                <CardHeader className="border-b pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-primary" />
                        3. Enter Subject Marks
                        {selectedStudent ? ` — ${selectedStudent.name}` : ''}
                      </CardTitle>
                      <CardDescription>
                        {selectedStudent
                          ? `Roll #${selectedStudent.rollNo || '-'} • ${assignedClass} • ${selectedExam?.name}`
                          : 'Select a student from the left panel'}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedStudent && getStudentMarkRecord(selectedStudent.id) && (
                        <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                          Marks Saved
                        </Badge>
                      )}
                      {classStudents.length > 1 && currentStudentIndex >= 0 && (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            title="Previous Student"
                            disabled={currentStudentIndex <= 0}
                            onClick={() =>
                              setSelectedStudentId(classStudents[currentStudentIndex - 1].id)
                            }
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </Button>
                          <span className="text-xs font-mono text-muted-foreground px-1">
                            {currentStudentIndex + 1}/{classStudents.length}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            title="Next Student"
                            disabled={currentStudentIndex >= classStudents.length - 1}
                            onClick={() =>
                              setSelectedStudentId(classStudents[currentStudentIndex + 1].id)
                            }
                          >
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-6">
                  {!selectedStudent || !selectedExam ? (
                    <div className="py-12 text-center text-muted-foreground">
                      <User className="w-10 h-10 mx-auto mb-2 opacity-25" />
                      <p>Select a student to enter marks individually for each subject.</p>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveMarks} className="space-y-5">
                      <div className="rounded-xl border overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50 border-b">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Subject
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Exam Date
                              </th>
                              <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Total Marks
                              </th>
                              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground w-40">
                                Marks Obtained *
                              </th>
                              <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {draftMarks.map((row) => {
                              const obtained = Number.parseFloat(row.marksObtained);
                              const hasValue =
                                row.marksObtained.trim() !== '' && !Number.isNaN(obtained);
                              const pct =
                                hasValue && row.maxMarks > 0
                                  ? Math.round((obtained / row.maxMarks) * 1000) / 10
                                  : 0;
                              const isPass = pct >= 35;

                              return (
                                <tr key={row.subject} className="hover:bg-muted/20">
                                  <td className="px-4 py-3 font-medium">
                                    <p>{row.subject}</p>
                                    {row.time && (
                                      <p className="text-[11px] text-muted-foreground">
                                        {row.time}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                                    {row.date || '—'}
                                  </td>
                                  <td className="px-4 py-3 text-center font-mono font-semibold">
                                    {row.maxMarks}
                                  </td>
                                  <td className="px-4 py-3">
                                    <Input
                                      type="number"
                                      min={0}
                                      max={row.maxMarks}
                                      step="0.5"
                                      placeholder={`0 - ${row.maxMarks}`}
                                      value={row.marksObtained}
                                      onChange={(e) =>
                                        handleSubjectMarkChange(row.subject, e.target.value)
                                      }
                                      className="h-9 font-mono"
                                      required
                                    />
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    {hasValue ? (
                                      <span
                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                          isPass
                                            ? 'bg-green-100 text-green-700'
                                            : 'bg-red-100 text-red-700'
                                        }`}
                                      >
                                        {pct}% • {isPass ? 'Pass' : 'Fail'}
                                      </span>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">—</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Summary Bar */}
                      <div className="rounded-xl border bg-muted/30 p-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-6 text-sm">
                          <div>
                            <p className="text-xs text-muted-foreground">Total Obtained</p>
                            <p className="font-bold font-mono text-base">
                              {liveSummary.totalObtained} / {liveSummary.totalMax}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Overall Percentage</p>
                            <p className="font-bold font-mono text-base text-primary">
                              {liveSummary.percentage}%
                            </p>
                          </div>
                          {liveSummary.allFilled && (
                            <div>
                              <p className="text-xs text-muted-foreground">Overall Result</p>
                              <Badge
                                className={
                                  liveSummary.passed
                                    ? 'bg-green-100 text-green-700 hover:bg-green-100'
                                    : 'bg-red-100 text-red-700 hover:bg-red-100'
                                }
                              >
                                {liveSummary.passed ? 'PASSED' : 'FAILED'}
                              </Badge>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button type="submit" variant="outline" className="gap-2">
                            <Save className="w-4 h-4" />
                            Save Marks
                          </Button>
                          {classStudents.length > 1 && (
                            <Button
                              type="button"
                              className="gap-1.5"
                              onClick={handleSaveAndNextStudent}
                            >
                              Save &amp; Next Student
                              <ChevronRight className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}
