import { useAuthStore } from '@/stores/auth.store';
import {
  useSchoolStore,
  SchoolModuleKey,
  DEFAULT_ENABLED_MODULES,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_ACADEMIC_YEAR_OPTIONS,
  normalizeAcademicYear,
} from '@/stores/school.store';

export interface ActiveTenantScope {
  schoolId: string | null;
  schoolName: string | null;
  academicYear: string;
  academicYears: string[];
  setAcademicYear: (year: string) => void;
  enabledModules: SchoolModuleKey[];
  isModuleEnabled: (moduleKey: SchoolModuleKey) => boolean;
  isSuperAdmin: boolean;
  isPlatformOverview: boolean;
}

/**
 * React hook returning the active school scope, active academic year, & allowed modules.
 * - For SUPER_ADMIN: uses selectedSchoolId from useSchoolStore (null = all schools).
 * - For SCHOOL_ADMIN / TEACHER / STUDENT / PARENT: locked to user's assigned tenantId.
 */
export function useActiveTenant(): ActiveTenantScope {
  const { user } = useAuthStore();
  const {
    schools,
    selectedSchoolId,
    selectedAcademicYearByTenant,
    customAcademicYearsByTenant,
    setSelectedAcademicYear,
  } = useSchoolStore();

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const schoolId = isSuperAdmin ? selectedSchoolId : (user?.tenantId || null);
  const scopeKey = schoolId || 'global';

  const school = schoolId ? schools.find((s) => s.id === schoolId) || null : null;
  const enabledModules = school?.enabledModules || DEFAULT_ENABLED_MODULES;

  const academicYear =
    normalizeAcademicYear(selectedAcademicYearByTenant?.[scopeKey]) ||
    DEFAULT_ACADEMIC_YEAR;

  const customYears = customAcademicYearsByTenant?.[scopeKey] || [];
  const academicYears = Array.from(
    new Set<string>([
      ...DEFAULT_ACADEMIC_YEAR_OPTIONS,
      ...customYears.map((y) => normalizeAcademicYear(y)).filter(Boolean),
      academicYear,
    ])
  ).sort((a, b) => a.localeCompare(b));

  return {
    schoolId,
    schoolName: school?.name || user?.tenant?.name || null,
    academicYear,
    academicYears,
    setAcademicYear: (year: string) => setSelectedAcademicYear(year, schoolId),
    enabledModules,
    isModuleEnabled: (moduleKey: SchoolModuleKey) => {
      if (isSuperAdmin && !schoolId) return true;
      return enabledModules.includes(moduleKey);
    },
    isSuperAdmin,
    isPlatformOverview: isSuperAdmin && !schoolId,
  };
}

/**
 * Imperative helper for stores/actions outside React components.
 */
export function getActiveTenantScope(): {
  schoolId: string | null;
  academicYear: string;
} {
  const user = useAuthStore.getState().user;
  const { selectedSchoolId, selectedAcademicYearByTenant } =
    useSchoolStore.getState();

  const schoolId =
    user?.role === 'SUPER_ADMIN' ? selectedSchoolId : user?.tenantId || null;
  const scopeKey = schoolId || 'global';
  const academicYear =
    normalizeAcademicYear(selectedAcademicYearByTenant?.[scopeKey]) ||
    DEFAULT_ACADEMIC_YEAR;

  return { schoolId, academicYear };
}
