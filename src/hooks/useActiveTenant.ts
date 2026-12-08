import { useAuthStore } from '@/stores/auth.store';
import {
  useSchoolStore,
  SchoolModuleKey,
  DEFAULT_ENABLED_MODULES,
} from '@/stores/school.store';

export interface ActiveTenantScope {
  schoolId: string | null;
  schoolName: string | null;
  enabledModules: SchoolModuleKey[];
  isModuleEnabled: (moduleKey: SchoolModuleKey) => boolean;
  isSuperAdmin: boolean;
  isPlatformOverview: boolean;
}

/**
 * React hook returning the active school scope & allowed modules for the current user.
 * - For SUPER_ADMIN: uses selectedSchoolId from useSchoolStore (null = all schools).
 * - For SCHOOL_ADMIN / TEACHER / STUDENT / PARENT: locked to user's assigned tenantId.
 */
export function useActiveTenant(): ActiveTenantScope {
  const { user } = useAuthStore();
  const { schools, selectedSchoolId } = useSchoolStore();

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const schoolId = isSuperAdmin ? selectedSchoolId : (user?.tenantId || null);

  const school = schoolId ? schools.find((s) => s.id === schoolId) || null : null;
  const enabledModules = school?.enabledModules || DEFAULT_ENABLED_MODULES;

  return {
    schoolId,
    schoolName: school?.name || user?.tenant?.name || null,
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
export function getActiveTenantScope(): { schoolId: string | null } {
  const user = useAuthStore.getState().user;
  const { selectedSchoolId } = useSchoolStore.getState();

  if (user?.role === 'SUPER_ADMIN') {
    return { schoolId: selectedSchoolId };
  }

  return { schoolId: user?.tenantId || null };
}
