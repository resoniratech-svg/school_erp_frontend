'use client';

import { useMemo, useState } from 'react';
import { useAuthStore } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import {
  formatClassWithYear,
  useResolvedTeacherClass,
} from '@/hooks/useSchoolClasses';
import {
  matchesTenantAndYearScope,
  matchesTenantScope,
  useSchoolStore,
} from '@/stores/school.store';
import { useStudentStore, StudentRecord } from '@/stores/student.store';
import { useTeacherStore } from '@/stores/teacher.store';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  DateOfBirthInput,
  formatIsoToDisplay,
  isValidPhoneInput,
} from '@/components/ui/dob-input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  UserPlus,
  Users,
  Search,
  Eye,
  EyeOff,
  Copy,
  Check,
  KeyRound,
  Trash2,
  RefreshCw,
  MapPin,
  ShieldCheck,
  GraduationCap,
  Pencil,
} from 'lucide-react';
import { toast } from 'sonner';

export default function TeacherAddStudentPage() {
  const { user } = useAuthStore();
  const { schoolId, schoolName, academicYear } = useActiveTenant();
  const { assignedClass, assignedClassWithYear, matchesClass } = useResolvedTeacherClass();
  const assignedClassLabel = assignedClassWithYear || assignedClass;
  const { schoolAdmins } = useSchoolStore();
  const { allTeachers } = useTeacherStore();
  const { students, addStudent, updateStudent, resetParentPassword, deleteStudent } = useStudentStore();

  const classStudents = useMemo(() => {
    if (!assignedClass) return [];
    return students.filter((s) => {
      if (!matchesTenantAndYearScope(s, schoolId, academicYear)) return false;
      return matchesClass(s.class, assignedClass);
    });
  }, [students, schoolId, academicYear, assignedClass, matchesClass]);

  const [search, setSearch] = useState('');
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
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
  }, [classStudents, search]);

  // Add Student Modal State
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    admissionNo: '',
    name: '',
    rollNo: '',
    dob: '',
    phone: '',
    alternatePhone: '',
    parentName: '',
    address: '',
    parentEmail: '',
    password: '',
    confirmPassword: '',
  });

  // View & Edit Student Modals
  const [viewTarget, setViewTarget] = useState<StudentRecord | null>(null);
  const [showViewPassword, setShowViewPassword] = useState(false);
  const [editTarget, setEditTarget] = useState<StudentRecord | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editForm, setEditForm] = useState({
    admissionNo: '',
    rollNo: '',
    name: '',
    dob: '',
    phone: '',
    alternatePhone: '',
    parentName: '',
    address: '',
    parentEmail: '',
    status: 'Active',
    password: '',
  });

  // Reset Parent Password Dialog
  const [resetTarget, setResetTarget] = useState<StudentRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Revealed / Copied parent credentials state
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 8; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
  };

  const openAddDialog = () => {
    if (!assignedClass) {
      toast.error('No class is assigned to your teacher account. Contact School Admin.');
      return;
    }
    setFormData({
      admissionNo: '',
      name: '',
      rollNo: '',
      dob: '',
      phone: '',
      alternatePhone: '',
      parentName: '',
      address: '',
      parentEmail: '',
      password: '',
      confirmPassword: '',
    });
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowAddDialog(true);
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();

    if (!assignedClass || !schoolId) {
      toast.error('Teacher school or assigned class is missing.');
      return;
    }

    const admissionNo = formData.admissionNo.trim();
    const studentName = formData.name.trim();
    const rollNo = formData.rollNo.trim();
    const dob = formData.dob.trim();
    const phone = formData.phone.trim();
    const alternatePhone = formData.alternatePhone.trim();
    const parentName = formData.parentName.trim();
    const address = formData.address.trim();
    const parentEmail = formData.parentEmail.trim().toLowerCase();
    const password = formData.password;
    const confirmPassword = formData.confirmPassword;

    if (!admissionNo || !studentName || !rollNo || !parentName || !address || !parentEmail || !password) {
      toast.error('Please fill in all required student and parent credential fields.');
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

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
      toast.error('Please enter a valid parent email address.');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Password and Confirm Password do not match.');
      return;
    }

    const schoolStudents = students.filter((s) => matchesTenantScope(s, schoolId));
    if (
      schoolStudents.some(
        (s) => s.admissionNo.trim().toLowerCase() === admissionNo.toLowerCase()
      )
    ) {
      toast.error(`Admission No. "${admissionNo}" already exists in this school.`);
      return;
    }

    if (
      classStudents.some(
        (s) => (s.rollNo || '').trim().toLowerCase() === rollNo.toLowerCase()
      )
    ) {
      toast.error(`Roll No. "${rollNo}" is already assigned in ${assignedClass}.`);
      return;
    }

    // Ensure parent login email does not collide with any existing login account
    const emailConflict =
      parentEmail === 'superadmin@schoolerp.com' ||
      schoolAdmins.some((a) => a.email.trim().toLowerCase() === parentEmail) ||
      allTeachers.some((t) => t.email.trim().toLowerCase() === parentEmail) ||
      students.some((s) => (s.parentEmail || '').trim().toLowerCase() === parentEmail);

    if (emailConflict) {
      toast.error('This email is already registered to another portal account.');
      return;
    }

    addStudent({
      tenantId: schoolId,
      admissionNo,
      rollNo,
      name: studentName,
      class: assignedClass,
      gender: 'Other',
      phone,
      alternatePhone: alternatePhone || undefined,
      email: parentEmail,
      dob,
      bloodGroup: '',
      parentName,
      parentEmail,
      parentPassword: password,
      createdByTeacherId: user?.id,
      fatherName: parentName,
      motherName: '',
      guardianName: parentName,
      address,
      status: 'Active',
    });

    toast.success(`${studentName} added to ${assignedClass}`, {
      description: `Parent Portal login created for ${parentEmail}`,
    });
    setShowAddDialog(false);
  };

  const handleCopyCredentials = async (student: StudentRecord) => {
    const email = student.parentEmail || student.email || '';
    const pwd = student.parentPassword || '';
    try {
      await navigator.clipboard.writeText(
        `Student: ${student.name} (${student.class})\nParent Email: ${email}\nPassword: ${pwd}`
      );
      setCopiedId(student.id);
      toast.success('Parent login credentials copied');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Failed to copy credentials');
    }
  };

  const handleSaveResetPassword = () => {
    if (!resetTarget) return;
    if (!newPassword || newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    resetParentPassword(resetTarget.id, newPassword);
    toast.success(`Parent password updated for ${resetTarget.name}`);
    setResetTarget(null);
    setNewPassword('');
  };

  const openViewDialog = (student: StudentRecord) => {
    setShowViewPassword(false);
    setViewTarget(student);
  };

  const openEditDialog = (student: StudentRecord) => {
    setEditTarget(student);
    setEditForm({
      admissionNo: student.admissionNo || '',
      rollNo: student.rollNo || '',
      name: student.name || '',
      dob: student.dob || '',
      phone: student.phone || '',
      alternatePhone: student.alternatePhone || '',
      parentName: student.parentName || student.fatherName || student.guardianName || '',
      address: student.address || '',
      parentEmail: student.parentEmail || student.email || '',
      status: student.status || 'Active',
      password: '',
    });
    setShowEditPassword(false);
  };

  const handleUpdateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !schoolId) return;

    const admissionNo = editForm.admissionNo.trim();
    const rollNo = editForm.rollNo.trim();
    const studentName = editForm.name.trim();
    const dob = editForm.dob.trim();
    const phone = editForm.phone.trim();
    const alternatePhone = editForm.alternatePhone.trim();
    const parentName = editForm.parentName.trim();
    const address = editForm.address.trim();
    const parentEmail = editForm.parentEmail.trim().toLowerCase();
    const updatedPassword = editForm.password;

    if (!admissionNo || !rollNo || !studentName || !parentName || !address || !parentEmail) {
      toast.error('Please fill in all required student and parent fields.');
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

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
      toast.error('Please enter a valid parent email address.');
      return;
    }

    if (updatedPassword && updatedPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }

    const schoolStudents = students.filter(
      (s) => s.id !== editTarget.id && matchesTenantScope(s, schoolId)
    );
    if (
      schoolStudents.some(
        (s) => s.admissionNo.trim().toLowerCase() === admissionNo.toLowerCase()
      )
    ) {
      toast.error(`Admission No. "${admissionNo}" already exists in this school.`);
      return;
    }

    if (
      classStudents.some(
        (s) =>
          s.id !== editTarget.id &&
          (s.rollNo || '').trim().toLowerCase() === rollNo.toLowerCase()
      )
    ) {
      toast.error(`Roll No. "${rollNo}" is already assigned in ${assignedClass}.`);
      return;
    }

    const emailConflict =
      parentEmail === 'superadmin@schoolerp.com' ||
      schoolAdmins.some((a) => a.email.trim().toLowerCase() === parentEmail) ||
      allTeachers.some((t) => t.email.trim().toLowerCase() === parentEmail) ||
      students.some(
        (s) =>
          s.id !== editTarget.id &&
          (s.parentEmail || '').trim().toLowerCase() === parentEmail
      );

    if (emailConflict) {
      toast.error('This email is already registered to another portal account.');
      return;
    }

    updateStudent(editTarget.id, {
      admissionNo,
      rollNo,
      name: studentName,
      dob,
      phone,
      alternatePhone: alternatePhone || undefined,
      parentName,
      fatherName: parentName,
      guardianName: parentName,
      address,
      email: parentEmail,
      parentEmail,
      status: editForm.status,
      ...(updatedPassword ? { parentPassword: updatedPassword } : {}),
    });

    toast.success(`${studentName}'s details updated`);
    setEditTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight">Add Student</h1>
            {assignedClass && (
              <Badge variant="secondary" className="text-xs font-semibold">
                {assignedClassLabel}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Enroll students for {assignedClassLabel || 'your assigned class'}
            {schoolName ? ` in ${schoolName}` : ''} and generate Parent Portal login credentials.
          </p>
        </div>

        <Button onClick={openAddDialog} className="gap-2" disabled={!assignedClass}>
          <UserPlus className="w-4 h-4" />
          Add Student
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Assigned Class</p>
              <p className="text-xl font-bold mt-1">{assignedClassLabel || 'Not Assigned'}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Enrolled Students</p>
              <p className="text-xl font-bold mt-1">{classStudents.length}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Parent Logins Active</p>
              <p className="text-xl font-bold mt-1">
                {classStudents.filter((s) => Boolean(s.parentEmail && s.parentPassword)).length}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Class Roster & Parent Credentials */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search by student, admission no., roll no., parent..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Showing {filteredStudents.length} of {classStudents.length} students in{' '}
            {assignedClassLabel || 'class'}
          </p>
        </CardHeader>

        <CardContent>
          {!assignedClass ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-medium">No Class Assigned</p>
              <p className="text-sm text-muted-foreground">
                Ask your School Admin to assign a class to your teacher account.
              </p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <GraduationCap className="w-10 h-10 text-muted-foreground/40 mx-auto" />
              <div>
                <p className="font-medium">
                  {classStudents.length === 0
                    ? `No students added to ${assignedClassLabel} yet`
                    : 'No matching students found'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {classStudents.length === 0
                    ? 'Click "Add Student" to enroll a student and issue Parent Portal login credentials.'
                    : 'Try a different search keyword.'}
                </p>
              </div>
              {classStudents.length === 0 && (
                <Button onClick={openAddDialog} className="gap-2">
                  <UserPlus className="w-4 h-4" />
                  Add First Student to {assignedClassLabel}
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4">Roll / Admission No.</th>
                    <th className="py-3 pr-4">Student & Address</th>
                    <th className="py-3 pr-4">Parent Name</th>
                    <th className="py-3 pr-4">Parent Login Credentials</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredStudents.map((student) => {
                    const isRevealed = Boolean(revealedIds[student.id]);
                    const parentName =
                      student.parentName || student.fatherName || student.guardianName || '-';
                    const parentEmail = student.parentEmail || student.email || '-';

                    return (
                      <tr key={student.id} className="hover:bg-muted/40 transition-colors">
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <p className="font-semibold">Roll #{student.rollNo || '-'}</p>
                          <p className="text-xs text-muted-foreground">
                            Adm: {student.admissionNo}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0">
                              {student.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold">{student.name}</p>
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 max-w-xs">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{student.address || 'No address'}</span>
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 pr-4 whitespace-nowrap font-medium">
                          {parentName}
                        </td>

                        <td className="py-3.5 pr-4">
                          {student.parentEmail ? (
                            <div className="space-y-1">
                              <p className="text-xs font-medium">{parentEmail}</p>
                              <div className="flex items-center gap-1.5">
                                <code className="text-xs px-1.5 py-0.5 rounded bg-muted">
                                  {isRevealed
                                    ? student.parentPassword || '-'
                                    : '••••••••'}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedIds((prev) => ({
                                      ...prev,
                                      [student.id]: !prev[student.id],
                                    }))
                                  }
                                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                  title={isRevealed ? 'Hide password' : 'Show password'}
                                >
                                  {isRevealed ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCredentials(student)}
                                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                                  title="Copy Parent Credentials"
                                >
                                  {copiedId === student.id ? (
                                    <Check className="w-3.5 h-3.5 text-green-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">No parent login</span>
                          )}
                        </td>

                        <td className="py-3.5 pr-4">
                          <Badge
                            variant="outline"
                            className={
                              student.status === 'Inactive'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }
                          >
                            {student.status || 'Active'}
                          </Badge>
                        </td>

                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openViewDialog(student)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                              title="View Student Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditDialog(student)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors"
                              title="Edit Student Details"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(student);
                                setNewPassword('');
                              }}
                              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Reset Parent Password"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteStudent(student.id);
                                toast.success(`${student.name} removed from ${assignedClass}`);
                              }}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-600"
                              title="Delete Student"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Student + Parent Login Modal */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Student — {assignedClass}</DialogTitle>
            <DialogDescription>
              Enter student details and create Parent Portal login credentials for {assignedClass}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateStudent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="admissionNo">Admission No. *</Label>
                <Input
                  id="admissionNo"
                  placeholder="e.g. ADM-101"
                  value={formData.admissionNo}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, admissionNo: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rollNo">Roll No. *</Label>
                <Input
                  id="rollNo"
                  placeholder="e.g. 1"
                  value={formData.rollNo}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, rollNo: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="studentName">Student Name *</Label>
                <Input
                  id="studentName"
                  placeholder="Full student name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="assignedClassReadOnly">Class</Label>
                <Input
                  id="assignedClassReadOnly"
                  value={assignedClassLabel}
                  readOnly
                  disabled
                  className="bg-muted font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="parentName">Parent Name *</Label>
                <Input
                  id="parentName"
                  placeholder="Father / Mother / Guardian name"
                  value={formData.parentName}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, parentName: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="studentDob">Date of Birth *</Label>
                <DateOfBirthInput
                  id="studentDob"
                  value={formData.dob}
                  onChange={(dob) => setFormData((prev) => ({ ...prev, dob }))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="studentPhone">Phone Number *</Label>
                <Input
                  id="studentPhone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="studentAltPhone">Alternate Number (Optional)</Label>
                <Input
                  id="studentAltPhone"
                  type="tel"
                  placeholder="+91 98765 43211"
                  value={formData.alternatePhone}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, alternatePhone: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studentAddress">Student Address *</Label>
              <textarea
                id="studentAddress"
                rows={2}
                placeholder="House name, street, city, PIN code"
                value={formData.address}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, address: e.target.value }))
                }
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="rounded-lg border p-3.5 space-y-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Parent Portal Credentials
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const pwd = generatePassword();
                    setFormData((prev) => ({
                      ...prev,
                      password: pwd,
                      confirmPassword: pwd,
                    }));
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate Password
                </button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="parentEmail">Parent Email *</Label>
                <Input
                  id="parentEmail"
                  type="email"
                  placeholder="parent@example.com"
                  value={formData.parentEmail}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, parentEmail: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="parentPassword">Password *</Label>
                  <div className="relative">
                    <Input
                      id="parentPassword"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Min 6 characters"
                      value={formData.password}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, password: e.target.value }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmParentPassword">Confirm Password *</Label>
                  <div className="relative">
                    <Input
                      id="confirmParentPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter password"
                      value={formData.confirmPassword}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          confirmPassword: e.target.value,
                        }))
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPassword ? (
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
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Student & Parent Login</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Student Details Dialog */}
      <Dialog open={Boolean(viewTarget)} onOpenChange={(open) => !open && setViewTarget(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Student Full Details</DialogTitle>
            <DialogDescription>
              Complete enrollment and Parent Portal information for {viewTarget?.name}.
            </DialogDescription>
          </DialogHeader>

          {viewTarget && (
            <div className="space-y-4 py-1">
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-muted/40 border">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-bold text-lg flex items-center justify-center shrink-0">
                    {viewTarget.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-base">{viewTarget.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatClassWithYear(viewTarget.class, viewTarget.academicYear || academicYear)} •{' '}
                      {schoolName || 'School'}
                    </p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={
                    viewTarget.status === 'Inactive'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }
                >
                  {viewTarget.status || 'Active'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Admission No.</p>
                  <p className="font-semibold mt-0.5">{viewTarget.admissionNo || '-'}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Roll No.</p>
                  <p className="font-semibold mt-0.5">{viewTarget.rollNo || '-'}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Class</p>
                  <p className="font-semibold mt-0.5">
                    {formatClassWithYear(viewTarget.class, viewTarget.academicYear || academicYear) ||
                      '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Parent Name</p>
                  <p className="font-semibold mt-0.5">
                    {viewTarget.parentName || viewTarget.fatherName || viewTarget.guardianName || '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Date of Birth</p>
                  <p className="font-semibold mt-0.5">
                    {formatIsoToDisplay(viewTarget.dob) || '-'}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Phone Number</p>
                  <p className="font-semibold mt-0.5">{viewTarget.phone || '-'}</p>
                </div>
                <div className="rounded-lg border p-3 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Alternate Number</p>
                  <p className="font-semibold mt-0.5">{viewTarget.alternatePhone || '-'}</p>
                </div>
                <div className="rounded-lg border p-3 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Student Address</p>
                  <p className="font-medium mt-0.5">{viewTarget.address || '-'}</p>
                </div>
              </div>

              <div className="rounded-lg border p-3.5 bg-muted/30 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Parent Portal Credentials
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Parent Email</p>
                    <p className="font-medium break-all mt-0.5">
                      {viewTarget.parentEmail || viewTarget.email || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Password</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <code className="text-xs px-2 py-0.5 rounded bg-background border">
                        {showViewPassword ? viewTarget.parentPassword || '-' : '••••••••'}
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
                      <button
                        type="button"
                        onClick={() => handleCopyCredentials(viewTarget)}
                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                        title="Copy Parent Credentials"
                      >
                        {copiedId === viewTarget.id ? (
                          <Check className="w-3.5 h-3.5 text-green-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (viewTarget) {
                  const target = viewTarget;
                  setViewTarget(null);
                  openEditDialog(target);
                }
              }}
              className="gap-1.5"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Student
            </Button>
            <Button type="button" onClick={() => setViewTarget(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Student Details Dialog */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Student — {assignedClassLabel}</DialogTitle>
            <DialogDescription>
              Update student enrollment details and Parent Portal credentials.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpdateStudent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editAdmissionNo">Admission No. *</Label>
                <Input
                  id="editAdmissionNo"
                  value={editForm.admissionNo}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, admissionNo: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editRollNo">Roll No. *</Label>
                <Input
                  id="editRollNo"
                  value={editForm.rollNo}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, rollNo: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editStudentName">Student Name *</Label>
                <Input
                  id="editStudentName"
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editClassReadOnly">Class</Label>
                <Input
                  id="editClassReadOnly"
                  value={assignedClassLabel}
                  readOnly
                  disabled
                  className="bg-muted font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editParentName">Parent Name *</Label>
                <Input
                  id="editParentName"
                  value={editForm.parentName}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, parentName: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editStudentDob">Date of Birth *</Label>
                <DateOfBirthInput
                  id="editStudentDob"
                  value={editForm.dob}
                  onChange={(dob) => setEditForm((prev) => ({ ...prev, dob }))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editStudentPhone">Phone Number *</Label>
                <Input
                  id="editStudentPhone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editStudentAltPhone">Alternate Number</Label>
                <Input
                  id="editStudentAltPhone"
                  type="tel"
                  placeholder="+91 98765 43211"
                  value={editForm.alternatePhone}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, alternatePhone: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editStatus">Status</Label>
                <select
                  id="editStatus"
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, status: e.target.value }))
                  }
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="editAddress">Student Address *</Label>
              <textarea
                id="editAddress"
                rows={2}
                value={editForm.address}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, address: e.target.value }))
                }
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="rounded-lg border p-3.5 space-y-3 bg-muted/30">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Parent Portal Credentials
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="editParentEmail">Parent Email *</Label>
                <Input
                  id="editParentEmail"
                  type="email"
                  value={editForm.parentEmail}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, parentEmail: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="editParentPassword">New Password (Optional)</Label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) => ({ ...prev, password: generatePassword() }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="editParentPassword"
                    type={showEditPassword ? 'text' : 'password'}
                    placeholder="Leave blank to keep existing password"
                    value={editForm.password}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, password: e.target.value }))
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Parent Password Dialog */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(open) => !open && setResetTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Parent Password</DialogTitle>
            <DialogDescription>
              Set a new Parent Portal password for {resetTarget?.name} (
              {resetTarget?.parentEmail || 'Parent'}).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="resetParentPwd">New Password</Label>
            <div className="flex gap-2">
              <Input
                id="resetParentPwd"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewPassword(generatePassword())}
              >
                Generate
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveResetPassword}>Update Password</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
