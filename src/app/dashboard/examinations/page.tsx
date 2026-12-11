'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  Edit2,
  FileText,
  GraduationCap,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useAuthStore, useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useLiveClock } from '@/hooks/useLiveClock';
import { formatClassWithYear, useSchoolClasses } from '@/hooks/useSchoolClasses';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import { useClassStore } from '@/stores/class.store';
import { useSubjectStore } from '@/stores/subject.store';
import { useStudentStore } from '@/stores/student.store';
import {
  getExamLiveStatus,
  isExamCompleted,
  useExamStore,
} from '@/stores/exam.store';
import { Exam } from '@/types/exam.types';

export default function ExaminationsPage() {
  const { user } = useAuthStore();
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const now = useLiveClock();
  const { classNames: classOptions } = useSchoolClasses();
  const { fetchClasses } = useClassStore();
  const { ensureDefaultsForTenant } = useSubjectStore();
  const { allExams, fetchExams, deleteExam } = useExamStore();

  useEffect(() => {
    fetchClasses();
    fetchExams();
    if (schoolId) {
      ensureDefaultsForTenant(schoolId, academicYear);
    }
  }, [fetchClasses, fetchExams, ensureDefaultsForTenant, schoolId, academicYear]);

  const examinations = useMemo(
    () =>
      allExams.filter((e) =>
        matchesTenantAndYearScope(e, schoolId, academicYear)
      ),
    [allExams, schoolId, academicYear]
  );

  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);

  // Add / Edit Exam Modal State
  const [showExamDialog, setShowExamDialog] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);

  // Delete Confirmation State
  const [selectedExamForDelete, setSelectedExamForDelete] = useState<Exam | null>(null);
  const [showDeleteExamDialog, setShowDeleteExamDialog] = useState(false);

  const adminName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'School Admin'
    : 'School Admin';

  const openCreateExamDialog = () => {
    setEditingExam(null);
    setShowExamDialog(true);
  };

  const openEditExamDialog = (exam: Exam) => {
    setEditingExam(exam);
    setShowExamDialog(true);
  };

  const handleDeleteExam = () => {
    if (!selectedExamForDelete) return;
    deleteExam(selectedExamForDelete.id);
    if (expandedExamId === selectedExamForDelete.id) {
      setExpandedExamId(null);
    }
    setShowDeleteExamDialog(false);
    setSelectedExamForDelete(null);
    toast.success('Exam deleted successfully!');
  };

  const handleExport = () => {
    if (examinations.length === 0) {
      toast.error('No examinations to export');
      return;
    }
    const headers = [
      'Exam Name',
      'Type',
      'Class',
      'Subject',
      'Date',
      'Day',
      'Time',
      'Total Marks',
      'Status',
    ];
    const rows = examinations.flatMap((exam) => {
      const schedule = exam.schedule || [];
      if (schedule.length === 0) {
        return [
          [
            `"${exam.name.replace(/"/g, '""')}"`,
            `"${exam.type}"`,
            `"${exam.classes.join(', ')}"`,
            '-',
            `"${exam.startDate} to ${exam.endDate}"`,
            '-',
            '-',
            '-',
            `"${exam.status}"`,
          ].join(','),
        ];
      }
      return schedule.map((item) =>
        [
          `"${exam.name.replace(/"/g, '""')}"`,
          `"${exam.type}"`,
          `"${item.class}"`,
          `"${item.subject.replace(/"/g, '""')}"`,
          `"${item.date}"`,
          `"${item.day}"`,
          `"${item.time}"`,
          item.maxMarks,
          `"${exam.status}"`,
        ].join(',')
      );
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'examinations_schedule.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported!');
  };

  const completedExams = examinations.filter((e) => isExamCompleted(e, now)).length;
  const upcomingExams = examinations.filter((e) => !isExamCompleted(e, now)).length;

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-700';
      case 'Upcoming':
        return 'bg-blue-100 text-blue-700';
      case 'Scheduled':
        return 'bg-orange-100 text-orange-700';
      case 'Grading':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Examinations</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Schedule class-wise examinations with individual subject dates and timings
            {schoolName ? ` at ${schoolName}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          {!isSuperAdmin && (
            <Button size="sm" onClick={openCreateExamDialog}>
              <Plus className="w-4 h-4 mr-2" />
              Add Exam
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Exams</p>
                <p className="text-2xl font-bold">{examinations.length}</p>
              </div>
              <FileText className="w-8 h-8 text-muted-foreground opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold text-green-600">{completedExams}</p>
              </div>
              <Award className="w-8 h-8 text-green-600 opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Upcoming</p>
                <p className="text-2xl font-bold text-blue-600">{upcomingExams}</p>
              </div>
              <Calendar className="w-8 h-8 text-blue-600 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Exam Schedule Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Exam Schedule</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground w-10" />
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground">
                    Exam Name
                  </th>
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground">
                    Type
                  </th>
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground">
                    Class
                  </th>
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground">
                    Subjects
                  </th>
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground">
                    Date Range
                  </th>
                  <th className="h-12 px-4 text-left text-sm font-medium text-muted-foreground">
                    Status
                  </th>
                  {!isSuperAdmin && (
                    <th className="h-12 px-4 text-right text-sm font-medium text-muted-foreground">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {examinations.length === 0 && (
                  <tr>
                    <td
                      colSpan={isSuperAdmin ? 7 : 8}
                      className="px-6 py-12 text-center text-muted-foreground"
                    >
                      <GraduationCap className="w-10 h-10 mx-auto mb-3 opacity-20" />
                      <p className="font-semibold text-foreground">
                        No examinations scheduled yet
                      </p>
                      <p className="text-sm mt-1">
                        Click &quot;+ Add Exam&quot; to select a class, exam type, number of
                        subjects, and date/time for each subject.
                      </p>
                    </td>
                  </tr>
                )}
                {examinations.map((exam) => {
                  const displayStatus = getExamLiveStatus(exam, now);
                  return (
                    <Fragment key={exam.id}>
                      <tr
                        className="border-b hover:bg-muted/20 cursor-pointer"
                        onClick={() =>
                          setExpandedExamId(expandedExamId === exam.id ? null : exam.id)
                        }
                      >
                        <td className="h-14 px-4">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedExamId(
                                expandedExamId === exam.id ? null : exam.id
                              );
                            }}
                          >
                            {expandedExamId === exam.id ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </Button>
                        </td>
                        <td className="h-14 px-4 font-medium">
                          <span>{exam.name}</span>
                          {exam.createdByRole === 'TEACHER' && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-muted text-[10px] font-semibold text-muted-foreground">
                              Teacher{exam.createdByName ? `: ${exam.createdByName}` : ''}
                            </span>
                          )}
                        </td>
                        <td className="h-14 px-4 text-sm">{exam.type}</td>
                        <td className="h-14 px-4 text-sm font-medium">
                          {exam.classes
                            .map((c) => formatClassWithYear(c, exam.academicYear || academicYear))
                            .join(', ')}
                        </td>
                        <td className="h-14 px-4 text-sm">
                          {exam.schedule?.length || exam.totalSubjects} subject(s)
                        </td>
                        <td className="h-14 px-4 text-sm">
                          {exam.startDate === exam.endDate
                            ? exam.startDate
                            : `${exam.startDate} to ${exam.endDate}`}
                        </td>
                        <td className="h-14 px-4">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${getStatusStyle(displayStatus)}`}
                          >
                            {displayStatus}
                          </span>
                        </td>
                        {!isSuperAdmin && (
                          <td
                            className="h-14 px-4 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                title="Edit Exam & Subject Schedule"
                                onClick={() => openEditExamDialog(exam)}
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                title="Delete Exam"
                                onClick={() => {
                                  setSelectedExamForDelete(exam);
                                  setShowDeleteExamDialog(true);
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                      {expandedExamId === exam.id && (
                        <tr>
                          <td
                            colSpan={isSuperAdmin ? 7 : 8}
                            className="bg-muted/20 p-4 border-b"
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <h4 className="font-semibold text-sm flex items-center gap-2">
                                  <BookOpen className="w-4 h-4 text-primary" />
                                  Subject-wise Exam Timetable —{' '}
                                  {exam.classes
                                    .map((c) => formatClassWithYear(c, exam.academicYear || academicYear))
                                    .join(', ')}
                                </h4>
                                {!isSuperAdmin && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() => openEditExamDialog(exam)}
                                  >
                                    <Edit2 className="w-3 h-3 mr-1.5" />
                                    Edit Schedule
                                  </Button>
                                )}
                              </div>
                              {!exam.schedule || exam.schedule.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                  No subject timetable defined yet. Click &quot;Edit Schedule&quot;
                                  to set dates and timings.
                                </p>
                              ) : (
                                <div className="rounded-lg border bg-background overflow-x-auto">
                                  <table className="w-full">
                                    <thead>
                                      <tr className="bg-muted/50 border-b">
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Subject
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Date
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Day
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Time
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Duration
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Total Marks
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold">
                                          Class
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                      {exam.schedule.map((item) => (
                                        <tr key={item.id}>
                                          <td className="px-3 py-2.5 text-sm font-medium">
                                            {item.subject}
                                          </td>
                                          <td className="px-3 py-2.5 text-sm font-mono">
                                            {item.date}
                                          </td>
                                          <td className="px-3 py-2.5 text-sm text-muted-foreground">
                                            {item.day}
                                          </td>
                                          <td className="px-3 py-2.5 text-sm">{item.time}</td>
                                          <td className="px-3 py-2.5 text-sm text-muted-foreground">
                                            {item.duration}
                                          </td>
                                          <td className="px-3 py-2.5 text-sm font-mono">
                                            {item.maxMarks}
                                          </td>
                                          <td className="px-3 py-2.5 text-sm">
                                            {formatClassWithYear(item.class, exam.academicYear || academicYear)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Shared Create / Edit Exam Modal */}
      <ExamScheduleDialog
        open={showExamDialog}
        onOpenChange={setShowExamDialog}
        editingExam={editingExam}
        classOptions={classOptions}
        schoolId={schoolId}
        creator={{ id: user?.id, role: 'SCHOOL_ADMIN', name: adminName }}
        onSaved={(examId) => setExpandedExamId(examId)}
      />

      {/* Delete Exam Confirmation Dialog */}
      <Dialog open={showDeleteExamDialog} onOpenChange={setShowDeleteExamDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Exam</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{selectedExamForDelete?.name}&quot;? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowDeleteExamDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteExam}>
              Delete Exam
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
