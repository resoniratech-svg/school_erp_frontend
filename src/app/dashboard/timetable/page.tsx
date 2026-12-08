'use client';

import { useEffect, useMemo, useState } from 'react';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { matchesTenantScope } from '@/stores/school.store';
import { TEACHER_CLASS_OPTIONS, useTeacherStore } from '@/stores/teacher.store';
import { useClassStore } from '@/stores/class.store';
import ClassTimetableEditor from '@/components/timetable/ClassTimetableEditor';

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export default function MasterTimetablePage() {
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();
  const { allClasses } = useClassStore();
  const { allTeachers } = useTeacherStore();

  const availableClasses = useMemo(() => {
    const list: string[] = [...TEACHER_CLASS_OPTIONS];
    const seen = new Set(list.map((c) => normalizeClassKey(c)));
    const customClasses = allClasses.filter((c) => matchesTenantScope(c, schoolId));
    for (const c of customClasses) {
      const key = normalizeClassKey(c.name);
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c.name);
      }
    }
    return list;
  }, [allClasses, schoolId]);

  const [selectedClass, setSelectedClass] = useState<string>('Class 1');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const paramClass = new URLSearchParams(window.location.search).get('class');
    if (paramClass) {
      const key = normalizeClassKey(paramClass);
      const matched = availableClasses.find((cls) => normalizeClassKey(cls) === key);
      if (matched) setSelectedClass(matched);
    }
  }, [availableClasses]);

  const classTeacherName = useMemo(() => {
    if (!selectedClass) return '';
    const key = normalizeClassKey(selectedClass);
    const teacher = allTeachers.find(
      (t) =>
        matchesTenantScope(t, schoolId) &&
        normalizeClassKey(t.assignedClass) === key
    );
    return teacher
      ? `${teacher.firstName}${teacher.lastName ? ` ${teacher.lastName}` : ''}`.trim()
      : '';
  }, [allTeachers, schoolId, selectedClass]);

  return (
    <ClassTimetableEditor
      title="Master Timetable"
      subtitle={
        isSuperAdmin
          ? `Viewing class timetable for ${selectedClass}${schoolName ? ` at ${schoolName}` : ''} (read-only).`
          : `Select a class and fix the weekly timetable${schoolName ? ` at ${schoolName}` : ''}. Click any period cell to edit.`
      }
      selectedClass={selectedClass}
      readOnly={isSuperAdmin}
      defaultTeacherName={classTeacherName}
      headerRight={
        <select
          aria-label="Select class for timetable"
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {availableClasses.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
        </select>
      }
    />
  );
}
