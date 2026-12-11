'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  buildEffectiveSchoolClassItems,
  useClassStore,
} from '@/stores/class.store';
import {
  normalizeAcademicYear,
  useSchoolStore,
} from '@/stores/school.store';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ChevronLeft, Save, X } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

const classSchema = z.object({
  name: z.string().trim().min(2, 'Class name must be at least 2 characters'),
});

type ClassFormValues = z.infer<typeof classSchema>;

export default function NewClassPage() {
  const router = useRouter();
  const { schoolId, academicYear, academicYears, setAcademicYear } =
    useActiveTenant();
  const { registerAcademicYear } = useSchoolStore();
  const {
    allClasses,
    standardClassOverrides,
    hiddenStandardClasses,
    createClass,
    isLoading,
  } = useClassStore();

  const [selectedYearOption, setSelectedYearOption] = useState<string>(academicYear);
  const [customAcademicYear, setCustomAcademicYear] = useState<string>('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ClassFormValues>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: '',
    },
  });

  const resolvedAcademicYear =
    selectedYearOption === '__CUSTOM__'
      ? normalizeAcademicYear(customAcademicYear)
      : normalizeAcademicYear(selectedYearOption);

  const onSubmit = async (data: ClassFormValues) => {
    const cleanName = data.name.trim();
    if (!resolvedAcademicYear) {
      toast.error('Please enter a valid Academic Year (e.g. 2027-28).');
      return;
    }

    const existingForYear = buildEffectiveSchoolClassItems({
      schoolId,
      academicYear: resolvedAcademicYear,
      allClasses,
      standardClassOverrides,
      hiddenStandardClasses,
    });

    const duplicate = existingForYear.some(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      toast.error(
        `Class "${cleanName}" already exists for Academic Year ${resolvedAcademicYear}.`
      );
      return;
    }

    try {
      registerAcademicYear(resolvedAcademicYear, schoolId);
      await createClass({
        name: cleanName,
        academicYear: resolvedAcademicYear,
        status: 'ACTIVE',
      });
      setAcademicYear(resolvedAcademicYear);
      toast.success(
        `Class "${cleanName}" created for Academic Year ${resolvedAcademicYear}`
      );
      router.push('/dashboard/academics/classes');
    } catch {
      toast.error('Failed to create class');
    }
  };

  return (
    <div className="space-y-6 p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/academics/classes">
            <Button variant="ghost" size="icon">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">Add New Class</h1>
            <p className="text-muted-foreground mt-1">
              Create a class for a specific academic year so each year&apos;s data stays separate
            </p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Class Details</CardTitle>
          <CardDescription>
            Enter the class name and select its academic year.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <label htmlFor="name" className="text-sm font-medium">
                  Class Name *
                </label>
                <input
                  id="name"
                  {...register('name')}
                  placeholder="e.g. LKG, Class 11, Class 12"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
                {errors.name && (
                  <p className="text-sm text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="grid gap-2">
                <label htmlFor="academicYear" className="text-sm font-medium">
                  Academic Year *
                </label>
                <select
                  id="academicYear"
                  value={selectedYearOption}
                  onChange={(e) => setSelectedYearOption(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {academicYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                  <option value="__CUSTOM__">Custom Academic Year...</option>
                </select>
                {selectedYearOption === '__CUSTOM__' && (
                  <input
                    type="text"
                    placeholder="e.g. 2029-30"
                    value={customAcademicYear}
                    onChange={(e) => setCustomAcademicYear(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    required
                  />
                )}
              </div>
            </div>

            <div className="rounded-lg bg-muted/40 border px-3.5 py-2.5 text-xs text-muted-foreground">
              Students, attendance, timetables, examinations, and fee structures for{' '}
              <span className="font-semibold text-foreground">
                {resolvedAcademicYear || 'this academic year'}
              </span>{' '}
              are kept completely separate from other academic years.
            </div>

            <div className="flex justify-end gap-4 border-t pt-6">
              <Link href="/dashboard/academics/classes">
                <Button variant="outline" type="button" disabled={isLoading}>
                  <X className="mr-2 h-4 w-4" /> Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? (
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save Class
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
