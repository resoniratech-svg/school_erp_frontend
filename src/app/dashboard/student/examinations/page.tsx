'use client';

import { useMemo, useState } from 'react';
import { Award, Calendar, Clock, Eye, FileText, X } from 'lucide-react';
import { toast } from 'sonner';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useLiveClock } from '@/hooks/useLiveClock';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { formatClassWithYear, useSchoolClasses } from '@/hooks/useSchoolClasses';
import { matchesTenantAndYearScope } from '@/stores/school.store';
import {
  getExamLiveStatus,
  useExamStore,
} from '@/stores/exam.store';
import { Exam } from '@/types/exam.types';

interface PortalExamView {
  id: string;
  name: string;
  type: string;
  subjectSummary: string;
  startDate: string;
  endDate: string;
  status: string;
  classes: string[];
  schedule: {
    date: string;
    day: string;
    subject: string;
    time: string;
    duration?: string;
    maxMarks?: number;
    syllabus?: string;
  }[];
}

export default function StudentExaminationsPage() {
  const { schoolId } = useActiveTenant();
  const now = useLiveClock();
  const { studentName, studentClass, studentClassWithYear, studentAcademicYear } =
    useParentStudentData();
  const { matchesClass } = useSchoolClasses(studentAcademicYear);
  const { allExams, allWeeklyTests } = useExamStore();

  const [activeTab, setActiveTab] = useState<'exams' | 'weekly'>('exams');
  const [selectedExam, setSelectedExam] = useState<PortalExamView | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const studentExams = useMemo<PortalExamView[]>(() => {
    return allExams
      .filter((exam) => {
        if (!matchesTenantAndYearScope(exam, schoolId, studentAcademicYear)) return false;
        if (!studentClass) return true;
        return exam.classes.some(
          (c) =>
            matchesClass(c, studentClass) ||
            c.trim().toUpperCase() === 'ALL'
        );
      })
      .map((exam: Exam) => {
        const schedule = (exam.schedule || []).map((item) => ({
          date: item.date,
          day: item.day,
          subject: item.subject,
          time: item.time,
          duration: item.duration,
          maxMarks: item.maxMarks,
        }));
        const subjectSummary =
          schedule.length > 0
            ? schedule.map((s) => s.subject).join(', ')
            : `${exam.totalSubjects} Subject(s)`;
        return {
          id: exam.id,
          name: exam.name,
          type: exam.type,
          subjectSummary,
          startDate: exam.startDate,
          endDate: exam.endDate,
          status: getExamLiveStatus(exam, now),
          classes: exam.classes,
          schedule,
        };
      });
  }, [allExams, schoolId, studentAcademicYear, studentClass, matchesClass, now]);

  const weeklyTests = useMemo<PortalExamView[]>(() => {
    return allWeeklyTests
      .filter((test) => {
        if (!matchesTenantAndYearScope(test, schoolId, studentAcademicYear)) return false;
        if (!studentClass) return true;
        return matchesClass(test.class, studentClass);
      })
      .map((test) => ({
        id: test.id,
        name: `${test.week} — ${test.subject}`,
        type: 'Weekly Test',
        subjectSummary: test.subject,
        startDate: test.date,
        endDate: test.date,
        status: test.status,
        classes: [test.class],
        schedule: (test.schedule || []).map((s) => ({
          date: s.date,
          day: s.date
            ? new Date(`${s.date}T00:00:00`).toLocaleDateString('en-US', {
                weekday: 'long',
              })
            : '',
          subject: s.subject,
          time: s.time,
          duration: s.duration,
          maxMarks: s.maxMarks,
          syllabus: s.syllabus,
        })),
      }));
  }, [allWeeklyTests, schoolId, studentAcademicYear, studentClass, matchesClass]);

  const completedExams = studentExams.filter((e) => e.status === 'Completed').length;
  const upcomingExams = studentExams.filter(
    (e) => e.status === 'Upcoming' || e.status === 'Scheduled'
  ).length;

  const handleViewDetails = (exam: PortalExamView) => {
    setSelectedExam(exam);
    setShowDetailsModal(true);
  };

  const handleExport = () => {
    const list = activeTab === 'exams' ? studentExams : weeklyTests;
    if (list.length === 0) {
      toast.error('No examination schedules to export.');
      return;
    }
    const headers = ['Exam Name', 'Type', 'Class', 'Subject', 'Date', 'Day', 'Time', 'Status'];
    const rows = list.flatMap((exam) => {
      if (exam.schedule.length === 0) {
        return [
          [
            `"${exam.name.replace(/"/g, '""')}"`,
            `"${exam.type}"`,
            `"${exam.classes.join(', ')}"`,
            `"${exam.subjectSummary.replace(/"/g, '""')}"`,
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
          `"${exam.classes.join(', ')}"`,
          `"${item.subject.replace(/"/g, '""')}"`,
          `"${item.date}"`,
          `"${item.day}"`,
          `"${item.time}"`,
          `"${exam.status}"`,
        ].join(',')
      );
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exam-schedule-${studentName.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exam schedule exported!');
  };

  const getStatusBadgeColor = (status: string) => {
    if (status === 'Completed') {
      return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
    }
    if (status === 'Upcoming') {
      return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
    }
    if (status === 'Scheduled') {
      return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
    }
    return 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400';
  };

  const getTypeBadgeColor = (type: string) => {
    if (type.startsWith('FA')) {
      return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
    }
    if (type.startsWith('SA')) {
      return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
    }
    return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Examinations</h1>
          <p className="text-muted-foreground mt-1">
            Exam schedules and subject timings for {studentName}
            {studentClass ? ` (${studentClassWithYear})` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-800 rounded-lg hover:bg-muted transition-colors"
        >
          <FileText className="w-5 h-5" />
          Export
        </button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Completed Exams</p>
              <p className="text-4xl font-bold text-green-600 mt-2">{completedExams}</p>
            </div>
            <div className="w-14 h-14 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
              <Award className="w-7 h-7 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Scheduled / Upcoming Exams
              </p>
              <p className="text-4xl font-bold text-blue-600 mt-2">{upcomingExams}</p>
            </div>
            <div className="w-14 h-14 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
              <Calendar className="w-7 h-7 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800">
        <button
          type="button"
          onClick={() => setActiveTab('exams')}
          className={`px-6 py-3 font-semibold transition-colors border-b-2 ${
            activeTab === 'exams'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
          }`}
        >
          Exams
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('weekly')}
          className={`px-6 py-3 font-semibold transition-colors border-b-2 ${
            activeTab === 'weekly'
              ? 'border-primary text-primary'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
          }`}
        >
          Weekly Tests
        </button>
      </div>

      {/* Exams List */}
      {activeTab === 'exams' && (
        <div className="space-y-4">
          {studentExams.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 p-10 text-center text-muted-foreground">
              <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold text-foreground">No examinations scheduled yet</p>
              <p className="text-sm mt-1">
                Examinations scheduled by School Admin for {studentClassWithYear || 'your class'} will
                appear here.
              </p>
            </div>
          ) : (
            studentExams.map((exam) => (
              <div
                key={exam.id}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-xl font-bold">{exam.name}</h3>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(exam.status)}`}
                      >
                        {exam.status}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(exam.type)}`}
                      >
                        {exam.type}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 shrink-0" />
                        <span>
                          <strong>Subjects ({exam.schedule.length}):</strong>{' '}
                          {exam.subjectSummary}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 shrink-0" />
                        <span>
                          {exam.startDate}
                          {exam.endDate && exam.endDate !== exam.startDate
                            ? ` to ${exam.endDate}`
                            : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {exam.classes.map((cls, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded text-xs font-medium"
                        >
                          {formatClassWithYear(cls, studentAcademicYear)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleViewDetails(exam)}
                      className="px-4 py-2.5 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors flex items-center gap-2 text-blue-600 font-medium text-sm"
                      title="View Schedule"
                    >
                      <Eye className="w-4 h-4" />
                      View Schedule
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Weekly Tests Tab */}
      {activeTab === 'weekly' && (
        <div className="space-y-4">
          {weeklyTests.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 p-10 text-center text-muted-foreground">
              <Clock className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold text-foreground">No weekly tests scheduled yet</p>
              <p className="text-sm mt-1">
                Weekly tests scheduled for {studentClassWithYear || 'your class'} will appear here.
              </p>
            </div>
          ) : (
            weeklyTests.map((test) => (
              <div
                key={test.id}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-xl font-bold">{test.name}</h3>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(test.status)}`}
                      >
                        {test.status}
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400">
                        {test.type}
                      </span>
                    </div>

                    <div className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <span>
                          <strong>Subject:</strong> {test.subjectSummary}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>{test.startDate}</span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {test.classes.map((cls, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded text-xs font-medium"
                        >
                          {cls}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleViewDetails(test)}
                      className="px-4 py-2.5 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors flex items-center gap-2 text-blue-600 font-medium text-sm"
                    >
                      <Eye className="w-4 h-4" />
                      View Details
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Exam Details Modal */}
      {showDetailsModal && selectedExam && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden border border-gray-200 dark:border-gray-800">
            <div className="p-6 border-b border-gray-200 dark:border-gray-800 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    {selectedExam.name}
                  </h2>
                  <div className="flex items-center gap-3 mt-2">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeColor(selectedExam.status)}`}
                    >
                      {selectedExam.status}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${getTypeBadgeColor(selectedExam.type)}`}
                    >
                      {selectedExam.type}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  className="p-2 hover:bg-white/50 dark:hover:bg-gray-800/50 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Class</p>
                  <p className="font-bold text-lg">{selectedExam.classes.join(', ')}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Exam Dates</p>
                  <p className="font-bold text-lg">
                    {selectedExam.startDate}
                    {selectedExam.endDate && selectedExam.endDate !== selectedExam.startDate
                      ? ` to ${selectedExam.endDate}`
                      : ''}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-600" />
                  Subject-wise Exam Schedule
                </h3>
                {selectedExam.schedule.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No individual subject schedule available.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedExam.schedule.map((item, index) => (
                      <div
                        key={index}
                        className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center justify-between gap-4 flex-wrap">
                          <div className="flex items-center gap-4">
                            <div className="bg-blue-100 dark:bg-blue-900/30 rounded-lg p-3 text-center min-w-[74px]">
                              <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                {new Date(`${item.date}T00:00:00`).toLocaleDateString('en-IN', {
                                  month: 'short',
                                })}
                              </p>
                              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                {new Date(`${item.date}T00:00:00`).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                })}
                              </p>
                              <p className="text-xs text-gray-600 dark:text-gray-400">
                                {item.day}
                              </p>
                            </div>
                            <div>
                              <p className="font-bold text-lg">{item.subject}</p>
                              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mt-1">
                                <Clock className="w-4 h-4" />
                                <span>{item.time}</span>
                                {item.duration && item.duration !== '-' && (
                                  <span className="text-xs">({item.duration})</span>
                                )}
                              </div>
                              {item.syllabus && (
                                <p className="text-xs text-muted-foreground mt-1">
                                  Syllabus: {item.syllabus}
                                </p>
                              )}
                            </div>
                          </div>
                          {item.maxMarks !== undefined && (
                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-muted">
                              Total Marks: {item.maxMarks}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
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
