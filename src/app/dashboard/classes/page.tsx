'use client';

import { useEffect, useState, useMemo } from 'react';
import { addDays, format, isValid, parseISO, subDays } from 'date-fns';
import {
  Layers,
  GraduationCap,
  Users,
  Search,
  Plus,
  Mail,
  Phone,
  Eye,
  EyeOff,
  MapPin,
  RefreshCw,
  X,
  ClipboardCheck,
  FileText,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sunset,
  Check,
  CheckCircle,
  XCircle,
  Pencil,
} from 'lucide-react';
import { toast } from 'sonner';
import { useIsSuperAdmin } from '@/stores/auth.store';
import {
  DateOfBirthInput,
  formatIsoToDisplay,
  isValidPhoneInput,
} from '@/components/ui/dob-input';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useSchoolClasses } from '@/hooks/useSchoolClasses';
import {
  matchesAcademicYearScope,
  matchesTenantAndYearScope,
  matchesTenantScope,
  useSchoolStore,
} from '@/stores/school.store';
import { StudentRecord, useStudentStore } from '@/stores/student.store';
import { getTeacherClassForYear, useTeacherStore } from '@/stores/teacher.store';
import {
  SessionAttendanceStatus,
  useAttendanceStore,
} from '@/stores/attendance.store';
import { useLeaveStore } from '@/stores/leave.store';
import { LeaveStatusBadge } from '@/components/leave/LeaveStatusBadge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type ClassDetailTab = 'students' | 'attendance' | 'leaves';

function SessionStatusBadge({ status }: { status?: SessionAttendanceStatus }) {
  if (status === 'PRESENT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
        <CheckCircle className="w-3.5 h-3.5" />
        Present
      </span>
    );
  }
  if (status === 'ABSENT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-700 dark:text-red-300">
        <XCircle className="w-3.5 h-3.5" />
        Absent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground">
      Not Marked
    </span>
  );
}

export default function ClassModulePage() {
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const { classNames, matchesClass, formatClassLabel } = useSchoolClasses();
  const { schoolAdmins } = useSchoolStore();
  const { students: allStudents, addStudent, updateStudent } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const { records: attendanceRecords } = useAttendanceStore();
  const { persistedStudentLeaves, approveLeave, rejectLeave } = useLeaveStore();

  const [selectedClass, setSelectedClass] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ClassDetailTab>('students');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const paramClass = new URLSearchParams(window.location.search).get('class');
    if (paramClass) {
      const matched = classNames.find((cls) => matchesClass(paramClass, cls));
      if (matched) setSelectedClass(matched);
    }
  }, [classNames, matchesClass]);

  useEffect(() => {
    if (selectedClass && !classNames.includes(selectedClass)) {
      setSelectedClass('');
    }
  }, [selectedClass, classNames]);
  const [searchQuery, setSearchQuery] = useState('');
  const [attendanceDate, setAttendanceDate] = useState<string>(() =>
    format(new Date(), 'yyyy-MM-dd')
  );

  // View & Edit Student Modals
  const [viewStudent, setViewStudent] = useState<StudentRecord | null>(null);
  const [showViewPassword, setShowViewPassword] = useState(false);
  const [editStudent, setEditStudent] = useState<StudentRecord | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editStudentForm, setEditStudentForm] = useState({
    targetClass: 'Class 1',
    admissionNo: '',
    rollNo: '',
    name: '',
    parentName: '',
    dob: '',
    phone: '',
    alternatePhone: '',
    address: '',
    parentEmail: '',
    status: 'Active',
    password: '',
  });

  // Leave Reject Modal
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Add Student Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [studentForm, setStudentForm] = useState({
    targetClass: 'Class 1',
    admissionNo: '',
    rollNo: '',
    name: '',
    parentName: '',
    dob: '',
    phone: '',
    alternatePhone: '',
    address: '',
    parentEmail: '',
    password: '',
  });

  const schoolStudents = useMemo(
    () =>
      allStudents.filter((s) =>
        matchesTenantAndYearScope(s, schoolId, academicYear)
      ),
    [allStudents, schoolId, academicYear]
  );

  const schoolTeachers = useMemo(
    () => allTeachers.filter((t) => matchesTenantScope(t, schoolId)),
    [allTeachers, schoolId]
  );

  // All students enrolled in the selected class (unfiltered by search)
  const classRoster = useMemo(() => {
    if (!selectedClass) return [];
    return schoolStudents
      .filter((s) => matchesClass(s.class, selectedClass))
      .sort((a, b) => {
        const rollA = Number.parseInt(a.rollNo || '', 10);
        const rollB = Number.parseInt(b.rollNo || '', 10);
        if (!Number.isNaN(rollA) && !Number.isNaN(rollB) && rollA !== rollB) {
          return rollA - rollB;
        }
        return a.name.localeCompare(b.name);
      });
  }, [schoolStudents, selectedClass]);

  const selectedClassStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classRoster;
    return classRoster.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.alternatePhone || '').toLowerCase().includes(q) ||
        (s.parentName || s.fatherName || '').toLowerCase().includes(q) ||
        (s.parentEmail || s.email || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q)
    );
  }, [classRoster, searchQuery]);

  const selectedClassTeacher = useMemo(() => {
    if (!selectedClass) return null;
    return (
      schoolTeachers.find((t) =>
        matchesClass(getTeacherClassForYear(t, academicYear), selectedClass)
      ) || null
    );
  }, [schoolTeachers, selectedClass, matchesClass, academicYear]);

  // Class Attendance rows for selected calendar date
  const attendanceRows = useMemo(() => {
    return selectedClassStudents.map((student) => {
      const morning = attendanceRecords.find(
        (r) =>
          r.studentId === student.id &&
          r.date === attendanceDate &&
          r.session === 'MORNING' &&
          (!schoolId || r.tenantId === schoolId) &&
          matchesAcademicYearScope(r, academicYear)
      )?.status;
      const evening = attendanceRecords.find(
        (r) =>
          r.studentId === student.id &&
          r.date === attendanceDate &&
          r.session === 'EVENING' &&
          (!schoolId || r.tenantId === schoolId) &&
          matchesAcademicYearScope(r, academicYear)
      )?.status;

      return { student, morning, evening };
    });
  }, [selectedClassStudents, attendanceRecords, attendanceDate, schoolId, academicYear]);

  const attendanceSummary = useMemo(() => {
    let morningPresent = 0;
    let morningAbsent = 0;
    let eveningPresent = 0;
    let eveningAbsent = 0;

    for (const row of attendanceRows) {
      if (row.morning === 'PRESENT') morningPresent++;
      else if (row.morning === 'ABSENT') morningAbsent++;

      if (row.evening === 'PRESENT') eveningPresent++;
      else if (row.evening === 'ABSENT') eveningAbsent++;
    }

    return {
      total: attendanceRows.length,
      morningPresent,
      morningAbsent,
      eveningPresent,
      eveningAbsent,
    };
  }, [attendanceRows]);

  // Student Leaves belonging to selected class
  const classLeaves = useMemo(() => {
    if (!selectedClass) return [];
    const rosterIds = new Set(classRoster.map((s) => s.id));
    const q = searchQuery.trim().toLowerCase();

    return persistedStudentLeaves.filter((leave) => {
      if (schoolId && leave.tenantId && leave.tenantId !== schoolId) return false;
      if (!matchesAcademicYearScope(leave, academicYear)) return false;
      const inClass =
        matchesClass(leave.className, selectedClass) ||
        (leave.studentId ? rosterIds.has(leave.studentId) : false);
      if (!inClass) return false;
      if (!q) return true;
      return (
        (leave.studentName || leave.userName || '').toLowerCase().includes(q) ||
        (leave.parentName || '').toLowerCase().includes(q) ||
        (leave.reason || '').toLowerCase().includes(q) ||
        (leave.rollNo || '').toLowerCase().includes(q)
      );
    });
  }, [persistedStudentLeaves, selectedClass, classRoster, schoolId, searchQuery]);

  const pendingLeavesCount = useMemo(
    () => classLeaves.filter((l) => l.status === 'PENDING').length,
    [classLeaves]
  );

  const parsedAttendanceDate = useMemo(() => {
    const d = parseISO(attendanceDate);
    return isValid(d) ? d : new Date();
  }, [attendanceDate]);

  const handleShiftAttendanceDate = (delta: number) => {
    const base = isValid(parseISO(attendanceDate)) ? parseISO(attendanceDate) : new Date();
    const next = delta >= 0 ? addDays(base, delta) : subDays(base, Math.abs(delta));
    setAttendanceDate(format(next, 'yyyy-MM-dd'));
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 8; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
  };

  const openAddModal = () => {
    setStudentForm({
      targetClass: selectedClass || classNames[0] || '',
      admissionNo: '',
      rollNo: '',
      name: '',
      parentName: '',
      dob: '',
      phone: '',
      alternatePhone: '',
      address: '',
      parentEmail: '',
      password: '',
    });
    setShowAddPassword(false);
    setShowAddModal(true);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast.error('Please select a school first.');
      return;
    }

    const targetClass = studentForm.targetClass || selectedClass;
    const admissionNo = studentForm.admissionNo.trim();
    const rollNo = studentForm.rollNo.trim();
    const name = studentForm.name.trim();
    const parentName = studentForm.parentName.trim();
    const dob = studentForm.dob.trim();
    const phone = studentForm.phone.trim();
    const alternatePhone = studentForm.alternatePhone.trim();
    const address = studentForm.address.trim();
    const parentEmail = studentForm.parentEmail.trim().toLowerCase();
    const password = studentForm.password;

    if (!targetClass || !admissionNo || !name || !parentName || !address) {
      toast.error('Please fill in Admission No., Student Name, Parent Name, and Address.');
      return;
    }

    if (!dob) {
      toast.error('Please enter or select a valid Date of Birth (DD-MM-YYYY).');
      return;
    }

    if (!phone) {
      toast.error('Phone Number is required.');
      return;
    }

    if (!isValidPhoneInput(phone)) {
      toast.error('Please enter a valid Phone Number (at least 10 digits).');
      return;
    }

    if (alternatePhone && !isValidPhoneInput(alternatePhone)) {
      toast.error('Please enter a valid Alternate Number (at least 10 digits).');
      return;
    }

    if (
      schoolStudents.some(
        (s) => s.admissionNo.trim().toLowerCase() === admissionNo.toLowerCase()
      )
    ) {
      toast.error(`Admission No. "${admissionNo}" already exists in this school.`);
      return;
    }

    if (
      rollNo &&
      schoolStudents.some(
        (s) =>
          matchesClass(s.class, targetClass) &&
          (s.rollNo || '').trim().toLowerCase() === rollNo.toLowerCase()
      )
    ) {
      toast.error(`Roll No. "${rollNo}" is already assigned in ${targetClass}.`);
      return;
    }

    if (parentEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
        toast.error('Please enter a valid parent email address.');
        return;
      }
      if (!password || password.length < 6) {
        toast.error('Parent password must be at least 6 characters when setting parent email.');
        return;
      }
      const emailConflict =
        parentEmail === 'superadmin@schoolerp.com' ||
        schoolAdmins.some((a) => a.email.trim().toLowerCase() === parentEmail) ||
        allTeachers.some((t) => t.email.trim().toLowerCase() === parentEmail) ||
        allStudents.some((s) => (s.parentEmail || '').trim().toLowerCase() === parentEmail);
      if (emailConflict) {
        toast.error('This email is already registered to another portal account.');
        return;
      }
    }

    addStudent({
      tenantId: schoolId,
      admissionNo,
      rollNo: rollNo || undefined,
      name,
      class: targetClass,
      gender: 'Other',
      phone,
      alternatePhone: alternatePhone || undefined,
      email: parentEmail,
      dob,
      bloodGroup: '',
      parentName,
      parentEmail: parentEmail || undefined,
      parentPassword: parentEmail ? password : undefined,
      fatherName: parentName,
      motherName: '',
      guardianName: parentName,
      address,
      status: 'Active',
    });

    toast.success(`Added ${name} to ${targetClass}`);
    setSelectedClass(targetClass);
    setShowAddModal(false);
  };

  const openEditStudentModal = (student: StudentRecord) => {
    setEditStudent(student);
    setEditStudentForm({
      targetClass: student.class || selectedClass || 'Class 1',
      admissionNo: student.admissionNo || '',
      rollNo: student.rollNo || '',
      name: student.name || '',
      parentName: student.parentName || student.fatherName || student.guardianName || '',
      dob: student.dob || '',
      phone: student.phone || '',
      alternatePhone: student.alternatePhone || '',
      address: student.address || '',
      parentEmail: student.parentEmail || student.email || '',
      status: student.status || 'Active',
      password: '',
    });
    setShowEditPassword(false);
  };

  const handleUpdateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent || !schoolId) return;

    const targetClass = editStudentForm.targetClass || editStudent.class;
    const admissionNo = editStudentForm.admissionNo.trim();
    const rollNo = editStudentForm.rollNo.trim();
    const name = editStudentForm.name.trim();
    const parentName = editStudentForm.parentName.trim();
    const dob = editStudentForm.dob.trim();
    const phone = editStudentForm.phone.trim();
    const alternatePhone = editStudentForm.alternatePhone.trim();
    const address = editStudentForm.address.trim();
    const parentEmail = editStudentForm.parentEmail.trim().toLowerCase();
    const updatedPassword = editStudentForm.password;

    if (!targetClass || !admissionNo || !name || !parentName || !address) {
      toast.error('Please fill in Admission No., Student Name, Parent Name, and Address.');
      return;
    }

    if (!dob) {
      toast.error('Please enter or select a valid Date of Birth (DD-MM-YYYY).');
      return;
    }

    if (!phone || !isValidPhoneInput(phone)) {
      toast.error('Please enter a valid 10-digit Phone Number.');
      return;
    }

    if (alternatePhone && !isValidPhoneInput(alternatePhone)) {
      toast.error('Please enter a valid 10-digit Alternate Number.');
      return;
    }

    if (
      schoolStudents.some(
        (s) =>
          s.id !== editStudent.id &&
          s.admissionNo.trim().toLowerCase() === admissionNo.toLowerCase()
      )
    ) {
      toast.error(`Admission No. "${admissionNo}" already exists in this school.`);
      return;
    }

    if (
      rollNo &&
      schoolStudents.some(
        (s) =>
          s.id !== editStudent.id &&
          matchesClass(s.class, targetClass) &&
          (s.rollNo || '').trim().toLowerCase() === rollNo.toLowerCase()
      )
    ) {
      toast.error(`Roll No. "${rollNo}" is already assigned in ${targetClass}.`);
      return;
    }

    if (parentEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
        toast.error('Please enter a valid parent email address.');
        return;
      }
      if (updatedPassword && updatedPassword.length < 6) {
        toast.error('New parent password must be at least 6 characters.');
        return;
      }
      const emailConflict =
        parentEmail === 'superadmin@schoolerp.com' ||
        schoolAdmins.some((a) => a.email.trim().toLowerCase() === parentEmail) ||
        allTeachers.some((t) => t.email.trim().toLowerCase() === parentEmail) ||
        allStudents.some(
          (s) =>
            s.id !== editStudent.id &&
            (s.parentEmail || '').trim().toLowerCase() === parentEmail
        );
      if (emailConflict) {
        toast.error('This email is already registered to another portal account.');
        return;
      }
    }

    updateStudent(editStudent.id, {
      class: targetClass,
      admissionNo,
      rollNo: rollNo || undefined,
      name,
      parentName,
      fatherName: parentName,
      guardianName: parentName,
      dob,
      phone,
      alternatePhone: alternatePhone || undefined,
      address,
      email: parentEmail,
      parentEmail: parentEmail || undefined,
      status: editStudentForm.status,
      ...(updatedPassword ? { parentPassword: updatedPassword } : {}),
    });

    toast.success(`Updated ${name}'s details`);
    setEditStudent(null);
  };

  const handleConfirmReject = async () => {
    if (!rejectTargetId || !rejectionReason.trim()) {
      toast.error('Please enter a rejection reason.');
      return;
    }
    await rejectLeave(rejectTargetId, rejectionReason.trim());
    setRejectTargetId(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Add Student
            {selectedClass ? ` — ${formatClassLabel(selectedClass)}` : ''}
          </h1>
          <p className="text-muted-foreground mt-1">
            Select a class to view its students, Morning &amp; Evening
            attendance, and student leave requests
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select class"
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSearchQuery('');
            }}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Select a Class...</option>
            {classNames.map((cls) => (
              <option key={cls} value={cls}>
                {formatClassLabel(cls)}
              </option>
            ))}
          </select>

          {!isSuperAdmin && (
            <Button className="gap-2" onClick={openAddModal}>
              <Plus className="w-4 h-4" />
              {selectedClass ? `Add Student to ${selectedClass}` : 'Add Student'}
            </Button>
          )}
        </div>
      </div>

      {/* Class Selection Grid */}
      {classNames.length === 0 ? (
        <Card className="border-dashed bg-muted/10">
          <CardContent className="py-10 text-center space-y-2">
            <Layers className="w-10 h-10 text-muted-foreground/40 mx-auto" />
            <p className="font-semibold">
              No classes created yet for AY {academicYear}
            </p>
            <p className="text-sm text-muted-foreground">
              Create classes in <strong>Academics → Classes</strong> first to add students.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {classNames.map((cls) => {
            const count = schoolStudents.filter((s) => matchesClass(s.class, cls)).length;
            const teacher = schoolTeachers.find((t) =>
              matchesClass(getTeacherClassForYear(t, academicYear), cls)
            );
            const isSelected = selectedClass === cls;

            return (
              <button
                key={cls}
                type="button"
                onClick={() => {
                  setSelectedClass(cls);
                  setSearchQuery('');
                }}
                className={cn(
                  'text-left rounded-xl border p-4 transition-all hover:shadow-sm bg-card',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/30 bg-primary/5'
                    : 'hover:border-primary/40'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('font-bold text-base', isSelected && 'text-primary')}>
                    {formatClassLabel(cls)}
                  </span>
                  <Badge variant={isSelected ? 'default' : 'secondary'} className="text-xs">
                    {count}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-2 truncate">
                  {teacher
                    ? `Teacher: ${teacher.firstName} ${teacher.lastName}`.trim()
                    : 'No class teacher'}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Class Workspace: Students / Attendance / Leaves */}
      {!selectedClass ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <Layers className="w-12 h-12 text-muted-foreground/40 mx-auto" />
            <div>
              <p className="font-semibold text-base">No Class Selected</p>
              <p className="text-sm text-muted-foreground mt-1">
                Click any class card above or choose a class from the dropdown to see its students,
                attendance, and student leaves.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <CardTitle className="text-xl">
                    {formatClassLabel(selectedClass)}
                  </CardTitle>
                  <Badge variant="outline">
                    {classRoster.length} student
                    {classRoster.length === 1 ? '' : 's'}
                  </Badge>
                  {selectedClassTeacher && (
                    <Badge variant="secondary" className="gap-1">
                      <Users className="w-3 h-3" />
                      Class Teacher: {selectedClassTeacher.firstName}{' '}
                      {selectedClassTeacher.lastName}
                    </Badge>
                  )}
                </div>
                <CardDescription className="mt-1">
                  Manage students, view Morning &amp; Evening attendance, and review leave requests
                  for {selectedClass}.
                </CardDescription>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search in class..."
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Sub-tabs: Students | Attendance | Leaves */}
            <div className="flex flex-wrap items-center gap-2 border-b pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('students')}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
                  activeTab === 'students'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <GraduationCap className="w-4 h-4" />
                Students
                <Badge variant="secondary" className="text-xs px-1.5 py-0">
                  {classRoster.length}
                </Badge>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
                  activeTab === 'attendance'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <ClipboardCheck className="w-4 h-4" />
                Attendance
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('leaves')}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
                  activeTab === 'leaves'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                <FileText className="w-4 h-4" />
                Student Leaves
                {pendingLeavesCount > 0 ? (
                  <Badge className="text-xs px-1.5 py-0 bg-amber-500 hover:bg-amber-500 text-white">
                    {pendingLeavesCount}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">
                    {classLeaves.length}
                  </Badge>
                )}
              </button>
            </div>
          </CardHeader>

          <CardContent>
            {/* TAB 1: STUDENTS */}
            {activeTab === 'students' && (
              <div className="rounded-md border overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="h-11 px-4 font-medium">Roll / Admission No.</th>
                      <th className="h-11 px-4 font-medium">Student &amp; Address</th>
                      <th className="h-11 px-4 font-medium">Parent Name</th>
                      <th className="h-11 px-4 font-medium">Parent Email / Contact</th>
                      <th className="h-11 px-4 font-medium">Status</th>
                      <th className="h-11 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {selectedClassStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="h-28 text-center text-muted-foreground">
                          <div className="flex flex-col items-center gap-2">
                            <GraduationCap className="w-8 h-8 opacity-30" />
                            <p>
                              {searchQuery
                                ? `No students matching "${searchQuery}" in ${selectedClass}.`
                                : `No students enrolled in ${selectedClass} yet.`}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      selectedClassStudents.map((student) => {
                        const parentName =
                          student.parentName ||
                          student.fatherName ||
                          student.guardianName ||
                          '—';
                        const parentEmail = student.parentEmail || student.email || '';

                        return (
                          <tr key={student.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-4 whitespace-nowrap">
                              <p className="font-semibold">Roll #{student.rollNo || '-'}</p>
                              <p className="text-xs text-muted-foreground font-mono">
                                Adm: {student.admissionNo}
                              </p>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                                  {student.name
                                    .split(' ')
                                    .map((n) => n[0])
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-medium">{student.name}</p>
                                  {student.address && (
                                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 max-w-xs">
                                      <MapPin className="w-3 h-3 shrink-0" />
                                      <span className="truncate">{student.address}</span>
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="p-4 text-muted-foreground whitespace-nowrap">
                              {parentName}
                            </td>
                            <td className="p-4">
                              <div className="text-xs space-y-0.5">
                                {parentEmail && (
                                  <p className="flex items-center gap-1 text-muted-foreground">
                                    <Mail className="w-3 h-3" /> {parentEmail}
                                  </p>
                                )}
                                {student.phone && (
                                  <p className="flex items-center gap-1 text-muted-foreground">
                                    <Phone className="w-3 h-3" /> {student.phone}
                                  </p>
                                )}
                                {!parentEmail && !student.phone && (
                                  <span className="text-muted-foreground">—</span>
                                )}
                              </div>
                            </td>
                            <td className="p-4">
                              <Badge
                                variant={student.status === 'Active' ? 'default' : 'secondary'}
                                className={cn(
                                  student.status === 'Active'
                                    ? 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 border-0'
                                    : 'bg-red-50 text-red-700 border-red-200'
                                )}
                              >
                                {student.status || 'Active'}
                              </Badge>
                            </td>
                            <td className="p-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="gap-1.5"
                                  onClick={() => {
                                    setShowViewPassword(false);
                                    setViewStudent(student);
                                  }}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  View
                                </Button>
                                {!isSuperAdmin && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5"
                                    onClick={() => openEditStudentModal(student)}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Edit
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 2: ATTENDANCE */}
            {activeTab === 'attendance' && (
              <div className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl border bg-muted/20">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-background border rounded-lg px-2 py-1">
                      <button
                        type="button"
                        onClick={() => handleShiftAttendanceDate(-1)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        title="Previous day"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <CalendarIcon className="w-4 h-4 text-primary ml-1" />
                      <input
                        type="date"
                        aria-label="Class attendance date"
                        value={attendanceDate}
                        onChange={(e) => {
                          if (e.target.value) setAttendanceDate(e.target.value);
                        }}
                        className="bg-transparent text-sm font-medium focus:outline-none cursor-pointer px-1"
                      />
                      <button
                        type="button"
                        onClick={() => handleShiftAttendanceDate(1)}
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        title="Next day"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAttendanceDate(format(new Date(), 'yyyy-MM-dd'))}
                    >
                      Today
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {format(parsedAttendanceDate, 'dd MMM yyyy (EEEE)')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background border">
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span className="font-semibold">Morning:</span>
                      <span className="text-emerald-600 font-semibold">
                        {attendanceSummary.morningPresent} P
                      </span>
                      <span>/</span>
                      <span className="text-red-600 font-semibold">
                        {attendanceSummary.morningAbsent} A
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background border">
                      <Sunset className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-semibold">Evening:</span>
                      <span className="text-emerald-600 font-semibold">
                        {attendanceSummary.eveningPresent} P
                      </span>
                      <span>/</span>
                      <span className="text-red-600 font-semibold">
                        {attendanceSummary.eveningAbsent} A
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-md border overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="h-11 px-4 font-medium">Roll / Admission No.</th>
                        <th className="h-11 px-4 font-medium">Student Name</th>
                        <th className="h-11 px-4 font-medium">Morning Attendance</th>
                        <th className="h-11 px-4 font-medium">Evening Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {attendanceRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="h-28 text-center text-muted-foreground">
                            No students enrolled in {selectedClass} yet.
                          </td>
                        </tr>
                      ) : (
                        attendanceRows.map(({ student, morning, evening }) => (
                          <tr key={student.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-4 whitespace-nowrap">
                              <p className="font-semibold">Roll #{student.rollNo || '-'}</p>
                              <p className="text-xs text-muted-foreground font-mono">
                                Adm: {student.admissionNo}
                              </p>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                                  {student.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-medium">{student.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    Parent:{' '}
                                    {student.parentName ||
                                      student.fatherName ||
                                      student.guardianName ||
                                      '—'}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <SessionStatusBadge status={morning} />
                            </td>
                            <td className="p-4">
                              <SessionStatusBadge status={evening} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: STUDENT LEAVES */}
            {activeTab === 'leaves' && (
              <div className="rounded-md border overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="h-11 px-4 font-medium">Student</th>
                      <th className="h-11 px-4 font-medium">Parent</th>
                      <th className="h-11 px-4 font-medium">Dates</th>
                      <th className="h-11 px-4 font-medium">Reason</th>
                      <th className="h-11 px-4 font-medium">Status</th>
                      {!isSuperAdmin && (
                        <th className="h-11 px-4 font-medium text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {classLeaves.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isSuperAdmin ? 5 : 6}
                          className="h-28 text-center text-muted-foreground"
                        >
                          <div className="flex flex-col items-center gap-2">
                            <FileText className="w-8 h-8 opacity-30" />
                            <p>
                              No leave requests submitted by parents/students in {selectedClass}.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      classLeaves.map((leave) => (
                        <tr key={leave.id} className="hover:bg-muted/30 transition-colors">
                          <td className="p-4 whitespace-nowrap">
                            <p className="font-semibold">
                              {leave.studentName || leave.userName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {leave.rollNo ? `Roll #${leave.rollNo}` : selectedClass}
                            </p>
                          </td>
                          <td className="p-4 text-muted-foreground whitespace-nowrap">
                            {leave.parentName || '—'}
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            <div className="text-xs text-muted-foreground space-y-0.5">
                              <p>From: {format(new Date(leave.fromDate), 'dd MMM yyyy')}</p>
                              <p>To: {format(new Date(leave.toDate), 'dd MMM yyyy')}</p>
                            </div>
                          </td>
                          <td className="p-4 max-w-xs">
                            <p className="text-sm">{leave.reason}</p>
                            {leave.rejectionReason && (
                              <p className="text-xs text-red-600 mt-0.5">
                                Remark: {leave.rejectionReason}
                              </p>
                            )}
                          </td>
                          <td className="p-4">
                            <LeaveStatusBadge status={leave.status} />
                          </td>
                          {!isSuperAdmin && (
                            <td className="p-4 text-right whitespace-nowrap">
                              {leave.status === 'PENDING' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700 h-8 w-8 p-0"
                                    onClick={() => approveLeave(leave.id)}
                                    title="Approve Leave"
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    className="h-8 w-8 p-0"
                                    onClick={() => {
                                      setRejectTargetId(leave.id);
                                      setRejectionReason('');
                                    }}
                                    title="Reject Leave"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Reject Leave Modal */}
      <Dialog
        open={Boolean(rejectTargetId)}
        onOpenChange={(open) => !open && setRejectTargetId(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Student Leave</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this leave application.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="clsLeaveRejectReason">Rejection Reason</Label>
            <Input
              id="clsLeaveRejectReason"
              placeholder="e.g. Exam scheduled on selected dates"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTargetId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={!rejectionReason.trim()}
            >
              Reject Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Student Details Modal */}
      <Dialog
        open={Boolean(viewStudent)}
        onOpenChange={(open) => !open && setViewStudent(null)}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Student Details</DialogTitle>
            <DialogDescription>
              Enrollment and parent details for {viewStudent?.name}.
            </DialogDescription>
          </DialogHeader>

          {viewStudent && (
            <div className="space-y-4 py-1">
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-muted/40 border">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-bold text-lg flex items-center justify-center shrink-0">
                    {viewStudent.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-base">{viewStudent.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatClassLabel(viewStudent.class, viewStudent.academicYear)}
                      {schoolName ? ` • ${schoolName}` : ''}
                    </p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={
                    viewStudent.status === 'Inactive'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }
                >
                  {viewStudent.status || 'Active'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Admission No.</p>
                  <p className="font-semibold mt-0.5">{viewStudent.admissionNo || '-'}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Roll No.</p>
                  <p className="font-semibold mt-0.5">{viewStudent.rollNo || '-'}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Class</p>
                  <p className="font-semibold mt-0.5">
                    {formatClassLabel(viewStudent.class, viewStudent.academicYear) || '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Parent Name</p>
                  <p className="font-semibold mt-0.5">
                    {viewStudent.parentName ||
                      viewStudent.fatherName ||
                      viewStudent.guardianName ||
                      '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Date of Birth</p>
                  <p className="font-semibold mt-0.5">
                    {formatIsoToDisplay(viewStudent.dob) || '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Phone Number</p>
                  <p className="font-semibold mt-0.5">{viewStudent.phone || '-'}</p>
                </div>
                <div className="rounded-lg border p-3 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Alternate Number</p>
                  <p className="font-semibold mt-0.5">
                    {viewStudent.alternatePhone || '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Student Address</p>
                  <p className="font-medium mt-0.5">{viewStudent.address || '-'}</p>
                </div>
              </div>

              <div className="rounded-lg border p-3.5 bg-muted/30 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Parent Portal Information
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Parent Email</p>
                    <p className="font-medium break-all mt-0.5">
                      {viewStudent.parentEmail || viewStudent.email || '-'}
                    </p>
                  </div>
                  {viewStudent.parentPassword && (
                    <div>
                      <p className="text-xs text-muted-foreground">Parent Password</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <code className="text-xs px-2 py-0.5 rounded bg-background border">
                          {showViewPassword ? viewStudent.parentPassword : '••••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() => setShowViewPassword((prev) => !prev)}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                          title={showViewPassword ? 'Hide password' : 'Show password'}
                        >
                          {showViewPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            {!isSuperAdmin && viewStudent && (
              <Button
                type="button"
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  const target = viewStudent;
                  setViewStudent(null);
                  openEditStudentModal(target);
                }}
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Student
              </Button>
            )}
            <Button type="button" onClick={() => setViewStudent(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Add Student Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Student to {studentForm.targetClass}</DialogTitle>
            <DialogDescription>
              Enroll a student into {studentForm.targetClass} and optionally issue Parent Portal
              login credentials.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddStudent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="clsTargetClass">Class *</Label>
                <select
                  id="clsTargetClass"
                  value={studentForm.targetClass}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, targetClass: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {classNames.map((cls) => (
                    <option key={cls} value={cls}>
                      {formatClassLabel(cls)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentAdm">Admission No. *</Label>
                <Input
                  id="clsStudentAdm"
                  required
                  placeholder="e.g. ADM-101"
                  value={studentForm.admissionNo}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, admissionNo: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentRoll">Roll No.</Label>
                <Input
                  id="clsStudentRoll"
                  placeholder="e.g. 1"
                  value={studentForm.rollNo}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, rollNo: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentName">Student Name *</Label>
                <Input
                  id="clsStudentName"
                  required
                  placeholder="e.g. Aarav Patel"
                  value={studentForm.name}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentParent">Parent Name *</Label>
                <Input
                  id="clsStudentParent"
                  required
                  placeholder="Parent / Guardian name"
                  value={studentForm.parentName}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, parentName: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentPhone">Phone Number *</Label>
                <Input
                  id="clsStudentPhone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={studentForm.phone}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, phone: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentAltPhone">Alternate Number (Optional)</Label>
                <Input
                  id="clsStudentAltPhone"
                  type="tel"
                  placeholder="+91 98765 43211"
                  value={studentForm.alternatePhone}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, alternatePhone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentDob">Date of Birth *</Label>
                <DateOfBirthInput
                  id="clsStudentDob"
                  value={studentForm.dob}
                  onChange={(dob) => setStudentForm({ ...studentForm, dob })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clsStudentAddress">Student Address *</Label>
                <Input
                  id="clsStudentAddress"
                  required
                  placeholder="City / Address"
                  value={studentForm.address}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, address: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="rounded-lg border p-3.5 space-y-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Parent Portal Credentials (Optional)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setStudentForm((prev) => ({
                      ...prev,
                      password: generatePassword(),
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate Password
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="clsParentEmail">Parent Email</Label>
                  <Input
                    id="clsParentEmail"
                    type="email"
                    placeholder="parent@example.com"
                    value={studentForm.parentEmail}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, parentEmail: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="clsParentPassword">Password</Label>
                  <div className="relative">
                    <Input
                      id="clsParentPassword"
                      type={showAddPassword ? 'text' : 'password'}
                      placeholder="Min 6 characters"
                      value={studentForm.password}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, password: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setShowAddPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showAddPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Student</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Student Modal */}
      <Dialog
        open={Boolean(editStudent)}
        onOpenChange={(open) => !open && setEditStudent(null)}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Student — {editStudent?.name}</DialogTitle>
            <DialogDescription>
              Update student contact, date of birth, and Parent Portal details.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateStudent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editClsTarget">Class *</Label>
                <select
                  id="editClsTarget"
                  value={editStudentForm.targetClass}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, targetClass: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {classNames.map((cls) => (
                    <option key={cls} value={cls}>
                      {formatClassLabel(cls)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editClsAdm">Admission No. *</Label>
                <Input
                  id="editClsAdm"
                  required
                  value={editStudentForm.admissionNo}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, admissionNo: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editClsRoll">Roll No.</Label>
                <Input
                  id="editClsRoll"
                  value={editStudentForm.rollNo}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, rollNo: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editClsName">Student Name *</Label>
                <Input
                  id="editClsName"
                  required
                  value={editStudentForm.name}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editClsParent">Parent Name *</Label>
                <Input
                  id="editClsParent"
                  required
                  value={editStudentForm.parentName}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, parentName: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editClsPhone">Phone Number *</Label>
                <Input
                  id="editClsPhone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={editStudentForm.phone}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, phone: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editClsAltPhone">Alternate Number (Optional)</Label>
                <Input
                  id="editClsAltPhone"
                  type="tel"
                  placeholder="+91 98765 43211"
                  value={editStudentForm.alternatePhone}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, alternatePhone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editClsDob">Date of Birth *</Label>
                <DateOfBirthInput
                  id="editClsDob"
                  value={editStudentForm.dob}
                  onChange={(dob) => setEditStudentForm({ ...editStudentForm, dob })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editClsStatus">Status</Label>
                <select
                  id="editClsStatus"
                  value={editStudentForm.status}
                  onChange={(e) =>
                    setEditStudentForm({ ...editStudentForm, status: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="editClsAddress">Student Address *</Label>
              <Input
                id="editClsAddress"
                required
                value={editStudentForm.address}
                onChange={(e) =>
                  setEditStudentForm({ ...editStudentForm, address: e.target.value })
                }
              />
            </div>

            <div className="rounded-lg border p-3.5 space-y-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Parent Portal Credentials
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setEditStudentForm((prev) => ({
                      ...prev,
                      password: generatePassword(),
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate Password
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="editClsParentEmail">Parent Email</Label>
                  <Input
                    id="editClsParentEmail"
                    type="email"
                    value={editStudentForm.parentEmail}
                    onChange={(e) =>
                      setEditStudentForm({ ...editStudentForm, parentEmail: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="editClsParentPwd">New Password (Optional)</Label>
                  <div className="relative">
                    <Input
                      id="editClsParentPwd"
                      type={showEditPassword ? 'text' : 'password'}
                      placeholder="Leave blank to keep current"
                      value={editStudentForm.password}
                      onChange={(e) =>
                        setEditStudentForm({ ...editStudentForm, password: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showEditPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditStudent(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
