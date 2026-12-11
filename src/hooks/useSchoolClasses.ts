import { useMemo } from 'react';
import { useActiveTenant } from '@/hooks/useActiveTenant';
import { useAuthStore } from '@/stores/auth.store';
import {
  DEFAULT_ACADEMIC_YEAR,
  matchesTenantScope,
  normalizeAcademicYear,
} from '@/stores/school.store';
import {
  getTeacherPrimaryClassEntry,
  useTeacherStore,
} from '@/stores/teacher.store';
import {
  buildEffectiveSchoolClassItems,
  EffectiveSchoolClassItem,
  matchesEffectiveClass,
  normalizeSchoolClassKey,
  resolveEffectiveClassName,
  useClassStore,
} from '@/stores/class.store';

export function formatClassWithYear(
  className?: string | null,
  academicYear?: string | null
): string {
  const clean = (className || '').trim();
  if (!clean) return '';
  if (clean.toUpperCase() === 'ALL') return 'All Classes';
  const cleanYear = normalizeAcademicYear(academicYear);
  if (!cleanYear) return clean;
  if (clean.includes(`(${cleanYear})`)) return clean;
  return `${clean} (${cleanYear})`;
}

export interface SchoolClassYearOption {
  id: string;
  key: string;
  name: string;
  academicYear: string;
  label: string;
  value: string;
}

export function useAllSchoolClassOptions(): SchoolClassYearOption[] {
  const { schoolId } = useActiveTenant();
  const { allClasses } = useClassStore();

  return useMemo(() => {
    const seen = new Set<string>();
    const options: SchoolClassYearOption[] = [];

    for (const cls of allClasses) {
      if (!matchesTenantScope(cls, schoolId)) continue;
      const yr = normalizeAcademicYear(cls.academicYear) || DEFAULT_ACADEMIC_YEAR;
      const clsKey = normalizeSchoolClassKey(cls.name);
      const dedupeKey = `${yr}::${clsKey}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      options.push({
        id: cls.id,
        key: clsKey,
        name: cls.name,
        academicYear: yr,
        label: formatClassWithYear(cls.name, yr),
        value: `${cls.name}:::${yr}`,
      });
    }

    return options.sort((a, b) => {
      const yearDiff = a.academicYear.localeCompare(b.academicYear);
      if (yearDiff !== 0) return yearDiff;
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    });
  }, [allClasses, schoolId]);
}

export function useSchoolAcademicYears(): {
  academicYear: string;
  academicYears: string[];
  setAcademicYear: (year: string) => void;
} {
  const { schoolId, academicYear, setAcademicYear } = useActiveTenant();
  const { allClasses } = useClassStore();

  const academicYears = useMemo(() => {
    const years = new Set<string>();
    for (const cls of allClasses) {
      if (!matchesTenantScope(cls, schoolId)) continue;
      const yr = normalizeAcademicYear(cls.academicYear) || DEFAULT_ACADEMIC_YEAR;
      if (yr) years.add(yr);
    }
    return Array.from(years).sort((a, b) => a.localeCompare(b));
  }, [allClasses, schoolId]);

  return {
    academicYear,
    academicYears,
    setAcademicYear,
  };
}

export function useSchoolClasses(overrideAcademicYear?: string) {
  const {
    schoolId,
    academicYear: activeYear,
    setAcademicYear,
  } = useActiveTenant();
  const { academicYears } = useSchoolAcademicYears();
  const { allClasses, standardClassOverrides, hiddenStandardClasses } =
    useClassStore();

  const resolvedYear =
    normalizeAcademicYear(overrideAcademicYear) || activeYear;

  return useMemo(() => {
    const classItems: EffectiveSchoolClassItem[] = buildEffectiveSchoolClassItems({
      schoolId,
      academicYear: resolvedYear,
      allClasses,
      standardClassOverrides,
      hiddenStandardClasses,
    });
    const classNames = classItems.map((item) => item.name);

    return {
      academicYear: resolvedYear,
      academicYears,
      setAcademicYear,
      classItems,
      classNames,
      matchesClass: (recordClass: string | undefined | null, target: string) =>
        matchesEffectiveClass(recordClass, target, classItems),
      resolveClassName: (rawClass: string | undefined | null) =>
        resolveEffectiveClassName(rawClass, classItems),
      formatClassLabel: (rawClass: string | undefined | null, yr?: string | null) =>
        formatClassWithYear(
          resolveEffectiveClassName(rawClass, classItems),
          yr || resolvedYear
        ),
    };
  }, [
    schoolId,
    resolvedYear,
    academicYears,
    setAcademicYear,
    allClasses,
    standardClassOverrides,
    hiddenStandardClasses,
  ]);
}

export function useResolvedTeacherClass() {
  const { user } = useAuthStore();
  const { schoolId, academicYear: activeYear } = useActiveTenant();
  const { allTeachers } = useTeacherStore();
  const { allClasses, standardClassOverrides, hiddenStandardClasses } =
    useClassStore();

  return useMemo(() => {
    const emailLower = (user?.email || '').trim().toLowerCase();
    const matchedTeacher = user
      ? allTeachers.find(
          (t) =>
            matchesTenantScope(t, schoolId) &&
            (t.id === user.id ||
              (emailLower && t.email.trim().toLowerCase() === emailLower))
        ) || null
      : null;

    const primaryEntry = matchedTeacher
      ? getTeacherPrimaryClassEntry(matchedTeacher, activeYear)
      : user?.assignedClass
        ? { className: user.assignedClass, academicYear: activeYear }
        : null;

    const effectiveYear = primaryEntry?.academicYear || activeYear;

    const classItems: EffectiveSchoolClassItem[] = buildEffectiveSchoolClassItems({
      schoolId,
      academicYear: effectiveYear,
      allClasses,
      standardClassOverrides,
      hiddenStandardClasses,
    });
    const classNames = classItems.map((item) => item.name);

    const rawAssignedClass = primaryEntry?.className || '';
    const assignedClass = resolveEffectiveClassName(rawAssignedClass, classItems);

    return {
      academicYear: effectiveYear,
      assignedClass,
      assignedClassWithYear: formatClassWithYear(assignedClass, effectiveYear),
      rawAssignedClass,
      matchedTeacher,
      classItems,
      classNames,
      matchesClass: (recordClass: string | undefined | null, target: string) =>
        matchesEffectiveClass(recordClass, target, classItems),
      resolveClassName: (rawClass: string | undefined | null) =>
        resolveEffectiveClassName(rawClass, classItems),
      formatClassLabel: (rawClass: string | undefined | null, yr?: string | null) =>
        formatClassWithYear(
          resolveEffectiveClassName(rawClass, classItems),
          yr || effectiveYear
        ),
    };
  }, [
    user,
    schoolId,
    activeYear,
    allTeachers,
    allClasses,
    standardClassOverrides,
    hiddenStandardClasses,
  ]);
}
