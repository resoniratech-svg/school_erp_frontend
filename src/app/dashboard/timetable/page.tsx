'use client';

import { useEffect, useState } from 'react';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useSchoolClasses } from '@/hooks/useSchoolClasses';
import ClassTimetableEditor from '@/components/timetable/ClassTimetableEditor';

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export default function MasterTimetablePage() {
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolName } = useActiveTenant();
  const { classNames: availableClasses, formatClassLabel } = useSchoolClasses();

  const [selectedClass, setSelectedClass] = useState<string>('');

  useEffect(() => {
    if (availableClasses.length > 0 && !availableClasses.includes(selectedClass)) {
      setSelectedClass(availableClasses[0]);
    }
  }, [availableClasses, selectedClass]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const paramClass = new URLSearchParams(window.location.search).get('class');
    if (paramClass) {
      const key = normalizeClassKey(paramClass);
      const matched = availableClasses.find((cls) => normalizeClassKey(cls) === key);
      if (matched) setSelectedClass(matched);
    }
  }, [availableClasses]);

  return (
    <ClassTimetableEditor
      title="Master Timetable"
      subtitle={
        isSuperAdmin
          ? `Viewing class timetable for ${formatClassLabel(selectedClass)}${schoolName ? ` at ${schoolName}` : ''} (read-only).`
          : `Select a class and fix the weekly timetable${schoolName ? ` at ${schoolName}` : ''}. Click any period cell to edit.`
      }
      selectedClass={selectedClass}
      readOnly={isSuperAdmin}
      headerRight={
        <select
          aria-label="Select class for timetable"
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {availableClasses.map((cls) => (
            <option key={cls} value={cls}>
              {formatClassLabel(cls)}
            </option>
          ))}
        </select>
      }
    />
  );
}
