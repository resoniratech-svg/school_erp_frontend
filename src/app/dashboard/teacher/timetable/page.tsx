'use client';

import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import ClassTimetableEditor from '@/components/timetable/ClassTimetableEditor';

export default function TeacherTimetablePage() {
  const { user } = useAuthStore();
  const { schoolName } = useActiveTenant();

  const assignedClass = user?.assignedClass || '';
  const teacherDisplayName = user
    ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ''}`.trim()
    : '';

  return (
    <ClassTimetableEditor
      title="Timetable"
      subtitle={`Fix and manage the weekly timetable for ${assignedClass || 'your assigned class'}${schoolName ? ` in ${schoolName}` : ''}. Click any period cell to edit.`}
      selectedClass={assignedClass}
      defaultTeacherName={teacherDisplayName}
      emptyStateMessage="Ask your School Admin to assign a class (Class 1–Class 10) to your teacher account."
    />
  );
}
