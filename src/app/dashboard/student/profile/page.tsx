'use client';

import {
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  GraduationCap,
  Award,
  BookOpen,
  Building2,
} from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { formatIsoToDisplay } from '@/components/ui/dob-input';
import { useParentStudentData } from '@/hooks/useParentStudentData';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

export default function StudentProfilePage() {
  const {
    schoolName,
    studentName,
    studentClass,
    studentClassWithYear,
    rollNo,
    admissionNo,
    address,
    phone,
    alternatePhone,
    dob,
    status,
    parentName,
    parentEmail,
    linkedStudent,
    attendanceStats,
    classSubjects,
    classTeacher,
    childLeaves,
    feeData,
  } = useParentStudentData();

  const classTeacherName = classTeacher
    ? `${classTeacher.firstName || ''} ${classTeacher.lastName || ''}`.trim() ||
      classTeacher.email
    : 'Not Assigned';

  const feeStatValue =
    feeData.totalAmount === 0 && feeData.paidAmount === 0
      ? '—'
      : feeData.dueAmount === 0
        ? 'Paid'
        : formatCurrency(feeData.dueAmount);

  const feeStatVariant: 'success' | 'danger' | 'info' =
    feeData.totalAmount === 0 && feeData.paidAmount === 0
      ? 'info'
      : feeData.dueAmount === 0
        ? 'success'
        : 'danger';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">My Profile</h1>
        <p className="text-muted-foreground">
          Student and parent information{schoolName ? ` for ${schoolName}` : ''}
        </p>
      </div>

      {/* Student Profile Card */}
      <Card>
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-background p-6 border-b">
          <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-3xl text-white font-bold shadow-lg ring-4 ring-background">
                {studentName[0]?.toUpperCase() || 'S'}
              </div>
              <div className="absolute -bottom-1 -right-1 bg-green-500 w-6 h-6 rounded-full border-4 border-background" />
            </div>

            <div className="flex-1 space-y-3">
              <div>
                <h2 className="text-2xl font-bold">{studentName}</h2>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Badge variant="secondary" className="font-semibold">
                    {studentClassWithYear || 'Unassigned Class'}
                  </Badge>
                  <Badge variant="secondary" className="font-semibold">
                    Roll No. {rollNo || '—'}
                  </Badge>
                  {admissionNo && (
                    <Badge variant="secondary" className="font-semibold">
                      Adm: {admissionNo}
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400"
                  >
                    {status}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                <StatBox
                  label="Attendance"
                  value={
                    attendanceStats.totalDays > 0
                      ? `${attendanceStats.dailyPercentage}%`
                      : '—'
                  }
                  variant="success"
                />
                <StatBox
                  label="Subjects"
                  value={classSubjects.length}
                  variant="info"
                />
                <StatBox
                  label="Leaves"
                  value={childLeaves.length}
                  variant="warning"
                />
                <StatBox
                  label="Fee Due"
                  value={feeStatValue}
                  variant={feeStatVariant}
                />
              </div>
            </div>
          </div>
        </div>

        <CardContent className="p-6 space-y-6">
          {/* Student Details */}
          <div>
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Student Information
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              <DetailItem icon={User} label="Student Name" value={studentName} />
              <DetailItem icon={Award} label="Admission No." value={admissionNo || '—'} />
              <DetailItem
                icon={Calendar}
                label="Date of Birth"
                value={formatIsoToDisplay(dob || linkedStudent?.dob) || '—'}
              />
              <DetailItem icon={Phone} label="Phone Number" value={phone || '—'} />
              <DetailItem icon={Phone} label="Alternate Number" value={alternatePhone || '—'} />
              <DetailItem icon={Building2} label="School" value={schoolName || '—'} />
              <DetailItem
                icon={MapPin}
                label="Residential Address"
                value={address || '—'}
                className="md:col-span-2 lg:col-span-3"
              />
            </div>
          </div>

          <Separator />

          {/* Academic Details */}
          <div>
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-primary" />
              Academic Details
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              <DetailItem icon={BookOpen} label="Class" value={studentClassWithYear || '—'} />
              <DetailItem icon={Award} label="Roll Number" value={rollNo || '—'} />
              <DetailItem icon={User} label="Class Teacher" value={classTeacherName} />
              <DetailItem icon={User} label="Parent / Guardian" value={parentName} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Parent Account Details Card */}
      <Card>
        <CardHeader className="bg-blue-50/50 dark:bg-blue-950/20 border-b">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <CardTitle className="text-blue-700 dark:text-blue-400">
                Parent Portal Account
              </CardTitle>
              <CardDescription>Registered parent details for {studentName}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <DetailItem icon={User} label="Parent Name" value={parentName} />
          <DetailItem icon={Mail} label="Login Email" value={parentEmail || '—'} />
          <DetailItem icon={Phone} label="Contact Phone" value={phone || '—'} />
          <DetailItem icon={Phone} label="Alternate Number" value={alternatePhone || '—'} />
          <DetailItem
            icon={MapPin}
            label="Address"
            value={address || '—'}
            className="md:col-span-2"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function StatBox({
  label,
  value,
  variant,
}: {
  label: string;
  value: string | number;
  variant: 'success' | 'warning' | 'info' | 'danger';
}) {
  const styles = {
    success:
      'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400 dark:border-green-900',
    warning:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-900',
    info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-900',
    danger:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-900',
  };

  return (
    <div
      className={cn(
        'px-3 py-2 rounded-lg border text-center transition-all hover:shadow-md',
        styles[variant]
      )}
    >
      <div className="text-lg font-bold">{value}</div>
      <div className="text-xs font-medium opacity-90">{label}</div>
    </div>
  );
}

function DetailItem({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number | undefined;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start gap-3 group', className)}>
      <div className="p-2 bg-muted rounded-lg shrink-0 mt-0.5 group-hover:bg-primary/10 transition-colors">
        <Icon className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
          {label}
        </p>
        <p className="text-sm font-semibold text-foreground break-words">
          {value || '—'}
        </p>
      </div>
    </div>
  );
}
