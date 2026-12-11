import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type SchoolModuleKey =
  | 'students'
  | 'classes'
  | 'teachers'
  | 'assignments'
  | 'academics'
  | 'calendar'
  | 'attendance'
  | 'examinations'
  | 'library'
  | 'fees'
  | 'announcements'
  | 'feedback'
  | 'gallery'
  | 'reports'
  | 'settings';

export interface SchoolModuleDefinition {
  key: SchoolModuleKey;
  label: string;
  description: string;
  routePrefixes: string[];
}

export const ALL_SCHOOL_MODULES: SchoolModuleDefinition[] = [
  {
    key: 'students',
    label: 'Students',
    description: 'Student directory, profiles, and student leave management',
    routePrefixes: ['/dashboard/students', '/dashboard/teacher/students', '/dashboard/teacher/student-leaves'],
  },
  {
    key: 'classes',
    label: 'Add Student',
    description: 'Select a class to view enrolled students, add students, and manage class teacher',
    routePrefixes: ['/dashboard/classes'],
  },
  {
    key: 'teachers',
    label: 'Teachers',
    description: 'Faculty directory, teacher attendance, and staff leaves',
    routePrefixes: ['/dashboard/teachers', '/dashboard/leaves'],
  },
  {
    key: 'assignments',
    label: 'Assignments & Homework',
    description: 'Homework, subject assignments, and class diary',
    routePrefixes: ['/dashboard/assignments', '/dashboard/teacher/homework', '/dashboard/student/diary'],
  },
  {
    key: 'academics',
    label: 'Academics & Timetable',
    description: 'Classes, sections, subjects, and class timetables',
    routePrefixes: ['/dashboard/academics', '/dashboard/timetable', '/dashboard/teacher/timetable', '/dashboard/student/timetable'],
  },
  {
    key: 'attendance',
    label: 'Overall Attendance',
    description: 'Daily student and teacher attendance tracking',
    routePrefixes: ['/dashboard/attendance', '/dashboard/teacher/attendance', '/dashboard/student/attendance'],
  },
  {
    key: 'calendar',
    label: 'Academic Calendar',
    description: 'School events, holidays, and academic schedules',
    routePrefixes: ['/dashboard/calendar', '/dashboard/student/calendar'],
  },
  {
    key: 'examinations',
    label: 'Examinations & Results',
    description: 'Exam scheduling, marks entry, results, and analytics',
    routePrefixes: ['/dashboard/examinations', '/dashboard/teacher/examinations', '/dashboard/student/examinations', '/dashboard/student/reports'],
  },
  {
    key: 'library',
    label: 'Library',
    description: 'Book catalog, digital library, and issue/return tracking',
    routePrefixes: ['/dashboard/library', '/dashboard/student/library'],
  },
  {
    key: 'fees',
    label: 'Fee Management',
    description: 'Fee structures, student fee accounts, payments, and reports',
    routePrefixes: ['/dashboard/fees', '/dashboard/student/fees'],
  },
  {
    key: 'announcements',
    label: 'Announcements',
    description: 'School notices, circulars, and broadcasts',
    routePrefixes: [
      '/dashboard/announcements',
      '/dashboard/teacher/announcements',
      '/dashboard/student/announcements',
      '/dashboard/student/circulars',
    ],
  },
  {
    key: 'feedback',
    label: 'Feedback',
    description: 'Feedback submission and sentiment analysis',
    routePrefixes: ['/dashboard/feedback', '/dashboard/student/feedback'],
  },
  {
    key: 'gallery',
    label: 'Gallery',
    description: 'School event photos and media albums',
    routePrefixes: ['/dashboard/gallery', '/dashboard/student/gallery'],
  },
  {
    key: 'reports',
    label: 'Reports',
    description: 'Institutional analytics and downloadable reports',
    routePrefixes: ['/dashboard/reports'],
  },
  {
    key: 'settings',
    label: 'Settings',
    description: 'School profile, academic config, and preferences',
    routePrefixes: ['/dashboard/settings'],
  },
];

export const DEFAULT_ENABLED_MODULES: SchoolModuleKey[] = ALL_SCHOOL_MODULES.map((m) => m.key);

export interface School {
  id: string;
  name: string;
  code: string;
  email: string;
  phone: string;
  address: string;
  isActive: boolean;
  enabledModules: SchoolModuleKey[];
  createdAt: string;
}

export interface SchoolAdminAccount {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  schoolId: string;
  isActive: boolean;
  createdAt: string;
}

export type AcademicYearString = string;

export const DEFAULT_ACADEMIC_YEAR = '2026-27';

export const DEFAULT_ACADEMIC_YEAR_OPTIONS = [
  '2025-26',
  '2026-27',
  '2027-28',
  '2028-29',
] as const;

export function normalizeAcademicYear(value?: string | null): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  const fullRange = trimmed.match(/^(\d{4})\s*[-/]\s*(\d{4})$/);
  if (fullRange) {
    return `${fullRange[1]}-${fullRange[2].slice(-2)}`;
  }
  const shortRange = trimmed.match(/^(\d{4})\s*[-/]\s*(\d{2})$/);
  if (shortRange) {
    return `${shortRange[1]}-${shortRange[2]}`;
  }
  return trimmed;
}

export interface CreateSchoolInput {
  name: string;
  code: string;
  email: string;
  phone: string;
  address: string;
}

export interface CreateSchoolAdminInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  schoolId: string;
}

export interface CreateSchoolWizardInput {
  school: CreateSchoolInput;
  admin: Omit<CreateSchoolAdminInput, 'schoolId'>;
  enabledModules: SchoolModuleKey[];
}

interface SchoolState {
  schools: School[];
  schoolAdmins: SchoolAdminAccount[];
  selectedSchoolId: string | null;
  selectedAcademicYearByTenant: Record<string, string>;
  customAcademicYearsByTenant: Record<string, string[]>;

  // School actions
  addSchool: (input: CreateSchoolInput, enabledModules?: SchoolModuleKey[]) => School;
  createSchoolWithSetup: (input: CreateSchoolWizardInput) => {
    school: School;
    admin: SchoolAdminAccount;
  };
  updateSchool: (id: string, updates: Partial<CreateSchoolInput> & { isActive?: boolean }) => void;
  updateSchoolModules: (id: string, enabledModules: SchoolModuleKey[]) => void;
  toggleSchoolStatus: (id: string) => void;
  deleteSchool: (id: string) => void;

  // School Admin credential actions
  addSchoolAdmin: (input: CreateSchoolAdminInput) => SchoolAdminAccount;
  toggleSchoolAdminStatus: (id: string) => void;
  resetSchoolAdminPassword: (id: string, newPassword: string) => void;
  deleteSchoolAdmin: (id: string) => void;

  // Scope selection for Super Admin & Academic Year
  selectSchool: (schoolId: string | null) => void;
  setSelectedAcademicYear: (year: string, schoolId?: string | null) => void;
  registerAcademicYear: (year: string, schoolId?: string | null) => void;

  // Auth helper
  authenticateSchoolAdmin: (email: string, password: string) => {
    account: SchoolAdminAccount;
    school: School;
  };
}

const INITIAL_SCHOOLS: School[] = [];

const INITIAL_SCHOOL_ADMINS: SchoolAdminAccount[] = [];

export const useSchoolStore = create<SchoolState>()(
  persist(
    (set, get) => ({
      schools: INITIAL_SCHOOLS,
      schoolAdmins: INITIAL_SCHOOL_ADMINS,
      selectedSchoolId: null,
      selectedAcademicYearByTenant: {},
      customAcademicYearsByTenant: {},

      addSchool: (input, enabledModules = DEFAULT_ENABLED_MODULES) => {
        const cleanCode = input.code.trim().toUpperCase();
        const existingCode = get().schools.some(
          (s) => s.code.toUpperCase() === cleanCode
        );
        if (existingCode) {
          throw new Error(`School code "${cleanCode}" already exists`);
        }

        const newSchool: School = {
          id: `tenant-${Date.now()}`,
          name: input.name.trim(),
          code: cleanCode,
          email: input.email.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          isActive: true,
          enabledModules: [...enabledModules],
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          schools: [...state.schools, newSchool],
        }));

        return newSchool;
      },

      createSchoolWithSetup: ({ school, admin, enabledModules }) => {
        const cleanCode = school.code.trim().toUpperCase();
        const normalizedEmail = admin.email.trim().toLowerCase();

        if (get().schools.some((s) => s.code.toUpperCase() === cleanCode)) {
          throw new Error(`School code "${cleanCode}" already exists`);
        }
        if (get().schoolAdmins.some((a) => a.email.toLowerCase() === normalizedEmail)) {
          throw new Error(`An admin account with email "${normalizedEmail}" already exists`);
        }

        const now = new Date().toISOString();
        const newSchool: School = {
          id: `tenant-${Date.now()}`,
          name: school.name.trim(),
          code: cleanCode,
          email: school.email.trim(),
          phone: school.phone.trim(),
          address: school.address.trim(),
          isActive: true,
          enabledModules: [...enabledModules],
          createdAt: now,
        };

        const newAdmin: SchoolAdminAccount = {
          id: `ADM-${Date.now()}`,
          firstName: admin.firstName.trim(),
          lastName: admin.lastName.trim(),
          email: normalizedEmail,
          password: admin.password,
          phone: admin.phone.trim(),
          schoolId: newSchool.id,
          isActive: true,
          createdAt: now,
        };

        set((state) => ({
          schools: [...state.schools, newSchool],
          schoolAdmins: [...state.schoolAdmins, newAdmin],
        }));

        return { school: newSchool, admin: newAdmin };
      },

      updateSchool: (id, updates) => {
        set((state) => ({
          schools: state.schools.map((school) =>
            school.id === id
              ? {
                  ...school,
                  ...updates,
                  code: updates.code ? updates.code.trim().toUpperCase() : school.code,
                }
              : school
          ),
        }));
      },

      updateSchoolModules: (id, enabledModules) => {
        set((state) => ({
          schools: state.schools.map((school) =>
            school.id === id
              ? { ...school, enabledModules: [...enabledModules] }
              : school
          ),
        }));
      },

      toggleSchoolStatus: (id) => {
        set((state) => ({
          schools: state.schools.map((school) =>
            school.id === id ? { ...school, isActive: !school.isActive } : school
          ),
        }));
      },

      deleteSchool: (id) => {
        set((state) => ({
          schools: state.schools.filter((s) => s.id !== id),
          schoolAdmins: state.schoolAdmins.filter((a) => a.schoolId !== id),
          selectedSchoolId: state.selectedSchoolId === id ? null : state.selectedSchoolId,
        }));
      },

      addSchoolAdmin: (input) => {
        const normalizedEmail = input.email.trim().toLowerCase();
        const duplicate = get().schoolAdmins.some(
          (a) => a.email.toLowerCase() === normalizedEmail
        );
        if (duplicate) {
          throw new Error(`An admin account with email "${normalizedEmail}" already exists`);
        }

        const newAdmin: SchoolAdminAccount = {
          id: `ADM-${Date.now()}`,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: normalizedEmail,
          password: input.password,
          phone: input.phone.trim(),
          schoolId: input.schoolId,
          isActive: true,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          schoolAdmins: [...state.schoolAdmins, newAdmin],
        }));

        return newAdmin;
      },

      toggleSchoolAdminStatus: (id) => {
        set((state) => ({
          schoolAdmins: state.schoolAdmins.map((a) =>
            a.id === id ? { ...a, isActive: !a.isActive } : a
          ),
        }));
      },

      resetSchoolAdminPassword: (id, newPassword) => {
        set((state) => ({
          schoolAdmins: state.schoolAdmins.map((a) =>
            a.id === id ? { ...a, password: newPassword } : a
          ),
        }));
      },

      deleteSchoolAdmin: (id) => {
        set((state) => ({
          schoolAdmins: state.schoolAdmins.filter((a) => a.id !== id),
        }));
      },

      selectSchool: (schoolId) => {
        set({ selectedSchoolId: schoolId });
      },

      setSelectedAcademicYear: (year, schoolId) => {
        const cleanYear = normalizeAcademicYear(year);
        if (!cleanYear) return;
        const scopeKey = schoolId || 'global';
        set((state) => {
          const prevCustom = state.customAcademicYearsByTenant[scopeKey] || [];
          const nextCustom = prevCustom.includes(cleanYear)
            ? prevCustom
            : [...prevCustom, cleanYear];
          return {
            selectedAcademicYearByTenant: {
              ...state.selectedAcademicYearByTenant,
              [scopeKey]: cleanYear,
            },
            customAcademicYearsByTenant: {
              ...state.customAcademicYearsByTenant,
              [scopeKey]: nextCustom,
            },
          };
        });
      },

      registerAcademicYear: (year, schoolId) => {
        const cleanYear = normalizeAcademicYear(year);
        if (!cleanYear) return;
        const scopeKey = schoolId || 'global';
        set((state) => {
          const prevCustom = state.customAcademicYearsByTenant[scopeKey] || [];
          if (prevCustom.includes(cleanYear)) return state;
          return {
            customAcademicYearsByTenant: {
              ...state.customAcademicYearsByTenant,
              [scopeKey]: [...prevCustom, cleanYear],
            },
          };
        });
      },

      authenticateSchoolAdmin: (email, password) => {
        const normalizedEmail = email.trim().toLowerCase();
        const account = get().schoolAdmins.find(
          (a) => a.email.toLowerCase() === normalizedEmail
        );

        if (!account || account.password !== password) {
          throw new Error('Invalid email or password');
        }

        if (!account.isActive) {
          throw new Error('Your School Admin account is deactivated. Contact Super Admin.');
        }

        const school = get().schools.find((s) => s.id === account.schoolId);
        if (!school) {
          throw new Error('Assigned school not found');
        }

        if (!school.isActive) {
          throw new Error(`${school.name} is currently inactive. Contact Super Admin.`);
        }

        return { account, school };
      },
    }),
    {
      name: 'school-erp-tenants',
      version: 4,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || !Array.isArray(persistedState.schools)) {
          return persistedState;
        }
        const schools = persistedState.schools
          .filter((s: any) => (version < 3 ? s.id !== 'tenant-1' && s.id !== 'tenant-2' : true))
          .map((s: any) => {
            const baseModules = Array.isArray(s.enabledModules)
              ? s.enabledModules
              : DEFAULT_ENABLED_MODULES;
            const enabledModules =
              version < 4 && !baseModules.includes('classes')
                ? [...baseModules, 'classes']
                : baseModules;
            return {
              id: s.id,
              name: s.name,
              code: s.code,
              email: s.email,
              phone: s.phone,
              address: s.address,
              isActive: s.isActive ?? true,
              enabledModules,
              createdAt: s.createdAt || new Date().toISOString(),
            };
          });

        const validSchoolIds = new Set(schools.map((s: any) => s.id));
        const schoolAdmins = Array.isArray(persistedState.schoolAdmins)
          ? persistedState.schoolAdmins
              .filter((a: any) =>
                version < 3
                  ? a.id !== 'ADM001' && a.id !== 'ADM002' && validSchoolIds.has(a.schoolId)
                  : true
              )
              .map((a: any) => ({
                id: a.id,
                firstName: a.firstName,
                lastName: a.lastName,
                email: a.email,
                password: a.password,
                phone: a.phone || '',
                schoolId: a.schoolId,
                isActive: a.isActive ?? true,
                createdAt: a.createdAt || new Date().toISOString(),
              }))
          : [];

        return {
          ...persistedState,
          schools,
          schoolAdmins,
          selectedAcademicYearByTenant:
            persistedState.selectedAcademicYearByTenant || {},
          customAcademicYearsByTenant:
            persistedState.customAcademicYearsByTenant || {},
          selectedSchoolId: validSchoolIds.has(persistedState.selectedSchoolId)
            ? persistedState.selectedSchoolId
            : null,
        };
      },
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/**
 * Helper to filter records by active schoolId.
 * When schoolId is null (Super Admin Platform Overview), returns all records.
 */
export function matchesTenantScope<T extends { tenantId?: string }>(
  item: T,
  schoolId: string | null
): boolean {
  if (!schoolId) return true;
  return item.tenantId === schoolId;
}

/**
 * Helper to filter records by active academicYear (legacy records without academicYear belong to DEFAULT_ACADEMIC_YEAR).
 */
export function matchesAcademicYearScope(
  item: { academicYear?: string | null } | null | undefined,
  academicYear?: string | null
): boolean {
  const target = normalizeAcademicYear(academicYear);
  if (!target) return true;
  const recordYear = normalizeAcademicYear(item?.academicYear) || DEFAULT_ACADEMIC_YEAR;
  return recordYear === target;
}

export function matchesTenantAndYearScope<
  T extends { tenantId?: string; academicYear?: string | null },
>(item: T, schoolId: string | null, academicYear?: string | null): boolean {
  return (
    matchesTenantScope(item, schoolId) &&
    matchesAcademicYearScope(item, academicYear)
  );
}

/**
 * Resolve module key for a given pathname (returns null if the route is shared/core).
 */
export function getModuleKeyForPath(pathname: string): SchoolModuleKey | null {
  const match = ALL_SCHOOL_MODULES.find((mod) =>
    mod.routePrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  );
  return match ? match.key : null;
}
