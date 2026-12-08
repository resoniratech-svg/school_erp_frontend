'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Coffee,
  MapPin,
  Pencil,
  Plus,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import {
  createDefaultTimetableGrid,
  DEFAULT_TIME_SLOTS,
  normalizeTimetableClassKey,
  TIMETABLE_DAYS,
  TimetableCell,
  TimetableSlotType,
  useTimetableStore,
} from '@/stores/timetable.store';
import { useSubjectStore } from '@/stores/subject.store';
import { Badge } from '@/components/ui/badge';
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

const FALLBACK_SUBJECTS = [
  'English',
  'Mathematics',
  'Science',
  'Hindi',
  'Telugu',
  'Social',
  'EVS',
  'Computer',
  'Drawing',
  'Library',
  'Games',
];

const SCHOOL_TIME_OPTIONS = Array.from(
  { length: ((18 - 7) * 60) / 15 + 1 },
  (_, i) => {
    const totalMins = 7 * 60 + i * 15;
    const h24 = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    const value = `${String(h24).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const label = `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
    return { value, label, totalMins };
  }
);

function parseSingleTimeTo24h(raw: string): string | null {
  const match = raw
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return null;
  let hours = Number.parseInt(match[1], 10);
  const mins = Number.parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem === 'PM' && hours < 12) hours += 12;
  else if (meridiem === 'AM' && hours === 12) hours = 0;
  else if (!meridiem && hours >= 1 && hours <= 6) hours += 12;

  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function parseTimeRangeTo24h(range: string): { from: string; to: string } {
  const parts = range.split('-').map((p) => p.trim());
  const parsedFrom = parts[0] ? parseSingleTimeTo24h(parts[0]) : null;
  const parsedTo = parts[1] ? parseSingleTimeTo24h(parts[1]) : null;
  const from =
    SCHOOL_TIME_OPTIONS.find((o) => o.value === parsedFrom)?.value || '09:00';
  const fromMins =
    SCHOOL_TIME_OPTIONS.find((o) => o.value === from)?.totalMins ?? 9 * 60;
  const validTo =
    parsedTo &&
    SCHOOL_TIME_OPTIONS.some((o) => o.value === parsedTo && o.totalMins > fromMins)
      ? parsedTo
      : SCHOOL_TIME_OPTIONS.find((o) => o.totalMins >= fromMins + 45)?.value ||
        SCHOOL_TIME_OPTIONS[SCHOOL_TIME_OPTIONS.length - 1].value;
  return { from, to: validTo };
}

function formatTimeRangeLabel(from24: string, to24: string): string {
  const fromLabel =
    SCHOOL_TIME_OPTIONS.find((o) => o.value === from24)?.label || from24;
  const toLabel =
    SCHOOL_TIME_OPTIONS.find((o) => o.value === to24)?.label || to24;
  return `${fromLabel} - ${toLabel}`;
}

export interface ClassTimetableEditorProps {
  title: string;
  subtitle: string;
  selectedClass: string;
  readOnly?: boolean;
  defaultTeacherName?: string;
  headerRight?: React.ReactNode;
  emptyStateMessage?: string;
}

export default function ClassTimetableEditor({
  title,
  subtitle,
  selectedClass,
  readOnly = false,
  defaultTeacherName = '',
  headerRight,
  emptyStateMessage = 'Please select a class to view or fix its timetable.',
}: ClassTimetableEditorProps) {
  const { user } = useAuthStore();
  const { schoolId } = useActiveTenant();
  const { timetables, saveClassTimetable } = useTimetableStore();
  const { subjects, ensureDefaultsForTenant } = useSubjectStore();

  useEffect(() => {
    if (schoolId) {
      ensureDefaultsForTenant(schoolId);
    }
  }, [schoolId, ensureDefaultsForTenant]);

  const classKey = useMemo(
    () => normalizeTimetableClassKey(selectedClass),
    [selectedClass]
  );

  const savedTimetable = useMemo(() => {
    if (!schoolId || !selectedClass) return null;
    const expectedId = `${schoolId}::${classKey}`;
    return timetables.find((t) => t.id === expectedId) || null;
  }, [timetables, schoolId, selectedClass, classKey]);

  const [timeSlots, setTimeSlots] = useState<string[]>(DEFAULT_TIME_SLOTS);
  const [grid, setGrid] = useState<Record<string, Record<string, TimetableCell>>>(() =>
    createDefaultTimetableGrid(DEFAULT_TIME_SLOTS)
  );

  useEffect(() => {
    if (savedTimetable) {
      setTimeSlots(savedTimetable.timeSlots);
      setGrid(savedTimetable.grid);
    } else {
      setTimeSlots(DEFAULT_TIME_SLOTS);
      setGrid(createDefaultTimetableGrid(DEFAULT_TIME_SLOTS));
    }
  }, [savedTimetable, selectedClass]);

  // Quick subject suggestions from school's Subjects for this class
  const quickSubjects = useMemo(() => {
    if (!selectedClass) return FALLBACK_SUBJECTS;
    const matched = subjects
      .filter(
        (s) =>
          matchesTenantScope(s, schoolId) &&
          (s.classes.includes('ALL') ||
            s.classes.some((c) => normalizeTimetableClassKey(c) === classKey))
      )
      .map((s) => s.name);

    const unique = Array.from(new Set([...matched, ...FALLBACK_SUBJECTS]));
    return unique.slice(0, 14);
  }, [subjects, schoolId, selectedClass, classKey]);

  // Edit Slot Modal State
  const [editingCell, setEditingCell] = useState<{
    day: string;
    timeSlot: string;
  } | null>(null);
  const [slotForm, setSlotForm] = useState<{
    type: TimetableSlotType;
    subject: string;
    room: string;
    teacherName: string;
    applyAllDays: boolean;
  }>({
    type: 'CLASS',
    subject: '',
    room: '',
    teacherName: '',
    applyAllDays: false,
  });

  // Add / Edit Time Slot Modal State
  const [showAddTimeDialog, setShowAddTimeDialog] = useState(false);
  const [editingTimeIndex, setEditingTimeIndex] = useState<number | null>(null);
  const [fromTime, setFromTime] = useState('09:00');
  const [toTime, setToTime] = useState('10:00');
  const [defaultSlotType, setDefaultSlotType] = useState<TimetableSlotType>('FREE');

  const persistTimetable = (
    nextSlots: string[],
    nextGrid: Record<string, Record<string, TimetableCell>>,
    toastMessage?: string
  ) => {
    setTimeSlots(nextSlots);
    setGrid(nextGrid);
    if (!schoolId || !selectedClass || readOnly) return;

    saveClassTimetable({
      tenantId: schoolId,
      className: selectedClass,
      timeSlots: nextSlots,
      grid: nextGrid,
      updatedBy: user?.id,
    });

    if (toastMessage) {
      toast.success(toastMessage);
    }
  };

  const openEditCell = (day: string, timeSlot: string) => {
    if (readOnly || !selectedClass) return;
    const existing = grid[day]?.[timeSlot];
    setEditingCell({ day, timeSlot });
    setSlotForm({
      type: existing?.type || 'CLASS',
      subject: existing?.type === 'CLASS' ? existing.subject : '',
      room: existing?.room || '',
      teacherName: existing?.teacherName || defaultTeacherName,
      applyAllDays: false,
    });
  };

  const handleSaveCell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell || readOnly) return;

    if (slotForm.type === 'CLASS' && !slotForm.subject.trim()) {
      toast.error('Please enter a subject name.');
      return;
    }

    const cellValue: TimetableCell =
      slotForm.type === 'BREAK'
        ? { type: 'BREAK', subject: 'Break Time' }
        : slotForm.type === 'FREE'
          ? { type: 'FREE', subject: 'Free Period' }
          : {
              type: 'CLASS',
              subject: slotForm.subject.trim(),
              room: slotForm.room.trim() || undefined,
              teacherName: slotForm.teacherName.trim() || undefined,
            };

    const nextGrid: Record<string, Record<string, TimetableCell>> = { ...grid };
    const targetDays = slotForm.applyAllDays
      ? [...TIMETABLE_DAYS]
      : [editingCell.day];

    for (const day of targetDays) {
      nextGrid[day] = {
        ...(nextGrid[day] || {}),
        [editingCell.timeSlot]: cellValue,
      };
    }

    persistTimetable(
      timeSlots,
      nextGrid,
      slotForm.applyAllDays
        ? `Updated ${editingCell.timeSlot} for all days (${selectedClass})`
        : `Updated ${editingCell.day} (${editingCell.timeSlot})`
    );
    setEditingCell(null);
  };

  const openAddTimeModal = () => {
    if (readOnly) return;
    setEditingTimeIndex(null);
    const lastSlot = timeSlots[timeSlots.length - 1];
    const lastRange = lastSlot ? parseTimeRangeTo24h(lastSlot) : null;
    const defaultFrom =
      lastRange &&
      SCHOOL_TIME_OPTIONS.some((o) => o.value === lastRange.to && o.totalMins < 18 * 60)
        ? lastRange.to
        : '09:00';
    const defaultFromMins =
      SCHOOL_TIME_OPTIONS.find((o) => o.value === defaultFrom)?.totalMins ?? 9 * 60;
    const defaultTo =
      SCHOOL_TIME_OPTIONS.find((o) => o.totalMins >= defaultFromMins + 60)?.value ||
      SCHOOL_TIME_OPTIONS.find((o) => o.totalMins > defaultFromMins)?.value ||
      '18:00';

    setFromTime(defaultFrom);
    setToTime(defaultTo);
    setDefaultSlotType('FREE');
    setShowAddTimeDialog(true);
  };

  const openRenameTimeModal = (index: number) => {
    if (readOnly) return;
    setEditingTimeIndex(index);
    const parsed = parseTimeRangeTo24h(timeSlots[index]);
    setFromTime(parsed.from);
    setToTime(parsed.to);
    setDefaultSlotType('FREE');
    setShowAddTimeDialog(true);
  };

  const handleFromTimeChange = (nextFrom: string) => {
    setFromTime(nextFrom);
    const nextFromMins =
      SCHOOL_TIME_OPTIONS.find((o) => o.value === nextFrom)?.totalMins ?? 0;
    const currentToMins =
      SCHOOL_TIME_OPTIONS.find((o) => o.value === toTime)?.totalMins ?? 0;
    if (currentToMins <= nextFromMins) {
      const autoTo =
        SCHOOL_TIME_OPTIONS.find((o) => o.totalMins >= nextFromMins + 45)?.value ||
        SCHOOL_TIME_OPTIONS.find((o) => o.totalMins > nextFromMins)?.value ||
        '18:00';
      setToTime(autoTo);
    }
  };

  const toTimeOptions = useMemo(() => {
    const fromMins =
      SCHOOL_TIME_OPTIONS.find((o) => o.value === fromTime)?.totalMins ?? 0;
    return SCHOOL_TIME_OPTIONS.filter((o) => o.totalMins > fromMins);
  }, [fromTime]);

  const handleSaveTimeSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!fromTime || !toTime) {
      toast.error('Please select both From and To times.');
      return;
    }
    const cleaned = formatTimeRangeLabel(fromTime, toTime);

    if (editingTimeIndex !== null) {
      const oldSlot = timeSlots[editingTimeIndex];
      if (cleaned !== oldSlot && timeSlots.includes(cleaned)) {
        toast.error(`Time slot "${cleaned}" already exists.`);
        return;
      }

      const nextSlots = timeSlots.map((slot, idx) =>
        idx === editingTimeIndex ? cleaned : slot
      );
      const nextGrid: Record<string, Record<string, TimetableCell>> = {};
      for (const day of TIMETABLE_DAYS) {
        nextGrid[day] = { ...(grid[day] || {}) };
        if (cleaned !== oldSlot) {
          nextGrid[day][cleaned] = nextGrid[day][oldSlot] || {
            type: 'FREE',
            subject: 'Free Period',
          };
          delete nextGrid[day][oldSlot];
        }
      }

      persistTimetable(nextSlots, nextGrid, `Updated time slot to ${cleaned}`);
      setShowAddTimeDialog(false);
      return;
    }

    if (timeSlots.includes(cleaned)) {
      toast.error(`Time slot "${cleaned}" already exists.`);
      return;
    }

    const nextSlots = [...timeSlots, cleaned];
    const nextGrid: Record<string, Record<string, TimetableCell>> = {};
    for (const day of TIMETABLE_DAYS) {
      nextGrid[day] = {
        ...(grid[day] || {}),
        [cleaned]:
          defaultSlotType === 'BREAK'
            ? { type: 'BREAK', subject: 'Break Time' }
            : { type: 'FREE', subject: 'Free Period' },
      };
    }

    persistTimetable(nextSlots, nextGrid, `Added period ${cleaned}`);
    setShowAddTimeDialog(false);
  };

  const handleDeleteTimeSlot = (index: number) => {
    if (readOnly) return;
    if (timeSlots.length <= 1) {
      toast.error('Timetable must have at least one time slot.');
      return;
    }
    const targetSlot = timeSlots[index];
    const nextSlots = timeSlots.filter((_, idx) => idx !== index);
    const nextGrid: Record<string, Record<string, TimetableCell>> = {};
    for (const day of TIMETABLE_DAYS) {
      nextGrid[day] = { ...(grid[day] || {}) };
      delete nextGrid[day][targetSlot];
    }
    persistTimetable(nextSlots, nextGrid, `Removed time slot ${targetSlot}`);
  };

  const handleExplicitSave = () => {
    if (readOnly || !schoolId || !selectedClass) return;
    persistTimetable(timeSlots, grid, `Timetable saved for ${selectedClass}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
            {selectedClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {selectedClass}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {headerRight}
          {!readOnly && selectedClass && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={openAddTimeModal}
                className="gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Period
              </Button>
              <Button type="button" onClick={handleExplicitSave} className="gap-1.5">
                <Save className="w-4 h-4" />
                Save Timetable
              </Button>
            </>
          )}
        </div>
      </div>

      {!selectedClass ? (
        <div className="bg-card rounded-xl border p-10 text-center space-y-2">
          <Clock className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="font-medium">No Class Selected</p>
          <p className="text-sm text-muted-foreground">{emptyStateMessage}</p>
        </div>
      ) : (
        <div className="bg-card rounded-xl border shadow-sm overflow-hidden pb-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-muted/50 border-b">
                  <th className="px-6 py-4 text-left font-bold text-primary border-r sticky left-0 bg-muted/50 z-10 min-w-[130px]">
                    Day / Time
                  </th>
                  {timeSlots.map((time, index) => (
                    <th
                      key={time}
                      className="px-4 py-4 text-center font-semibold text-muted-foreground min-w-[180px]"
                    >
                      <div className="flex flex-col items-center gap-1.5">
                        <div className="flex items-center gap-1.5 text-foreground">
                          <Clock className="w-4 h-4 text-primary" />
                          <span className="text-sm font-semibold">{time}</span>
                        </div>
                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openRenameTimeModal(index)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Edit time slot"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            {timeSlots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteTimeSlot(index)}
                                className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600"
                                title="Remove time slot"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y">
                {TIMETABLE_DAYS.map((day) => (
                  <tr key={day} className="hover:bg-muted/20 transition-colors">
                    <td className="px-6 py-6 font-bold text-primary border-r bg-muted/10 sticky left-0 z-10">
                      {day}
                    </td>

                    {timeSlots.map((timeSlot) => {
                      const slot = grid[day]?.[timeSlot] || {
                        type: 'FREE',
                        subject: 'Free Period',
                      };
                      const isBreak = slot.type === 'BREAK';
                      const isFree = slot.type === 'FREE';

                      return (
                        <td key={timeSlot} className="p-2 align-top h-32">
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => openEditCell(day, timeSlot)}
                            className={cn(
                              'w-full h-full text-left p-3.5 rounded-xl border-2 flex flex-col justify-between transition-all group',
                              !readOnly && 'hover:scale-[1.01] hover:shadow-md cursor-pointer',
                              readOnly && 'cursor-default',
                              isBreak
                                ? 'bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-900/20'
                                : isFree
                                  ? 'bg-muted/30 border-dashed border-border text-muted-foreground hover:border-primary/40'
                                  : 'bg-primary/5 border-primary/20 hover:border-primary/50'
                            )}
                          >
                            <div className="w-full">
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span
                                  className={cn(
                                    'text-[10px] font-black uppercase tracking-widest opacity-70',
                                    !isBreak && !isFree && 'text-primary'
                                  )}
                                >
                                  {isBreak
                                    ? 'Interval'
                                    : isFree
                                      ? 'Free Period'
                                      : selectedClass}
                                </span>
                                {!readOnly && (
                                  <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
                                )}
                              </div>

                              <div
                                className={cn(
                                  'font-bold text-sm leading-snug flex items-center gap-1.5',
                                  isFree && 'italic font-medium',
                                  !isBreak && !isFree && 'text-foreground'
                                )}
                              >
                                {isBreak ? (
                                  <Coffee className="w-3.5 h-3.5 shrink-0" />
                                ) : !isFree ? (
                                  <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
                                ) : null}
                                <span className="truncate">
                                  {isBreak
                                    ? 'Break Time'
                                    : isFree
                                      ? readOnly
                                        ? 'Free Period'
                                        : 'Click to assign'
                                      : slot.subject}
                                </span>
                              </div>
                            </div>

                            {!isBreak && !isFree && (slot.room || slot.teacherName) && (
                              <div className="w-full flex flex-wrap items-center justify-between gap-1 text-[10px] font-semibold text-muted-foreground mt-2 border-t pt-2 border-primary/10">
                                {slot.room && (
                                  <span className="inline-flex items-center gap-0.5">
                                    <MapPin className="w-3 h-3" />
                                    {slot.room}
                                  </span>
                                )}
                                {slot.teacherName && (
                                  <span className="inline-flex items-center gap-0.5 truncate max-w-[90px]">
                                    <User className="w-3 h-3" />
                                    {slot.teacherName}
                                  </span>
                                )}
                              </div>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Period Cell Modal */}
      <Dialog
        open={Boolean(editingCell)}
        onOpenChange={(open) => !open && setEditingCell(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Fix Period — {editingCell?.day} ({editingCell?.timeSlot})
            </DialogTitle>
            <DialogDescription>
              Set the subject, break, or free period for {selectedClass}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCell} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Period Type</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: 'CLASS', label: 'Subject' },
                    { value: 'BREAK', label: 'Break' },
                    { value: 'FREE', label: 'Free' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setSlotForm((prev) => ({ ...prev, type: option.value }))
                    }
                    className={cn(
                      'py-2 px-3 rounded-lg border text-xs font-semibold transition-colors',
                      slotForm.type === option.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground hover:bg-muted'
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {slotForm.type === 'CLASS' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="slotSubject">Subject Name *</Label>
                  <Input
                    id="slotSubject"
                    placeholder="e.g. Mathematics"
                    value={slotForm.subject}
                    onChange={(e) =>
                      setSlotForm((prev) => ({ ...prev, subject: e.target.value }))
                    }
                    required
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {quickSubjects.map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        onClick={() =>
                          setSlotForm((prev) => ({ ...prev, subject: subj }))
                        }
                        className={cn(
                          'px-2 py-0.5 rounded-md text-[11px] border transition-colors',
                          slotForm.subject.toLowerCase() === subj.toLowerCase()
                            ? 'bg-primary/10 text-primary border-primary/40 font-semibold'
                            : 'bg-muted/40 text-muted-foreground hover:bg-muted'
                        )}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="slotRoom">Room No. (Optional)</Label>
                    <Input
                      id="slotRoom"
                      placeholder="e.g. Room 101"
                      value={slotForm.room}
                      onChange={(e) =>
                        setSlotForm((prev) => ({ ...prev, room: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="slotTeacher">Teacher Name (Optional)</Label>
                    <Input
                      id="slotTeacher"
                      placeholder="Teacher name"
                      value={slotForm.teacherName}
                      onChange={(e) =>
                        setSlotForm((prev) => ({
                          ...prev,
                          teacherName: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </>
            )}

            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={slotForm.applyAllDays}
                onChange={(e) =>
                  setSlotForm((prev) => ({
                    ...prev,
                    applyAllDays: e.target.checked,
                  }))
                }
                className="rounded border-input"
              />
              Apply this to all days (Monday–Saturday) for {editingCell?.timeSlot}
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingCell(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Update Slot</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Rename Period Time Slot Modal */}
      <Dialog
        open={showAddTimeDialog}
        onOpenChange={(open) => !open && setShowAddTimeDialog(false)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {editingTimeIndex !== null ? 'Edit Time Slot' : 'Add Period Time Slot'}
            </DialogTitle>
            <DialogDescription>
              Select the start (From) and end (To) time for this period.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTimeSlot} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="periodFromTime">From *</Label>
                <select
                  id="periodFromTime"
                  value={fromTime}
                  onChange={(e) => handleFromTimeChange(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  required
                >
                  {SCHOOL_TIME_OPTIONS.slice(0, -1).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="periodToTime">To *</Label>
                <select
                  id="periodToTime"
                  value={toTime}
                  onChange={(e) => setToTime(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  required
                >
                  {toTimeOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-lg bg-muted/40 border px-3 py-2 text-xs text-muted-foreground flex items-center justify-between">
              <span>Selected Slot:</span>
              <span className="font-semibold text-foreground">
                {formatTimeRangeLabel(fromTime, toTime)}
              </span>
            </div>

            {editingTimeIndex === null && (
              <div className="space-y-1.5">
                <Label>Default Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDefaultSlotType('FREE')}
                    className={cn(
                      'py-2 px-3 rounded-lg border text-xs font-semibold',
                      defaultSlotType === 'FREE'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground'
                    )}
                  >
                    Class Period
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultSlotType('BREAK')}
                    className={cn(
                      'py-2 px-3 rounded-lg border text-xs font-semibold',
                      defaultSlotType === 'BREAK'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground'
                    )}
                  >
                    Break Time
                  </button>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddTimeDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {editingTimeIndex !== null ? 'Save Time' : 'Add Period'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
