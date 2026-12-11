'use client';

import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Lock, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { formatClassWithYear } from '@/hooks/useSchoolClasses';
import { matchesTenantScope } from '@/stores/school.store';
import { useSubjectStore } from '@/stores/subject.store';
import { useStudentStore } from '@/stores/student.store';
import {
  computeDurationLabel,
  formatTimeSlot,
  getDayNameFromDate,
  getExamLiveStatus,
  normalizeExamClassKey,
  useExamStore,
} from '@/stores/exam.store';
import { Exam, ExamScheduleItem } from '@/types/exam.types';

export const EXAM_TYPE_OPTIONS = [
  'FA1',
  'FA2',
  'FA3',
  'FA4',
  'SA1',
  'SA2',
  'Unit Test',
  'Mid-Term',
  'Final Exam',
  'Custom',
] as const;

interface DraftSubjectSchedule {
  id: string;
  subjectMode: 'SELECT' | 'CUSTOM';
  subject: string;
  date: string;
  startTime: string;
  endTime: string;
  maxMarks: number;
}

function makeEmptySubjectRow(
  index: number,
  defaultSubject: string,
  hasConfiguredSubjects: boolean
): DraftSubjectSchedule {
  return {
    id: `sub-row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    subjectMode: hasConfiguredSubjects && defaultSubject ? 'SELECT' : 'CUSTOM',
    subject: defaultSubject,
    date: '',
    startTime: '09:00',
    endTime: '12:00',
    maxMarks: 100,
  };
}

function resizeSubjectRows(
  targetCount: number,
  currentRows: DraftSubjectSchedule[],
  availableSubjects: string[]
): DraftSubjectSchedule[] {
  const safeCount = Math.max(1, Math.min(20, targetCount));
  if (currentRows.length === safeCount) return currentRows;
  if (currentRows.length > safeCount) {
    return currentRows.slice(0, safeCount);
  }
  const next = [...currentRows];
  const hasConfigured = availableSubjects.length > 0;
  for (let i = currentRows.length; i < safeCount; i++) {
    const used = new Set(next.map((r) => r.subject.trim().toLowerCase()));
    const unusedSubject =
      availableSubjects.find((s) => !used.has(s.trim().toLowerCase())) ||
      availableSubjects[i % Math.max(1, availableSubjects.length)] ||
      '';
    next.push(makeEmptySubjectRow(i, unusedSubject, hasConfigured));
  }
  return next;
}

export interface ExamScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingExam: Exam | null;
  lockedClass?: string;
  classOptions?: string[];
  schoolId: string | null;
  creator?: {
    id?: string;
    role?: string;
    name?: string;
  };
  onSaved?: (examId: string) => void;
}

/**
 * Shared Create/Edit Examination modal supporting both School Admin (all classes)
 * and Teacher Portal (locked to the teacher's assigned class).
 */
export function ExamScheduleDialog({
  open,
  onOpenChange,
  editingExam,
  lockedClass,
  classOptions = [],
  schoolId,
  creator,
  onSaved,
}: ExamScheduleDialogProps) {
  const { academicYear } = useActiveTenant();
  const lockedClassLabel = lockedClass ? formatClassWithYear(lockedClass, academicYear) : '';
  const { subjects: allSubjects, ensureDefaultsForTenant } = useSubjectStore();
  const { students: allStudents } = useStudentStore();
  const { addExam, updateExam } = useExamStore();

  useEffect(() => {
    if (schoolId) {
      ensureDefaultsForTenant(schoolId);
    }
  }, [schoolId, ensureDefaultsForTenant]);

  const tenantSubjects = useMemo(
    () => allSubjects.filter((s) => matchesTenantScope(s, schoolId)),
    [allSubjects, schoolId]
  );

  const getSubjectsForClass = (cls: string) => {
    const classKey = normalizeExamClassKey(cls);
    const matching = tenantSubjects.filter((sub) => {
      if (!sub.classes || sub.classes.length === 0) return true;
      if (sub.classes.some((c) => c.toUpperCase() === 'ALL')) return true;
      return sub.classes.some((c) => normalizeExamClassKey(c) === classKey);
    });
    return Array.from(
      new Set((matching.length > 0 ? matching : tenantSubjects).map((s) => s.name))
    );
  };

  const [selectedClass, setSelectedClass] = useState('');
  const [examTypeSelect, setExamTypeSelect] = useState<string>('FA1');
  const [customExamType, setCustomExamType] = useState('');
  const [examName, setExamName] = useState('');
  const [examNameManuallyEdited, setExamNameManuallyEdited] = useState(false);
  const [subjectCount, setSubjectCount] = useState<number>(3);
  const [subjectRows, setSubjectRows] = useState<DraftSubjectSchedule[]>([]);

  // Initialize form whenever dialog opens or editingExam changes
  useEffect(() => {
    if (!open) return;

    if (editingExam) {
      const cls = lockedClass || editingExam.classes[0] || classOptions[0] || '';
      const isStandardType = EXAM_TYPE_OPTIONS.includes(
        editingExam.type as (typeof EXAM_TYPE_OPTIONS)[number]
      );
      const classSubs = getSubjectsForClass(cls);
      const existingSchedule = editingExam.schedule || [];
      const mappedRows: DraftSubjectSchedule[] =
        existingSchedule.length > 0
          ? existingSchedule.map((item) => ({
              id: item.id,
              subjectMode: classSubs.includes(item.subject) ? 'SELECT' : 'CUSTOM',
              subject: item.subject,
              date: item.date,
              startTime: item.startTime || '09:00',
              endTime: item.endTime || '12:00',
              maxMarks: item.maxMarks || 100,
            }))
          : resizeSubjectRows(editingExam.totalSubjects || 1, [], classSubs);

      setSelectedClass(cls);
      setExamTypeSelect(
        isStandardType && editingExam.type !== 'Custom' ? editingExam.type : 'Custom'
      );
      setCustomExamType(
        !isStandardType || editingExam.type === 'Custom' ? editingExam.type : ''
      );
      setExamName(editingExam.name);
      setExamNameManuallyEdited(true);
      setSubjectCount(mappedRows.length);
      setSubjectRows(mappedRows);
      return;
    }

    const initialClass = lockedClass || classOptions[0] || '';
    const classSubs = getSubjectsForClass(initialClass);
    const defaultCount = Math.min(5, Math.max(1, classSubs.length || 3));

    setSelectedClass(initialClass);
    setExamTypeSelect('FA1');
    setCustomExamType('');
    setExamName(initialClass ? `FA1 — ${initialClass}` : 'FA1');
    setExamNameManuallyEdited(false);
    setSubjectCount(defaultCount);
    setSubjectRows(resizeSubjectRows(defaultCount, [], classSubs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingExam, lockedClass]);

  const subjectsForSelectedClass = useMemo(
    () => getSubjectsForClass(selectedClass),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenantSubjects, selectedClass]
  );

  const effectiveExamType =
    examTypeSelect === 'Custom' ? customExamType.trim() : examTypeSelect;

  useEffect(() => {
    if (examNameManuallyEdited || !open) return;
    if (selectedClass && effectiveExamType) {
      setExamName(`${effectiveExamType} — ${selectedClass}`);
    } else if (effectiveExamType) {
      setExamName(effectiveExamType);
    }
  }, [selectedClass, effectiveExamType, examNameManuallyEdited, open]);

  const handleClassChange = (newClass: string) => {
    if (lockedClass) return;
    setSelectedClass(newClass);
    const classSubs = getSubjectsForClass(newClass);
    setSubjectRows((prev) =>
      prev.map((row, idx) => {
        if (row.subjectMode === 'SELECT' && !classSubs.includes(row.subject)) {
          const fallback = classSubs[idx % Math.max(1, classSubs.length)] || '';
          return {
            ...row,
            subjectMode: fallback ? 'SELECT' : 'CUSTOM',
            subject: fallback,
          };
        }
        return row;
      })
    );
  };

  const handleSubjectCountChange = (countValue: number) => {
    const safeCount = Math.max(1, Math.min(20, countValue || 1));
    setSubjectCount(safeCount);
    setSubjectRows((prev) =>
      resizeSubjectRows(safeCount, prev, subjectsForSelectedClass)
    );
  };

  const updateSubjectRow = (
    rowId: string,
    updates: Partial<DraftSubjectSchedule>
  ) => {
    setSubjectRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, ...updates } : row))
    );
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();

    const targetClass = (lockedClass || selectedClass).trim();
    if (!targetClass) {
      toast.error('Please select a class first');
      return;
    }
    if (!effectiveExamType) {
      toast.error('Please select or enter an exam type');
      return;
    }
    if (!examName.trim()) {
      toast.error('Please enter an exam name');
      return;
    }
    if (subjectRows.length === 0) {
      toast.error('Please add at least 1 subject');
      return;
    }

    for (let i = 0; i < subjectRows.length; i++) {
      const row = subjectRows[i];
      if (!row.subject.trim()) {
        toast.error(`Please select or enter Subject ${i + 1}`);
        return;
      }
      if (!row.date) {
        toast.error(`Please select an exam date for ${row.subject}`);
        return;
      }
      if (!row.startTime || !row.endTime) {
        toast.error(`Please enter start and end time for ${row.subject}`);
        return;
      }
      if (row.endTime <= row.startTime) {
        toast.error(`End time must be after start time for ${row.subject}`);
        return;
      }
    }

    const sortedDates = [...subjectRows.map((r) => r.date)].sort();
    const startDate = sortedDates[0];
    const endDate = sortedDates[sortedDates.length - 1];

    const schedule: ExamScheduleItem[] = [...subjectRows]
      .sort((a, b) =>
        `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
      )
      .map((row) => ({
        id: row.id,
        date: row.date,
        day: getDayNameFromDate(row.date),
        subject: row.subject.trim(),
        startTime: row.startTime,
        endTime: row.endTime,
        time: formatTimeSlot(row.startTime, row.endTime),
        duration: computeDurationLabel(row.startTime, row.endTime),
        maxMarks: Number(row.maxMarks) > 0 ? Number(row.maxMarks) : 100,
        class: targetClass,
      }));

    const status = getExamLiveStatus({
      status: 'Upcoming',
      startDate,
      endDate,
      schedule,
    });

    const classKey = normalizeExamClassKey(targetClass);
    const studentsInClass = allStudents.filter(
      (s) =>
        matchesTenantScope(s, schoolId) &&
        normalizeExamClassKey(s.class) === classKey
    ).length;

    if (editingExam) {
      updateExam(editingExam.id, {
        name: examName.trim(),
        type: effectiveExamType,
        startDate,
        endDate,
        status,
        classes: [targetClass],
        totalSubjects: schedule.length,
        totalStudents: studentsInClass,
        schedule,
      });
      onSaved?.(editingExam.id);
      toast.success('Examination schedule updated successfully!');
    } else {
      const created = await addExam({
        tenantId: schoolId || undefined,
        name: examName.trim(),
        type: effectiveExamType,
        startDate,
        endDate,
        status,
        classes: [targetClass],
        totalSubjects: schedule.length,
        totalStudents: studentsInClass,
        schedule,
        createdById: creator?.id,
        createdByRole: creator?.role,
        createdByName: creator?.name,
      });
      onSaved?.(created.id);
      toast.success(
        `Exam "${created.name}" created with ${schedule.length} scheduled subject(s)!`
      );
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <GraduationCap className="w-5 h-5 text-primary" />
            {editingExam ? 'Edit Examination & Schedule' : 'Create & Schedule Examination'}
          </DialogTitle>
          <DialogDescription>
            {lockedClass
              ? `Step 1: Class (${lockedClassLabel}) → Step 2: Select Exam Type → Step 3: Set Subject Count → Step 4: Assign Date & Time for each subject.`
              : 'Step 1: Select Class → Step 2: Select Exam Type → Step 3: Set Subject Count → Step 4: Assign Date & Time for each subject.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveExam} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="exam-class">
                  {lockedClass ? '1. Assigned Class' : '1. Select Class *'}
                </Label>
                {lockedClass ? (
                  <div className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted/50 px-3 py-2 text-sm font-medium">
                    <span>{lockedClassLabel}</span>
                    <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                ) : classOptions.length > 0 ? (
                  <select
                    id="exam-class"
                    value={selectedClass}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    required
                  >
                    <option value="">Select Class</option>
                    {classOptions.map((cls) => (
                      <option key={cls} value={cls}>
                        {formatClassWithYear(cls, academicYear)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id="exam-class"
                    placeholder="e.g., Class 1"
                    value={selectedClass}
                    onChange={(e) => handleClassChange(e.target.value)}
                    required
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exam-type">2. Exam Type *</Label>
                <select
                  id="exam-type"
                  value={examTypeSelect}
                  onChange={(e) => setExamTypeSelect(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  required
                >
                  {EXAM_TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="subject-count">3. How Many Subjects *</Label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    onClick={() => handleSubjectCountChange(subjectCount - 1)}
                    disabled={subjectCount <= 1}
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    id="subject-count"
                    type="number"
                    min={1}
                    max={20}
                    value={subjectCount}
                    onChange={(e) =>
                      handleSubjectCountChange(Number.parseInt(e.target.value, 10) || 1)
                    }
                    className="text-center font-mono font-semibold"
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    onClick={() => handleSubjectCountChange(subjectCount + 1)}
                    disabled={subjectCount >= 20}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {examTypeSelect === 'Custom' && (
                <div className="space-y-1.5">
                  <Label htmlFor="custom-exam-type">Custom Exam Type *</Label>
                  <Input
                    id="custom-exam-type"
                    placeholder="e.g., Quarterly Exam, Pre-Board"
                    value={customExamType}
                    onChange={(e) => setCustomExamType(e.target.value)}
                    required
                  />
                </div>
              )}

              <div
                className={`space-y-1.5 ${examTypeSelect === 'Custom' ? '' : 'sm:col-span-2'}`}
              >
                <Label htmlFor="exam-name">Exam Name *</Label>
                <Input
                  id="exam-name"
                  placeholder="e.g., FA1 — Class 1"
                  value={examName}
                  onChange={(e) => {
                    setExamName(e.target.value);
                    setExamNameManuallyEdited(true);
                  }}
                  required
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t">
              <div>
                <Label className="text-sm font-semibold">
                  4. Schedule Date &amp; Time for Each Subject ({subjectRows.length})
                </Label>
                <p className="text-xs text-muted-foreground">
                  Set individual exam date, start time, end time, and total marks per subject.
                </p>
              </div>

              <div className="space-y-3">
                {subjectRows.map((row, idx) => {
                  const dayLabel = getDayNameFromDate(row.date);
                  const durationLabel = computeDurationLabel(row.startTime, row.endTime);

                  return (
                    <div
                      key={row.id}
                      className="rounded-xl border bg-muted/20 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                          Subject {idx + 1}
                        </span>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {dayLabel && (
                            <span className="px-2 py-0.5 rounded bg-background border font-medium">
                              {dayLabel}
                            </span>
                          )}
                          {durationLabel !== '-' && (
                            <span className="px-2 py-0.5 rounded bg-background border font-medium">
                              {durationLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-8 space-y-1">
                            <Label className="text-xs">Subject *</Label>
                            {subjectsForSelectedClass.length > 0 &&
                            row.subjectMode === 'SELECT' ? (
                              <select
                                value={
                                  subjectsForSelectedClass.includes(row.subject)
                                    ? row.subject
                                    : '__CUSTOM__'
                                }
                                onChange={(e) => {
                                  if (e.target.value === '__CUSTOM__') {
                                    updateSubjectRow(row.id, {
                                      subjectMode: 'CUSTOM',
                                      subject: '',
                                    });
                                  } else {
                                    updateSubjectRow(row.id, {
                                      subjectMode: 'SELECT',
                                      subject: e.target.value,
                                    });
                                  }
                                }}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                                required
                              >
                                <option value="">Select Subject</option>
                                {subjectsForSelectedClass.map((sub) => (
                                  <option key={sub} value={sub}>
                                    {sub}
                                  </option>
                                ))}
                                <option value="__CUSTOM__">+ Custom Subject Name</option>
                              </select>
                            ) : (
                              <div className="flex gap-1.5">
                                <Input
                                  placeholder="Enter subject name..."
                                  value={row.subject}
                                  onChange={(e) =>
                                    updateSubjectRow(row.id, { subject: e.target.value })
                                  }
                                  className="h-10 text-sm"
                                  required
                                />
                                {subjectsForSelectedClass.length > 0 && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-10 px-2.5 text-xs shrink-0"
                                    onClick={() =>
                                      updateSubjectRow(row.id, {
                                        subjectMode: 'SELECT',
                                        subject: subjectsForSelectedClass[0] || '',
                                      })
                                    }
                                  >
                                    List
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="sm:col-span-4 space-y-1">
                            <Label className="text-xs">Total Marks *</Label>
                            <Input
                              type="number"
                              min={1}
                              value={row.maxMarks}
                              onChange={(e) =>
                                updateSubjectRow(row.id, {
                                  maxMarks: Number.parseInt(e.target.value, 10) || 100,
                                })
                              }
                              className="h-10 text-sm font-mono"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-4 space-y-1">
                            <Label className="text-xs">Exam Date *</Label>
                            <Input
                              type="date"
                              value={row.date}
                              onChange={(e) =>
                                updateSubjectRow(row.id, { date: e.target.value })
                              }
                              className="h-10 text-sm"
                              required
                            />
                          </div>

                          <div className="sm:col-span-4 space-y-1">
                            <Label className="text-xs">Start Time *</Label>
                            <Input
                              type="time"
                              value={row.startTime}
                              onChange={(e) =>
                                updateSubjectRow(row.id, { startTime: e.target.value })
                              }
                              className="h-10 text-sm"
                              required
                            />
                          </div>

                          <div className="sm:col-span-4 space-y-1">
                            <Label className="text-xs">End Time *</Label>
                            <Input
                              type="time"
                              value={row.endTime}
                              onChange={(e) =>
                                updateSubjectRow(row.id, { endTime: e.target.value })
                              }
                              className="h-10 text-sm"
                              required
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 pt-4 border-t bg-muted/10 shrink-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {editingExam ? 'Save Changes' : 'Create & Schedule Exam'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
