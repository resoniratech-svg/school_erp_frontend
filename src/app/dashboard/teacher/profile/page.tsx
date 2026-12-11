'use client';

import { GraduationCap, Mail, User } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { useResolvedTeacherClass } from '@/hooks/useSchoolClasses';

export default function TeacherProfilePage() {
  const { user } = useAuthStore();
  const { assignedClassWithYear, matchedTeacher: teacherRecord } =
    useResolvedTeacherClass();

  if (!user) return null;

  const firstName = user.firstName || teacherRecord?.firstName || '';
  const lastName = user.lastName || teacherRecord?.lastName || '';
  const teacherName = [firstName, lastName].filter(Boolean).join(' ').trim() || 'Teacher';
  const initials =
    [firstName[0], lastName[0]].filter(Boolean).join('').toUpperCase() ||
    teacherName[0]?.toUpperCase() ||
    'T';
  const email = user.email || teacherRecord?.email || '-';
  const displayAssignedClass = assignedClassWithYear || 'Not Assigned';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
        <p className="text-muted-foreground">Your teacher account details</p>
      </div>

      <div className="bg-card rounded-xl border shadow-sm p-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold shrink-0">
            {initials}
          </div>
          <div>
            <h2 className="text-2xl font-bold">{teacherName}</h2>
            <p className="text-sm text-muted-foreground capitalize">
              {user.role.replace('_', ' ').toLowerCase()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t">
          <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-primary" />
              Teacher Name
            </p>
            <p className="text-sm font-semibold">{teacherName}</p>
          </div>

          <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-primary" />
              Email
            </p>
            <p className="text-sm font-semibold break-all">{email}</p>
          </div>

          <div className="rounded-lg border bg-muted/20 p-4 space-y-1">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-primary" />
              Assigned Class
            </p>
            <p className="text-sm font-semibold">{displayAssignedClass}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
