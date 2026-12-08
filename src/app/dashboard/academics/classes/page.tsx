'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useClassStore } from '@/stores/class.store';
import { useStudentStore } from '@/stores/student.store';
import { TEACHER_CLASS_OPTIONS, useTeacherStore } from '@/stores/teacher.store';
import { matchesTenantScope } from '@/stores/school.store';
import { useIsSuperAdmin } from '@/stores/auth.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Search,
  Users,
  BookOpen,
  ChevronRight,
  LayoutGrid,
  List,
  GraduationCap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function normalizeClassKey(value?: string | null): string {
  const trimmed = (value || '').trim();
  const match = trimmed.match(/^(?:class\s*)?(\d+)(?:\b|[-_\s]|$)/i);
  return match ? `class-${match[1]}` : trimmed.toLowerCase();
}

export default function ClassListPage() {
  const { allClasses, fetchClasses } = useClassStore();
  const { students } = useStudentStore();
  const { allTeachers } = useTeacherStore();
  const isSuperAdmin = useIsSuperAdmin();
  const { schoolId, schoolName } = useActiveTenant();

  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses, schoolId]);

  const schoolStudents = useMemo(
    () => students.filter((s) => matchesTenantScope(s, schoolId)),
    [students, schoolId]
  );

  const schoolTeachers = useMemo(
    () => allTeachers.filter((t) => matchesTenantScope(t, schoolId)),
    [allTeachers, schoolId]
  );

  const displayClasses = useMemo(() => {
    const customSchoolClasses = allClasses.filter((c) =>
      matchesTenantScope(c, schoolId)
    );

    const combined: Array<{
      key: string;
      name: string;
      isStandard: boolean;
      customId?: string;
      studentCount: number;
      teacherName: string | null;
      status: string;
    }> = [];

    const seenKeys = new Set<string>();

    // Always include Class 1 to Class 10
    for (const clsName of TEACHER_CLASS_OPTIONS) {
      const key = normalizeClassKey(clsName);
      seenKeys.add(key);
      const studentCount = schoolStudents.filter(
        (s) => normalizeClassKey(s.class) === key
      ).length;
      const teacher = schoolTeachers.find(
        (t) => normalizeClassKey(t.assignedClass) === key
      );
      combined.push({
        key,
        name: clsName,
        isStandard: true,
        studentCount,
        teacherName: teacher
          ? `${teacher.firstName} ${teacher.lastName}`.trim()
          : null,
        status: 'ACTIVE',
      });
    }

    // Also include any additional classes created via "+ New Class"
    for (const custom of customSchoolClasses) {
      const key = normalizeClassKey(custom.name);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const studentCount = schoolStudents.filter(
        (s) => normalizeClassKey(s.class) === key
      ).length;
      const teacher = schoolTeachers.find(
        (t) => normalizeClassKey(t.assignedClass) === key
      );
      combined.push({
        key,
        name: custom.name,
        isStandard: false,
        customId: custom.id,
        studentCount,
        teacherName: teacher
          ? `${teacher.firstName} ${teacher.lastName}`.trim()
          : null,
        status: custom.status || 'ACTIVE',
      });
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.teacherName || '').toLowerCase().includes(q)
    );
  }, [allClasses, schoolId, schoolStudents, schoolTeachers, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Academic Classes</h1>
          <p className="text-muted-foreground">
            Manage Class 1 to Class 10 and custom classes
            {schoolName ? ` at ${schoolName}` : ''}.
          </p>
        </div>
        <div className="flex gap-2">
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
        <div className="py-20 text-center">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-muted mb-4">
            <BookOpen className="h-10 w-10 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold">No classes found</h3>
          <p className="text-muted-foreground">Try adjusting your search terms.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayClasses.map((cls) => {
            const detailHref = cls.isStandard
              ? `/dashboard/classes?class=${encodeURIComponent(cls.name)}`
              : `/dashboard/academics/classes/${cls.customId}`;

            return (
              <Card
                key={cls.key}
                className="group hover:border-primary/50 transition-all duration-300 shadow-sm hover:shadow-md"
              >
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-2xl font-bold">{cls.name}</CardTitle>
                      <CardDescription>
                        {cls.teacherName
                          ? `Class Teacher: ${cls.teacherName}`
                          : 'No class teacher assigned'}
                      </CardDescription>
                    </div>
                    <Badge
                      variant="outline"
                      className="bg-emerald-50 text-emerald-700 border-emerald-200 rounded-md"
                    >
                      {cls.status}
                    </Badge>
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

                    <Link href={detailHref} className="block">
                      <Button
                        variant="secondary"
                        className="w-full gap-2 group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                      >
                        View Details
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </Link>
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
                    <th className="h-11 px-4 font-medium">Class Teacher</th>
                    <th className="h-11 px-4 font-medium">Students</th>
                    <th className="h-11 px-4 font-medium">Status</th>
                    <th className="h-11 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {displayClasses.map((cls) => {
                    const detailHref = cls.isStandard
                      ? `/dashboard/classes?class=${encodeURIComponent(cls.name)}`
                      : `/dashboard/academics/classes/${cls.customId}`;

                    return (
                      <tr
                        key={cls.key}
                        className={cn('hover:bg-muted/40 transition-colors')}
                      >
                        <td className="p-4 font-semibold">{cls.name}</td>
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
                          <Link href={detailHref}>
                            <Button variant="ghost" size="sm" className="gap-1">
                              View Details
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </Link>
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
    </div>
  );
}
