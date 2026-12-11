'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  BookOpen,
  ChevronRight,
  Edit2,
  GraduationCap,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  EffectiveSchoolClassItem,
  matchesEffectiveClass,
  normalizeSchoolClassKey,
  useClassStore,
} from '@/stores/class.store';
import { useStudentStore } from '@/stores/student.store';
import { getTeacherClassForYear, useTeacherStore } from '@/stores/teacher.store';
import { useFeeStore } from '@/stores/fee.store';
import {
  matchesAcademicYearScope,
  matchesTenantScope,
} from '@/stores/school.store';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useSchoolClasses } from '@/hooks/useSchoolClasses';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

interface DisplayClassItem extends EffectiveSchoolClassItem {
  studentCount: number;
  teacherName: string | null;
}

export default function ClassListPage() {
  const {
    fetchClasses,
    renameClass,
    deleteClass,
  } = useClassStore();
  const { students, updateStudent } = useStudentStore();
  const { allTeachers, renameAssignedClassForTenant } = useTeacherStore();
  const { renameClassForTenant: renameFeeClassForTenant } = useFeeStore();
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();
  const { classItems, academicYear, academicYears, setAcademicYear } =
    useSchoolClasses();

  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [editTarget, setEditTarget] = useState<DisplayClassItem | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DisplayClassItem | null>(null);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses, schoolId]);

  useEffect(() => {
    if (academicYears.length > 0 && !academicYears.includes(academicYear)) {
      setAcademicYear(academicYears[0]);
    }
  }, [academicYears, academicYear, setAcademicYear]);

  const schoolStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          matchesTenantScope(s, schoolId) &&
          matchesAcademicYearScope(s, academicYear)
      ),
    [students, schoolId, academicYear]
  );

  const schoolTeachers = useMemo(
    () => allTeachers.filter((t) => matchesTenantScope(t, schoolId)),
    [allTeachers, schoolId]
  );

  const allSchoolClassItems = useMemo<DisplayClassItem[]>(() => {
    return classItems.map((item) => {
      const studentCount = schoolStudents.filter((s) =>
        matchesEffectiveClass(s.class, item)
      ).length;
      const teacher = schoolTeachers.find((t) =>
        matchesEffectiveClass(getTeacherClassForYear(t, academicYear), item)
      );
      return {
        ...item,
        studentCount,
        teacherName: teacher
          ? `${teacher.firstName} ${teacher.lastName}`.trim()
          : null,
      };
    });
  }, [classItems, schoolStudents, schoolTeachers, academicYear]);

  const displayClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSchoolClassItems;
    return allSchoolClassItems.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.teacherName || '').toLowerCase().includes(q)
    );
  }, [allSchoolClassItems, searchQuery]);

  const openEditModal = (cls: DisplayClassItem) => {
    setEditTarget(cls);
    setEditName(cls.name);
  };

  const handleSaveClassName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error('Please enter a class name');
      return;
    }
    const duplicate = allSchoolClassItems.some(
      (c) =>
        c.key !== editTarget.key &&
        c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      toast.error(`Class "${trimmed}" already exists`);
      return;
    }

    renameClass({
      schoolId,
      academicYear,
      key: editTarget.key,
      newName: trimmed,
      customId: editTarget.customId,
    });
    const keysToMatch = Array.from(
      new Set([editTarget.key, normalizeSchoolClassKey(editTarget.name)])
    );
    schoolStudents.forEach((student) => {
      if (matchesEffectiveClass(student.class, editTarget)) {
        updateStudent(student.id, { class: trimmed });
      }
    });
    renameAssignedClassForTenant(schoolId, keysToMatch, trimmed, academicYear);
    renameFeeClassForTenant(schoolId, keysToMatch, trimmed);
    toast.success(`Renamed "${editTarget.name}" to "${trimmed}" (AY ${academicYear})`);
    setEditTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteClass({
      schoolId,
      academicYear,
      key: deleteTarget.key,
      customId: deleteTarget.customId,
    });
    toast.success(`Deleted class "${deleteTarget.name}" (AY ${academicYear})`);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Academic Classes</h1>
          <p className="text-muted-foreground">
            Manage classes for Academic Year {academicYear}
            {schoolName ? ` at ${schoolName}` : ''}. Each academic year&apos;s data stays separate.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by academic year"
            value={academicYears.includes(academicYear) ? academicYear : ''}
            onChange={(e) => {
              if (e.target.value) setAcademicYear(e.target.value);
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {academicYears.length === 0 ? (
              <option value="">No Classes Added</option>
            ) : (
              academicYears.map((yr) => (
                <option key={yr} value={yr}>
                  AY {yr}
                </option>
              ))
            )}
          </select>
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={() => setViewMode((prev) => (prev === 'grid' ? 'list' : 'grid'))}
          >
            {viewMode === 'grid' ? (
              <>
                <LayoutGrid className="h-4 w-4" />
                Grid
              </>
            ) : (
              <>
                <List className="h-4 w-4" />
                List
              </>
            )}
          </Button>
          {!isSuperAdmin && (
            <Link href="/dashboard/academics/classes/new">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                New Class
              </Button>
            </Link>
          )}
        </div>
      </div>

      <Card className="border-none shadow-sm bg-muted/20">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4 justify-between sm:items-center">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search classes or class teacher..."
                className="pl-10 bg-background"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Showing {displayClasses.length} classes
            </p>
          </div>
        </CardContent>
      </Card>

      {displayClasses.length === 0 ? (
        <div className="py-16 text-center space-y-3 border-2 border-dashed rounded-xl bg-muted/10">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <BookOpen className="h-8 w-8 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">
              {allSchoolClassItems.length === 0
                ? `No classes created yet for AY ${academicYear}`
                : 'No classes found'}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {allSchoolClassItems.length === 0
                ? 'Click "+ New Class" to create your first class for this academic year.'
                : 'Try adjusting your search terms.'}
            </p>
          </div>
          {allSchoolClassItems.length === 0 && !isSuperAdmin && (
            <Link href="/dashboard/academics/classes/new" className="inline-block pt-1">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                New Class
              </Button>
            </Link>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayClasses.map((cls) => {
            const detailHref = `/dashboard/classes?class=${encodeURIComponent(cls.name)}`;

            return (
              <Card
                key={cls.key}
                className="group hover:border-primary/50 transition-all duration-300 shadow-sm hover:shadow-md"
              >
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-2xl font-bold">
                        {cls.name} ({cls.academicYear})
                      </CardTitle>
                      <CardDescription>
                        {cls.teacherName
                          ? `Class Teacher: ${cls.teacherName}`
                          : 'No class teacher assigned'}
                      </CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200 rounded-md"
                      >
                        {cls.status}
                      </Badge>
                      <Badge variant="secondary" className="text-[11px] font-medium">
                        AY {cls.academicYear}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center gap-6 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="h-4 w-4" />
                        <span>
                          {cls.studentCount} Student{cls.studentCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="h-4 w-4" />
                        <span>{cls.teacherName ? '1 Teacher' : 'Unassigned'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link href={detailHref} className="flex-1">
                        <Button
                          variant="secondary"
                          className="w-full gap-2 group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                        >
                          View Details
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </Link>
                      {!isSuperAdmin && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            title="Edit Class Name"
                            onClick={() => openEditModal(cls)}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            title="Delete Class"
                            className="text-destructive hover:bg-destructive/10"
                            onClick={() => setDeleteTarget(cls)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="h-11 px-4 font-medium">Class</th>
                    <th className="h-11 px-4 font-medium">Academic Year</th>
                    <th className="h-11 px-4 font-medium">Class Teacher</th>
                    <th className="h-11 px-4 font-medium">Students</th>
                    <th className="h-11 px-4 font-medium">Status</th>
                    <th className="h-11 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {displayClasses.map((cls) => {
                    const detailHref = `/dashboard/classes?class=${encodeURIComponent(cls.name)}`;

                    return (
                      <tr
                        key={cls.key}
                        className={cn('hover:bg-muted/40 transition-colors')}
                      >
                        <td className="p-4 font-semibold">
                          {cls.name} ({cls.academicYear})
                        </td>
                        <td className="p-4">
                          <Badge variant="secondary" className="text-xs font-medium">
                            AY {cls.academicYear}
                          </Badge>
                        </td>
                        <td className="p-4 text-muted-foreground">
                          {cls.teacherName || 'Not assigned'}
                        </td>
                        <td className="p-4">{cls.studentCount}</td>
                        <td className="p-4">
                          <Badge
                            variant="outline"
                            className="bg-emerald-50 text-emerald-700 border-emerald-200"
                          >
                            {cls.status}
                          </Badge>
                        </td>
                        <td className="p-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Link href={detailHref}>
                              <Button variant="ghost" size="sm" className="gap-1">
                                View Details
                                <ChevronRight className="h-4 w-4" />
                              </Button>
                            </Link>
                            {!isSuperAdmin && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="Edit Class Name"
                                  onClick={() => openEditModal(cls)}
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive"
                                  title="Delete Class"
                                  onClick={() => setDeleteTarget(cls)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit Class Name Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Class Name</DialogTitle>
            <DialogDescription>
              Update the display name for &quot;{editTarget?.name}&quot;.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveClassName} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Academic Year</Label>
              <Input
                value={`AY ${editTarget?.academicYear || academicYear}`}
                readOnly
                disabled
                className="bg-muted font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-name">Class Name *</Label>
              <Input
                id="edit-class-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="e.g., Class 1, Grade 1 - A"
                required
              />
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

      {/* Delete Class Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Class</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{deleteTarget?.name}&quot;?
              {deleteTarget && deleteTarget.studentCount > 0
                ? ` Note: ${deleteTarget.studentCount} enrolled student(s) currently reference this class.`
                : ' This will remove the class from the list.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Delete Class
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
