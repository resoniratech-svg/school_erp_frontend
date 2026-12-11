'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Download,
  Edit2,
  Eye,
  FileText,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ExamScheduleDialog } from '@/components/examinations/ExamScheduleDialog';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { formatClassWithYear, useResolvedTeacherClass } from '@/hooks/useSchoolClasses';
import { useLiveClock } from '@/hooks/useLiveClock';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import { useStudentStore } from '@/stores/student.store';
import {
  getExamLiveStatus,
  useExamStore,
} from '@/stores/exam.store';
import { Exam, ExamScheduleItem } from '@/types/exam.types';

interface TeacherExamCard {
  rawExam: Exam;
  id: string;
  name: string;
  type: string;
  classes: string[];
  subjectSummary: string;
  startDate: string;
  endDate: string;
  status: Exam['status'];
  totalStudents: number;
  schedule: ExamScheduleItem[];
  createdByRole?: string;
}

export default function TeacherScheduleExaminationPage() {
  const { user } = useAuthStore();
  const { schoolId, academicYear } = useActiveTenant();
  const { assignedClass, assignedClassWithYear, matchesClass } = useResolvedTeacherClass();
  const assignedClassLabel = assignedClassWithYear || assignedClass;
  const now = useLiveClock();
  const { students: allStudents } = useStudentStore();
  const { allExams, fetchExams, deleteExam } = useExamStore();

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  const teacherName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Teacher'
    : 'Teacher';

  // Modals State
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examToDelete, setExamToDelete] = useState<Exam | null>(null);

  const [showExamDetailsModal, setShowExamDetailsModal] = useState(false);
  const [selectedExamData, setSelectedExamData] = useState<TeacherExamCard | null>(
    null
  );

  const tenantClassStudents = useMemo(() => {
    return allStudents.filter((s) => {
      if (!matchesTenantAndYearScope(s, schoolId, academicYear)) return false;
      if (!assignedClass) return false;
      return matchesClass(s.class, assignedClass);
    });
  }, [allStudents, schoolId, academicYear, assignedClass, matchesClass]);

  const teacherExams = useMemo<TeacherExamCard[]>(() => {
    if (!assignedClass) return [];
    return allExams
      .filter((exam) => {
        if (!matchesTenantAndYearScope(exam, schoolId, academicYear)) return false;
        return exam.classes.some(
          (c) =>
            matchesClass(c, assignedClass) ||
            c.trim().toUpperCase() === 'ALL'
        );
      })
      .map((exam) => {
        const schedule = exam.schedule || [];
        const derivedStatus = getExamLiveStatus(exam, now);
        return {
          rawExam: exam,
          id: exam.id,
          name: exam.name,
          type: exam.type,
          classes: exam.classes,
          subjectSummary:
            schedule.length > 0
              ? schedule.map((s) => s.subject).join(', ')
              : `${exam.totalSubjects} Subject(s)`,
          startDate: exam.startDate,
          endDate: exam.endDate,
          status: derivedStatus,
          totalStudents: tenantClassStudents.length,
          schedule,
          createdByRole: exam.createdByRole,
        };
      });
  }, [allExams, schoolId, academicYear, assignedClass, matchesClass, tenantClassStudents.length, now]);

  const openCreateExamModal = () => {
    if (!assignedClass) {
      toast.error('No class is assigned to your teacher account.');
      return;
    }
    setEditingExam(null);
    setShowScheduleDialog(true);
  };

  const openEditExamModal = (exam: Exam) => {
    if (!assignedClass) return;
    setEditingExam(exam);
    setShowScheduleDialog(true);
  };

  const handleConfirmDeleteExam = () => {
    if (!examToDelete) return;
    deleteExam(examToDelete.id);
    setExamToDelete(null);
    toast.success('Examination deleted successfully!');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      case 'Upcoming':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'Scheduled':
        return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
    }
  };

  const getTypeColor = (type: string) => {
    if (type.startsWith('FA')) {
      return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
    }
    if (type.startsWith('SA')) {
      return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
    }
    return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
  };

  const handleViewDetails = (exam: TeacherExamCard) => {
    setSelectedExamData(exam);
    setShowExamDetailsModal(true);
  };

  const handleExport = () => {
    if (teacherExams.length === 0) {
      toast.error('No examination schedules to export');
      return;
    }
    const headers = ['Exam Name', 'Type', 'Classes', 'Subject', 'Date', 'Day', 'Time', 'Status'];
    const rows = teacherExams.flatMap((exam) => {
      if (exam.schedule.length === 0) {
        return [
          [
            `"${exam.name.replace(/"/g, '""')}"`,
            `"${exam.type}"`,
            `"${exam.classes.join(', ')}"`,
            `"${exam.subjectSummary}"`,
            `"${exam.startDate}"`,
            '-',
            '-',
            `"${exam.status}"`,
          ].join(','),
        ];
      }
      return exam.schedule.map((item) =>
        [
          `"${exam.name.replace(/"/g, '""')}"`,
          `"${exam.type}"`,
          `"${item.class}"`,
          `"${item.subject.replace(/"/g, '""')}"`,
          `"${item.date}"`,
          `"${item.day}"`,
          `"${item.time}"`,
          `"${exam.status}"`,
        ].join(',')
      );
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'schedule_examination_report.csv');
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Examination schedule exported successfully!');
  };

  const completedExams = teacherExams.filter((e) => e.status === 'Completed').length;
  const scheduledExams = teacherExams.filter(
    (e) => e.status === 'Scheduled' || e.status === 'Upcoming'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Schedule Examination</h1>
          <p className="text-muted-foreground mt-1">
            {assignedClass
              ? `Schedule examinations and view School Admin exam timetables for ${assignedClassLabel}`
              : 'Schedule examinations and view timetables for your assigned class'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={openCreateExamModal}
            disabled={!assignedClass}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Exam
          </Button>
        </div>
      </div>

      {!assignedClass && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4 text-sm text-amber-800 dark:text-amber-300">
          No class is currently assigned to your teacher profile. Ask School Admin to assign a
          class so you can schedule examinations and view class timetables.
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Completed Exams</p>
              <p className="text-2xl font-bold mt-1 text-green-600">{completedExams}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Award className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Upcoming / Scheduled</p>
              <p className="text-2xl font-bold mt-1 text-orange-600">{scheduledExams}</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Calendar className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                {assignedClass ? `Students in ${assignedClassLabel}` : 'Enrolled Students'}
              </p>
              <p className="text-2xl font-bold mt-1 text-blue-600">
                {tenantClassStudents.length}
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Exam Schedule List */}
      {teacherExams.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-foreground">No examinations scheduled yet</p>
          <p className="text-sm mt-1">
            {assignedClass
              ? `Click "+ Add Exam" to schedule an examination for ${assignedClassLabel}, or wait for School Admin to publish a schedule.`
              : 'Examinations for your assigned class will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {teacherExams.map((exam) => (
            <div
              key={exam.id}
              className="bg-card rounded-xl border p-6 hover:shadow-md transition-all cursor-pointer"
              onClick={() => handleViewDetails(exam)}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="text-lg font-bold">{exam.name}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getStatusColor(exam.status)}`}
                    >
                      {exam.status}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getTypeColor(exam.type)}`}
                    >
                      {exam.type}
                    </span>
                    {exam.createdByRole !== 'TEACHER' && (
                      <span className="px-2 py-0.5 rounded bg-muted text-[11px] font-medium text-muted-foreground">
                        By School Admin
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <FileText className="w-4 h-4" />
                      Subjects ({exam.schedule.length}):{' '}
                      <span className="font-semibold text-foreground">
                        {exam.subjectSummary}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {exam.startDate}
                      {exam.endDate && exam.endDate !== exam.startDate
                        ? ` to ${exam.endDate}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex gap-2 mt-2">
                    {exam.classes.map((cls) => (
                      <span
                        key={cls}
                        className="px-2 py-1 bg-secondary rounded text-xs font-medium"
                      >
                        {formatClassWithYear(cls, exam.rawExam.academicYear || academicYear)}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1.5 text-xs"
                    onClick={() => handleViewDetails(exam)}
                  >
                    <Eye className="w-3.5 h-3.5 text-primary" />
                    View Schedule
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    title="Edit Exam & Subject Schedule"
                    onClick={() => openEditExamModal(exam.rawExam)}
                  >
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    title="Delete Exam"
                    onClick={() => setExamToDelete(exam.rawExam)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Class-Locked Create / Edit Exam Modal */}
      <ExamScheduleDialog
        open={showScheduleDialog}
        onOpenChange={setShowScheduleDialog}
        editingExam={editingExam}
        lockedClass={assignedClass}
        schoolId={schoolId}
        creator={{ id: user?.id, role: 'TEACHER', name: teacherName }}
      />

      {/* Delete Exam Confirmation Modal */}
      <Dialog
        open={Boolean(examToDelete)}
        onOpenChange={(open) => !open && setExamToDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Examination</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{examToDelete?.name}&quot;? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setExamToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDeleteExam}>
              Delete Exam
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Exam Details Modal */}
      {showExamDetailsModal && selectedExamData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div
              className={`p-6 border-b flex items-center justify-between ${
                selectedExamData.type.startsWith('SA')
                  ? 'bg-indigo-50 dark:bg-indigo-900/20'
                  : 'bg-purple-50 dark:bg-purple-900/20'
              }`}
            >
              <div className="flex items-center gap-3">
                <BookOpen
                  className={`w-6 h-6 ${
                    selectedExamData.type.startsWith('SA')
                      ? 'text-indigo-600'
                      : 'text-purple-600'
                  }`}
                />
                <div>
                  <h2 className="text-xl font-bold">{selectedExamData.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {selectedExamData.classes
                      .map((c) => formatClassWithYear(c, selectedExamData.rawExam.academicYear || academicYear))
                      .join(', ')}{' '}
                    • {selectedExamData.type}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExamDetailsModal(false)}
                className="p-2 hover:bg-muted rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="font-bold mt-1">{selectedExamData.status}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">Students</p>
                  <p className="font-bold mt-1">{selectedExamData.totalStudents}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground">Exam Period</p>
                  <p className="font-bold mt-1 text-sm">
                    {selectedExamData.startDate}
                    {selectedExamData.endDate &&
                    selectedExamData.endDate !== selectedExamData.startDate
                      ? ` - ${selectedExamData.endDate}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">
                  Subject-wise Schedule
                </h3>
                {selectedExamData.schedule.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No subject timetable defined.</p>
                ) : (
                  <div className="rounded-lg border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 border-b">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Subject</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Date</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Day</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Time</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold">Total Marks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {selectedExamData.schedule.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2.5 font-medium">{item.subject}</td>
                            <td className="px-3 py-2.5 font-mono">{item.date}</td>
                            <td className="px-3 py-2.5 text-muted-foreground">{item.day}</td>
                            <td className="px-3 py-2.5">{item.time}</td>
                            <td className="px-3 py-2.5 font-mono">{item.maxMarks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t flex justify-end gap-3 bg-muted/30">
              <button
                type="button"
                onClick={() => setShowExamDetailsModal(false)}
                className="px-4 py-2 border rounded-lg hover:bg-muted transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
