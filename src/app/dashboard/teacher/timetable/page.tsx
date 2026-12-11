'use client';

import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useResolvedTeacherClass } from '@/hooks/useSchoolClasses';
import ClassTimetableEditor from '@/components/timetable/ClassTimetableEditor';

export default function TeacherTimetablePage() {
  const { schoolName } = useActiveTenant();
  const { assignedClass, assignedClassWithYear } = useResolvedTeacherClass();

  return (
    <ClassTimetableEditor
      title="Timetable"
      subtitle={`Fix and manage the weekly timetable for ${assignedClassWithYear || assignedClass || 'your assigned class'}${schoolName ? ` in ${schoolName}` : ''}. Click any period cell to edit.`}
      selectedClass={assignedClass}
      emptyStateMessage="Ask your School Admin to assign a class to your teacher account."
    />
  );
}
